import type { CartItem } from './shoppingService';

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
 * Kiểm tra xem người dùng đã đăng nhập chưa
 */
function isUserLoggedIn(): boolean {
  try {
    return !!(localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken'));
  } catch {
    return false;
  }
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
 * Thêm sản phẩm vào giỏ hàng cục bộ (chỉ cho phép khi đã đăng nhập)
 */
export function addStoredCartItem(
  product: {
    id: number;
    name: string;
    price: number;
    imageUrl?: string;
    unit?: string;
    /** Phân loại đã chọn: cùng sản phẩm khác phân loại là 2 dòng riêng */
    variantId?: number | null;
    variantName?: string | null;
  },
  quantity = 1,
): CartItem[] {
  if (!isUserLoggedIn()) {
    return getStoredCartItems();
  }

  const currentItems = getStoredCartItems();
  const variantId = product.variantId ?? null;
  const existingIndex = currentItems.findIndex(
    (item) => item.productId === product.id && (item.variantId ?? null) === variantId,
  );

  let updated: CartItem[];
  if (existingIndex >= 0) {
    const existing = currentItems[existingIndex];
    const newQty = existing.quantity + quantity;
    updated = [...currentItems];
    updated[existingIndex] = {
      ...existing,
      quantity: newQty,
      lineTotal: existing.unitPrice * newQty,
    };
  } else {
    const newItem: CartItem = {
      id: Date.now() + Math.floor(Math.random() * 10000),
      productId: product.id,
      productName: product.name,
      variantId,
      variantName: product.variantName ?? null,
      imageUrl: product.imageUrl || null,
      unit: product.unit || 'Kg',
      unitPrice: product.price,
      quantity,
      lineTotal: product.price * quantity,
      available: true,
    };
    updated = [newItem, ...currentItems];
  }

  saveStoredCartItems(updated);
  return updated;
}

/**
 * Cập nhật số lượng của một item
 */
export function updateStoredCartQty(itemId: number, quantity: number): CartItem[] {
  if (quantity < 1) return getStoredCartItems();
  const currentItems = getStoredCartItems();
  const updated = currentItems.map((item) =>
    item.id === itemId
      ? { ...item, quantity, lineTotal: item.unitPrice * quantity }
      : item,
  );
  saveStoredCartItems(updated);
  return updated;
}

/**
 * Xóa một sản phẩm khỏi giỏ hàng
 */
export function removeStoredCartItem(itemId: number): CartItem[] {
  const currentItems = getStoredCartItems();
  const updated = currentItems.filter((item) => item.id !== itemId);
  saveStoredCartItems(updated);
  return updated;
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
