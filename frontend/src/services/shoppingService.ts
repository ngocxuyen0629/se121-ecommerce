import { request } from './apiClient';
import type { ApiResponse } from './addressService';

export interface CartItem {
  id: number;
  productId: number;
  productName: string;
  /** Phân loại đã chọn (null nếu sản phẩm không có phân loại) */
  variantId?: number | null;
  variantName?: string | null;
  imageUrl: string | null;
  unit: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  available: boolean;
  /** Tồn kho còn lại của sản phẩm / phân loại; null hoặc không có = không giới hạn */
  stockQuantity?: number | null;
}

export interface Cart {
  items: CartItem[];
  totalItems: number;
  subtotal: number;
}

/** Một kiện hàng của một nhà vườn (vendorId null = sàn tự bán) */
export interface CheckoutGroup {
  vendorId: number | null;
  vendorName: string;
  itemCount: number;
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  totalAmount: number;
}

export interface CheckoutPreview {
  subtotal: number;
  voucherCode: string | null;
  discountAmount: number;
  /** Tổng phí ship của các kiện */
  shippingFee: number;
  totalAmount: number;
  groups?: CheckoutGroup[];
}

// Giá trị backend có thể trả về (đơn cũ vẫn có thể là VNPAY/MOMO)
export type PaymentMethod = 'COD' | 'MOCK_ONLINE' | 'VNPAY' | 'MOMO' | 'BANK_TRANSFER';

// Phương thức được phép gửi khi đặt hàng: VNPAY/MOMO/thẻ chưa tích hợp cổng thanh toán, backend sẽ từ chối
export type CheckoutPaymentMethod = 'COD' | 'BANK_TRANSFER';

export interface BankInfo {
  bankName: string;
  bin: string;
  accountNumber: string;
  accountName: string;
}

// Thông tin thanh toán của đơn; chuyển khoản chưa thanh toán thì có mã QR (data URI) và nội dung chuyển khoản
export interface PaymentInfo {
  method: PaymentMethod;
  status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'CANCELLED' | 'REFUNDED';
  amount: number;
  paidAt: string | null;
  transactionCode: string | null;
  bank?: BankInfo | null;
  transferContent?: string | null;
  /** Hạn chuyển khoản, quá hạn đơn tự hủy (chỉ có khi còn chờ chuyển khoản) */
  expiresAt?: string | null;
  qrPayload?: string | null;
  qrImage?: string | null;
}

export interface CreateOrderPayload {
  addressId: number;
  paymentMethod: CheckoutPaymentMethod;
  voucherCode?: string;
  note?: string;
  /** Các dòng được đặt (không được rỗng) */
  items: OrderLine[];
  /** Tổng tiền khách đã thấy ở lần preview gần nhất; lệch với server thì nhận 409 PRICE_CHANGED */
  expectedTotal: number;
}

/** Một dòng gửi lên server: định danh bằng (productId, variantId), không dùng id dòng giỏ */
export interface OrderLine {
  productId: number;
  variantId: number | null;
  quantity: number;
}

export interface OrderItem {
  productId: number;
  productName: string;
  variantId?: number | null;
  variantName?: string | null;
  imageUrl: string | null;
  unit: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  vendorOrderId?: number | null;
  vendorName?: string | null;
}

export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPING' | 'DELIVERED' | 'CANCELLED';

/** Đơn con của một nhà vườn trong đơn hàng (mỗi nhà vườn tự xác nhận, giao hoặc hủy phần của mình) */
export interface VendorOrderPart {
  id: number;
  code: string;
  orderId: number;
  orderCode: string;
  vendorId: number | null;
  vendorName: string;
  status: OrderStatus;
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  totalAmount: number;
  cancelReason: string | null;
  cancelledBy: 'VENDOR' | 'ADMIN' | 'CUSTOMER' | null;
  createdAt: string;
  confirmedAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  items: OrderItem[];
}

