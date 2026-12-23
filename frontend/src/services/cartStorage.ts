import type { CartItem } from './shoppingService';

// Chỉ đọc/ghi giỏ trong localStorage; đồng bộ với server nằm ở cartSync.ts

const CART_STORAGE_KEY = 'nongsanviet_cart_items';
const CART_COUNT_EVENT = 'nongsanviet_cart_updated';

/** Khóa định danh một dòng giỏ: (productId, variantId) — id dòng chỉ dùng làm key cho React */
export function lineKey(productId: number, variantId?: number | null): string {
  return `${productId}:${variantId ?? '-'}`;
}

export const itemKey = (item: Pick<CartItem, 'productId' | 'variantId'>) => lineKey(item.productId, item.variantId);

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
 * Xóa toàn bộ sản phẩm trong giỏ hàng cục bộ (đăng xuất thì dùng resetCart trong cartSync)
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
