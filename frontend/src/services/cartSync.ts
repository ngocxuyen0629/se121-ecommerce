import { ApiError } from './apiClient';
import { isLoggedIn, shoppingService, type Cart, type CartItem, type OrderLine } from './shoppingService';
import { clearStoredCartItems, getStoredCartItems, itemKey, lineKey, saveStoredCartItems } from './cartStorage';
import { getStoredUser } from '../utils/roles';

/*
 * Giỏ hàng local-first: mọi thao tác ghi localStorage ngay (UI tức thì), rồi đồng bộ nền với server.
 * - Mỗi dòng (productId, variantId) được debounce ~400ms, thao tác mới thay thế thao tác đang chờ.
 * - Mọi request giỏ đi qua MỘT hàng đợi tuần tự (tối đa 1 request đang chạy).
 * - Lỗi mạng/5xx thử lại vài lần; vẫn lỗi hoặc 4xx thì gửi cả giỏ local (PUT /cart) để khớp lại.
 * - Chỉ ghi đè local bằng giỏ server khi không còn thao tác nào đang chờ.
 */

export const MIN_QTY = 1;
export const MAX_QTY = 1000;
const DEBOUNCE_MS = 400;
const RETRY_DELAYS_MS = [500, 1500];
const MAX_SERVER_LINES = 100;
// Còn thay đổi chưa lên server (vd đóng tab khi đang debounce): lần tải sau sẽ đẩy cả giỏ local lên
const DIRTY_KEY = 'nongsanviet_cart_dirty';
const NOTICE_EVENT = 'nongsanviet_cart_notice';

// Thao tác chờ gửi theo dòng; quantity = 0 nghĩa là xóa dòng
const pending = new Map<string, OrderLine>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
let tail: Promise<unknown> = Promise.resolve();
// Tăng khi reset (đăng xuất): job/response của thế hệ cũ bị bỏ qua
let generation = 0;
let reconcileQueued = false;
let lastFailure: string | null = null;
let tempId = 0;

export const clampQty = (n: number) =>
  Math.min(MAX_QTY, Math.max(MIN_QTY, Number.isFinite(n) ? Math.floor(n) : MIN_QTY));

const toLine = (i: Pick<CartItem, 'productId' | 'variantId' | 'quantity'>): OrderLine => ({
  productId: i.productId,
  variantId: i.variantId ?? null,
  quantity: i.quantity,
});

/** Các dòng gửi lên server (checkout / đặt hàng) */
export const toOrderLines = (items: Pick<CartItem, 'productId' | 'variantId' | 'quantity'>[]): OrderLine[] =>
  items.map(toLine);

// Chủ của giỏ local (id/email của user đang đăng nhập), để không đẩy nhầm giỏ sang tài khoản khác
function currentOwner(): string | null {
  const u = getStoredUser() as { id?: number | string; email?: string } | null;
  const owner = u?.id ?? u?.email;
  return owner == null ? null : String(owner);
}

// Cờ lưu kèm chủ giỏ. Lúc hết phiên (401) thông tin user đã bị xóa: dùng chủ lấy trước khi gửi request, rồi tới chủ
// đang ghi sẵn; không biết chủ thì ghi '?' (không bao giờ khớp => thà bỏ thay đổi còn hơn đẩy nhầm tài khoản)
function setDirty(on: boolean, owner: string | null = currentOwner()): void {
  try {
    if (on) localStorage.setItem(DIRTY_KEY, owner ?? dirtyOwner() ?? '?');
    else localStorage.removeItem(DIRTY_KEY);
  } catch {
    // ignore
  }
}

function dirtyOwner(): string | null {
  try {
    return localStorage.getItem(DIRTY_KEY);
  } catch {
    return null;
  }
}

function notify(message: string): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NOTICE_EVENT, { detail: { message } }));
  }
}

/** Nhận thông báo ngắn khi đồng bộ giỏ gặp lỗi (trang tự hiển thị bằng toast/lỗi của mình) */
export function subscribeCartNotice(onNotice: (message: string) => void): () => void {
  const handler = (e: Event) => {
    const msg = (e as CustomEvent<{ message?: string }>).detail?.message;
    if (msg) onNotice(msg);
  };
  window.addEventListener(NOTICE_EVENT, handler);
  return () => window.removeEventListener(NOTICE_EVENT, handler);
}