export interface Order {
  id: number;
  orderCode: string;
  status: string;
  paymentMethod: PaymentMethod;
  receiverName: string;
  receiverPhone: string;
  shippingAddress: string;
  note: string | null;
  voucherCode: string | null;
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  totalAmount: number;
  items: OrderItem[];
  /** Đơn con theo nhà vườn */
  vendorOrders?: VendorOrderPart[];
  createdAt: string;
  paymentStatus?: string;
  payment?: PaymentInfo | null;
}

export interface ProductSummary {
  id: number;
  name: string;
  categoryId?: number;
  categoryName: string;
  /** Có phân loại thì là giá thấp nhất trong các phân loại */
  price: number;
  /** Phân loại đang bán, mỗi loại một giá (rỗng = bán theo giá chung) */
  variants?:
    | {
        id: number;
        name: string;
        price: number;
        originalPrice?: number | null;
        /** Tồn kho của phân loại; null = không giới hạn */
        stockQuantity?: number | null;
      }[]
    | null;
  /** Tồn kho khi không có phân loại; null = không giới hạn */
  stockQuantity?: number | null;
  unit: string;
  imageUrls: string[] | null;
  status: string;
  description?: string | null;
  vendorName?: string | null;
  region?: string | null;
  season?: string | null;
  certifications?: string[] | null;
  cultivationProcess?: string | null;
  harvestDate?: string | null;
  expiryDate?: string | null;
  freshnessNote?: string | null;
}

export const SEASON_LABELS: Record<string, string> = {
  SPRING: 'Mùa xuân',
  SUMMER: 'Mùa hè',
  AUTUMN: 'Mùa thu',
  WINTER: 'Mùa đông',
  ALL_YEAR: 'Quanh năm',
};

export const CERT_LABELS: Record<string, string> = {
  VIETGAP: 'VietGAP',
  GLOBALGAP: 'GlobalGAP',
  OCOP: 'OCOP',
  ORGANIC: 'Hữu cơ',
};

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  productCount?: number;
}

