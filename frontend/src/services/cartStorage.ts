import { isLoggedIn, shoppingService } from './shoppingService';
import type { Cart, CartItem } from './shoppingService';

const CART_STORAGE_KEY = 'nongsanviet_cart_items';
const CART_COUNT_EVENT = 'nongsanviet_cart_updated';

/**
 * Lấy danh sách sản phẩm trong giỏ hàng từ localStorage.
 * Trả về mảng rỗng nếu chưa có dữ liệu.
 */
export function getStoredCartItems(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    return [];
  } catch {
    return [];
  }
}

/**
 * Lưu danh sách sản phẩm vào localStorage và bắn event đồng bộ toàn app
 */
export function saveStoredCartItems(items: CartItem[]): void {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
  dispatchCartUpdated(items.length);
}

/**
 * Lấy số lượng loại sản phẩm trong giỏ (count badge trên header)
 */
export function getStoredCartCount(): number {
  return getStoredCartItems().length;
}

/**
 * Xóa toàn bộ sản phẩm trong giỏ hàng cục bộ (khi đăng xuất)
 */
export function clearStoredCartItems(): void {
  try {
    localStorage.removeItem(CART_STORAGE_KEY);
  } catch {
    // ignore
  }
  dispatchCartUpdated(0);
}

/**
 * Giỏ trên server là nguồn dữ liệu chính; localStorage chỉ là bản sao của lần tải gần nhất
 * (để hiện số trên header và hiển thị ngay khi mở trang).
 */
export function setCartFromServer(cart: Cart): CartItem[] {
  const items = cart.items ?? [];
  saveStoredCartItems(items);
  return items;
}

/**
 * Tải lại giỏ từ server và lưu vào bộ nhớ đệm. Lỗi mạng thì giữ nguyên bản đệm.
 */
export async function refreshCartFromServer(): Promise<CartItem[]> {
  if (!isLoggedIn()) return getStoredCartItems();
  try {
    return setCartFromServer(await shoppingService.getCart());
  } catch {
    return getStoredCartItems();
  }
}

/**
 * Thêm vào giỏ trên server rồi lưu giỏ server trả về. Lỗi thì ném ra để trang hiển thị.
 */
export async function addToServerCart(productId: number, quantity = 1, variantId?: number | null): Promise<Cart> {
  const cart = await shoppingService.addToCart(productId, quantity, variantId);
  setCartFromServer(cart);
  return cart;
}

/**
 * Bắn event để tất cả các trang / header đang mở cùng cập nhật số lượng
 */
function dispatchCartUpdated(count: number): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CART_COUNT_EVENT, { detail: { count } }));
  }
}

/**
 * Hook hoặc subscriber để component lắng nghe thay đổi giỏ hàng thời gian thực
 */
export function subscribeCartCount(onChange: (count: number) => void): () => void {
  const handler = (e: Event) => {
    const custom = e as CustomEvent<{ count: number }>;
    if (custom.detail && typeof custom.detail.count === 'number') {
      onChange(custom.detail.count);
    } else {
      onChange(getStoredCartCount());
    }
  };

  const storageHandler = (e: StorageEvent) => {
    if (e.key === CART_STORAGE_KEY) {
      onChange(getStoredCartCount());
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener(CART_COUNT_EVENT, handler);
    window.addEventListener('storage', storageHandler);
  }

  // Chạy callback ngay lập tức với số lượng hiện tại
  onChange(getStoredCartCount());

  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener(CART_COUNT_EVENT, handler);
      window.removeEventListener('storage', storageHandler);
    }
  };
}