// Hàng đợi tuần tự cho mọi request giỏ hàng
function serial<T>(job: () => Promise<T>): Promise<T> {
  const run = tail.then(job, job);
  tail = run.catch(() => undefined);
  return run;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const isRetryable = (err: unknown) => !(err instanceof ApiError) || err.status === 0 || err.status >= 500;

// Chỉ ghi đè local khi cùng thế hệ và không còn thao tác chờ (tránh số lượng nhảy ngược khi đang bấm)
function applyServerCart(cart: Cart, gen: number): boolean {
  if (gen !== generation || pending.size > 0) return false;
  saveStoredCartItems(cart.items ?? []);
  setDirty(false);
  return true;
}

function clearTimer(key: string): void {
  const t = timers.get(key);
  if (t !== undefined) clearTimeout(t);
  timers.delete(key);
}

function enqueueSend(key: string): void {
  const gen = generation;
  void serial(() => sendLine(key, gen));
}

function queueOp(op: OrderLine): void {
  if (!isLoggedIn()) return;
  const key = lineKey(op.productId, op.variantId);
  pending.set(key, op);
  setDirty(true);
  clearTimer(key);
  timers.set(
    key,
    setTimeout(() => {
      timers.delete(key);
      enqueueSend(key);
    }, DEBOUNCE_MS),
  );
}

async function sendLine(key: string, gen: number): Promise<void> {
  if (gen !== generation) return;
  const op = pending.get(key);
  if (!op) return; // đã được gửi bởi job trước (gộp thao tác)
  pending.delete(key);
  clearTimer(key);
  const owner = currentOwner();

  for (let attempt = 0; ; attempt++) {
    try {
      const cart = op.quantity > 0
        ? await shoppingService.setCartLine(op)
        : await shoppingService.removeCartLine(op.productId, op.variantId);
      applyServerCart(cart, gen);
      return;
    } catch (err) {
      if (gen !== generation) return;
      if (isRetryable(err) && attempt < RETRY_DELAYS_MS.length) {
        await sleep(RETRY_DELAYS_MS[attempt]);
        // Có thao tác mới hơn cho dòng này thì bỏ lượt thử lại
        if (gen !== generation || pending.has(key)) return;
        continue;
      }
      if (err instanceof ApiError && err.status === 401) {
        setDirty(true, owner); // hết phiên: lần tải sau sẽ đồng bộ lại
        return;
      }
      // 4xx (vd sản phẩm ngừng bán): giữ lời báo của server; lỗi mạng hết lượt thử thì chỉ khớp lại cả giỏ
      if (!isRetryable(err) && err instanceof Error && err.message) lastFailure = err.message;
      if (!reconcileQueued) {
        reconcileQueued = true;
        void serial(() => reconcile(gen, false));
      }
      return;
    }
  }
}

// Gửi cả giỏ local lên server rồi lấy giỏ thật về (dòng không hợp lệ bị server bỏ)
async function reconcile(gen: number, quiet: boolean): Promise<void> {
  reconcileQueued = false;
  if (gen !== generation) return;
  const failure = lastFailure;
  lastFailure = null;
  const local = getStoredCartItems();
  const owner = currentOwner();
  try {
    const cart = await shoppingService.replaceCart(local.slice(0, MAX_SERVER_LINES).map(toLine));
    if (gen !== generation) return;
    const kept = new Set((cart.items ?? []).map(itemKey));
    const dropped = local.filter((i) => !kept.has(itemKey(i)) && !pending.has(itemKey(i)));
    applyServerCart(cart, gen);
    if (failure) {
      notify(failure);
    } else if (dropped.length === 1 && dropped[0].productName) {
      notify(`"${dropped[0].productName}" không còn mua được nên đã được bỏ khỏi giỏ hàng.`);
    } else if (dropped.length > 0) {
      notify('Một số sản phẩm không còn mua được nên đã được bỏ khỏi giỏ hàng.');
    }
  } catch {
    if (gen !== generation) return;
    setDirty(true, owner);
    if (!quiet) notify('Chưa đồng bộ được giỏ hàng với máy chủ, sẽ thử lại sau.');
  }
}

/** Thông tin hiển thị khi thêm dòng mới (giỏ server sẽ ghi đè lại khi đồng bộ) */
export interface CartProductInfo {
  productId: number;
  variantId?: number | null;
  productName?: string;
  variantName?: string | null;
  imageUrl?: string | null;
  unit?: string;
  unitPrice?: number;
}

/** Thêm vào giỏ: cộng dồn local, gửi số lượng TUYỆT ĐỐI lên server. Trả về dòng sau khi thêm. */
export function addItem(info: CartProductInfo, quantity = 1): CartItem {
  const variantId = info.variantId ?? null;
  const key = lineKey(info.productId, variantId);
  const items = getStoredCartItems();
  const idx = items.findIndex((i) => itemKey(i) === key);
  let line: CartItem;
  if (idx >= 0) {
    const cur = items[idx];
    const q = clampQty(cur.quantity + quantity);
    line = { ...cur, quantity: q, lineTotal: cur.unitPrice * q };
    items[idx] = line;
  } else {
    const q = clampQty(quantity);
    const price = info.unitPrice ?? 0;
    line = {
      id: --tempId, // id tạm, chỉ để hiển thị
      productId: info.productId,
      productName: info.productName ?? '',
      variantId,
      variantName: info.variantName ?? null,
      imageUrl: info.imageUrl ?? null,
      unit: info.unit ?? '',
      unitPrice: price,
      quantity: q,
      lineTotal: price * q,
      available: true,
    };
    items.push(line);
  }
  saveStoredCartItems(items);
  queueOp(toLine(line));
  return line;
}

/** Đặt số lượng (kẹp trong [1, 1000]) cho một dòng đã có trong giỏ */
export function setQuantity(productId: number, variantId: number | null | undefined, quantity: number): void {
  const key = lineKey(productId, variantId);
  const q = clampQty(quantity);
  const items = getStoredCartItems();
  const idx = items.findIndex((i) => itemKey(i) === key);
  if (idx < 0) return;
  items[idx] = { ...items[idx], quantity: q, lineTotal: items[idx].unitPrice * q };
  saveStoredCartItems(items);
  queueOp({ productId, variantId: variantId ?? null, quantity: q });
}

/** Xóa một dòng khỏi giỏ */
export function removeItem(productId: number, variantId: number | null | undefined): void {
  const key = lineKey(productId, variantId);
  saveStoredCartItems(getStoredCartItems().filter((i) => itemKey(i) !== key));
  queueOp({ productId, variantId: variantId ?? null, quantity: 0 });
}

/** Bỏ các dòng vừa đặt hàng (server đã tự xóa): chỉ sửa local và hủy thao tác đang chờ của các dòng đó */
export function removeLines(keys: string[]): void {
  const drop = new Set(keys);
  for (const key of drop) {
    clearTimer(key);
    pending.delete(key);
  }
  saveStoredCartItems(getStoredCartItems().filter((i) => !drop.has(itemKey(i))));
}

/** Gửi ngay mọi thao tác đang debounce và chờ hàng đợi chạy xong */
export async function flush(): Promise<void> {
  for (const key of [...timers.keys()]) {
    clearTimer(key);
    enqueueSend(key);
  }
  let last: Promise<unknown>;
  do {
    last = tail;
    await last;
  } while (last !== tail);
}

/**
 * Tải giỏ từ server và ghi đè local (sau đăng nhập, khi mở app, khi vào trang giỏ).
 * Gửi hết thao tác đang chờ trước; còn thay đổi chưa đồng bộ thì đẩy cả giỏ local lên thay vì GET.
 */
export async function loadFromServer(): Promise<CartItem[]> {
  if (!isLoggedIn()) return getStoredCartItems();
  await flush();
  const gen = generation;
  const owner = dirtyOwner();
  if (owner !== null) {
    if (owner === currentOwner()) {
      await serial(() => reconcile(gen, true));
      return getStoredCartItems();
    }
    // Thay đổi chưa đồng bộ của tài khoản khác (hết phiên rồi người khác đăng nhập): bỏ, lấy giỏ của tài khoản này
    setDirty(false);
    clearStoredCartItems();
  }
  try {
    const cart = await serial(() => shoppingService.getCart());
    applyServerCart(cart, gen);
  } catch {
    // lỗi mạng: giữ bản local
  }
  return getStoredCartItems();
}

/** Đăng xuất: hủy mọi thao tác đang chờ và xóa giỏ local */
export function resetCart(): void {
  generation++;
  for (const key of [...timers.keys()]) clearTimer(key);
  pending.clear();
  reconcileQueued = false;
  lastFailure = null;
  setDirty(false);
  clearStoredCartItems();
}

// Rời trang / ẩn tab: gửi ngay các thao tác đang debounce (best effort)
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const flushNow = () => {
    void flush();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushNow();
  });
  window.addEventListener('pagehide', flushNow);
}