export interface ProductPage {
  content: ProductSummary[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export const UNIT_LABELS: Record<string, string> = {
  KG: 'kg',
  GRAM: 'g',
  BUNDLE: 'bó',
  TRAY: 'khay',
  BOX: 'hộp',
  BAG: 'túi',
  PIECE: 'cái',
};

export const formatVnd = (n: number) => Math.round(n).toLocaleString('vi-VN') + 'đ';

export const isLoggedIn = () =>
  !!(localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken'));

export const shoppingService = {
  getProducts: async (size = 8): Promise<ProductSummary[]> => {
    const res = await request<ApiResponse<{ content: ProductSummary[] }>>(`/products?size=${size}`);
    return res.data.content;
  },

  getCategories: async (): Promise<Category[]> =>
    // API không đảm bảo thứ tự: sắp theo id để thẻ danh mục ổn định
    (await request<ApiResponse<Category[]>>('/categories')).data.sort((a, b) => a.id - b.id),

  getProductById: async (id: number): Promise<ProductSummary> =>
    (await request<ApiResponse<ProductSummary>>(`/products/${id}`)).data,

  getRegions: async (): Promise<string[]> =>
    (await request<ApiResponse<string[]>>('/products/regions')).data,

  searchProducts: async (opts: {
    categoryId?: number;
    keyword?: string;
    region?: string;
    season?: string;
    certification?: string;
    minPrice?: number;
    maxPrice?: number;
    sort?: string;
    page?: number;
    size?: number;
  }): Promise<ProductPage> => {
    const q = new URLSearchParams();
    if (opts.categoryId) q.set('categoryId', String(opts.categoryId));
    if (opts.keyword) q.set('keyword', opts.keyword);
    if (opts.region) q.set('region', opts.region);
    if (opts.season) q.set('season', opts.season);
    if (opts.certification) q.set('certification', opts.certification);
    if (opts.minPrice != null) q.set('minPrice', String(opts.minPrice));
    if (opts.maxPrice != null) q.set('maxPrice', String(opts.maxPrice));
    q.set('sort', opts.sort ?? 'newest');
    q.set('page', String(opts.page ?? 0));
    q.set('size', String(opts.size ?? 12));
    return (await request<ApiResponse<ProductPage>>(`/products?${q.toString()}`)).data;
  },

  findProductIdByName: async (name: string): Promise<number | null> => {
    const res = await request<ApiResponse<{ content: ProductSummary[] }>>(
      `/products?size=1&keyword=${encodeURIComponent(name)}`,
    );
    return res.data.content[0]?.id ?? null;
  },

  getCart: async (): Promise<Cart> => (await request<ApiResponse<Cart>>('/cart')).data,

  // Đặt số lượng TUYỆT ĐỐI cho một dòng (chưa có thì thêm); gọi lại nhiều lần vẫn cùng kết quả
  setCartLine: async (line: OrderLine, init: RequestInit = {}): Promise<Cart> =>
    (
      await request<ApiResponse<Cart>>('/cart/lines', {
        ...init,
        method: 'PUT',
        body: JSON.stringify({ productId: line.productId, variantId: line.variantId ?? null, quantity: line.quantity }),
      })
    ).data,

  // Xóa một dòng; dòng không tồn tại cũng không lỗi
  removeCartLine: async (productId: number, variantId: number | null, init: RequestInit = {}): Promise<Cart> => {
    const q = new URLSearchParams({ productId: String(productId) });
    if (variantId != null) q.set('variantId', String(variantId));
    return (await request<ApiResponse<Cart>>(`/cart/lines?${q.toString()}`, { ...init, method: 'DELETE' })).data;
  },

  // Thay cả giỏ trên server (tối đa 100 dòng); dòng không hợp lệ bị bỏ qua
  replaceCart: async (items: OrderLine[], init: RequestInit = {}): Promise<Cart> =>
    (
      await request<ApiResponse<Cart>>('/cart', {
        ...init,
        method: 'PUT',
        body: JSON.stringify({ items }),
      })
    ).data,

  // Tính tiền cho đúng các dòng đang thanh toán
  previewCheckout: async (voucherCode: string | undefined, items: OrderLine[]): Promise<CheckoutPreview> =>
    (
      await request<ApiResponse<CheckoutPreview>>('/checkout/preview', {
        method: 'POST',
        body: JSON.stringify({ voucherCode: voucherCode || null, items }),
      })
    ).data,

  // idempotencyKey: gửi lại cùng khóa (timeout, bấm đúp) thì backend trả về đúng đơn đã tạo thay vì tạo thêm
  createOrder: async (payload: CreateOrderPayload, idempotencyKey?: string): Promise<Order> =>
    (
      await request<ApiResponse<Order>>('/orders', {
        method: 'POST',
        body: JSON.stringify(payload),
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      })
    ).data,

  applyVoucher: async (code: string): Promise<{ code: string; description: string; subtotal: number; discountAmount: number }> =>
    (
      await request<ApiResponse<{ code: string; description: string; subtotal: number; discountAmount: number }>>('/vouchers/apply', {
        method: 'POST',
        body: JSON.stringify({ code }),
      })
    ).data,

  getOrder: async (id: number): Promise<Order> =>
    (await request<ApiResponse<Order>>(`/orders/${id}`)).data,

  getMyOrders: async (): Promise<Order[]> =>
    (await request<ApiResponse<Order[]>>('/orders')).data,

  // Khách tự hủy đơn (chỉ được khi mọi phần còn hiệu lực đang chờ xác nhận / đã xác nhận); trả về đơn đã cập nhật
  cancelOrder: async (orderId: number, reason: string): Promise<Order> =>
    (
      await request<ApiResponse<Order>>(`/orders/${orderId}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      })
    ).data,
};
