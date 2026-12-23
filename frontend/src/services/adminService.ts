import { request } from './apiClient';
import type { ApiResponse } from './addressService';
import type {
  AdminProductItem,
  AdminCategoryItem,
  AdminVoucherItem,
  AdminOrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  DiscountType,
  ProductUnit,
  CertificationType,
  CertStatus,
  VendorCertificationItem,
  ProductCertLinkStatus,
  ProductCertLinkReviewItem,
  VendorItem,
  VendorStatus,
  VendorAdminAction,
  AdminDashboard,
  AdminProductBatchItem,
  AdminBatchStatus,
  AdminUserItem,
  UserRole,
  UserStatus,
  AdminReviewItem,
  AdminReviewStatus,
  AdminRefundItem,
  RefundStatus,
} from '../types/admin';
import type { BatchStatus, FarmingLog } from '../types/vendorTraceability';

export interface BackendOrderResponse {
  id: number;
  orderCode: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  receiverName: string;
  receiverPhone: string;
  shippingAddress: string;
  note?: string;
  voucherCode?: string;
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  totalAmount: number;
  customerId?: number;
  customerName?: string;
  customerPhone?: string;
  paymentStatus?: string;
  transactionCode?: string;
  createdAt: string;
  items: Array<{
    productId: number;
    productName: string;
    imageUrl?: string;
    unit?: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
    vendorName?: string | null;
  }>;
  vendorOrders?: Array<{
    id: number;
    code: string;
    vendorName: string;
    status: OrderStatus;
    totalAmount: number;
    shippingFee: number;
    items: unknown[];
    cancelReason: string | null;
    cancelledBy: 'VENDOR' | 'ADMIN' | 'CUSTOMER' | null;
  }>;
}

export interface BackendProductResponse {
  id: number;
  name: string;
  slug: string;
  description: string;
  categoryId: number;
  categoryName: string;
  vendorId: number;
  vendorName: string;
  price: number;
  unit: string;
  region: string;
  season: string;
  certifications?: string[];
  imageUrls?: string[];
  // BigDecimal: có thể là số hoặc chuỗi; null = không giới hạn
  stockQuantity?: number | string | null;
  variants?: Array<{ id: number; name: string; stockQuantity?: number | string | null }> | null;
  status: 'AVAILABLE' | 'OUT_OF_STOCK' | 'SEASONAL' | 'HIDDEN';
  createdAt: string;
}

export interface BackendCategoryResponse {
  id: number;
  name: string;
  slug: string;
  description: string;
  imageUrl?: string | null;
  status?: 'ACTIVE' | 'INACTIVE';
  productCount?: number;
}

export interface BackendVoucherResponse {
  id: number;
  code: string;
  description: string;
  discountType: DiscountType;
  discountValue: number;
  // null = không giới hạn
  minOrderAmount?: number | string | null;
  maxDiscountAmount?: number | string | null;
  startDate?: string | null;
  expiryDate?: string | null;
  usageLimit?: number | null;
  usedCount?: number;
  active: boolean;
}

export interface BackendBatchSummary {
  id: number;
  batchCode: string;
  qrCode: string;
  productId?: number | null;
  productName?: string | null;
  vendorId?: number | null;
  vendorName?: string | null;
  productionDate?: string | null;
  harvestDate?: string | null;
  expiryDate?: string | null;
  // BigDecimal: có thể là số hoặc chuỗi
  quantity?: number | string | null;
  remainingQuantity?: number | string | null;
  status: BatchStatus;
  farmingLogCount?: number | null;
}

const BATCH_STATUS_TO_ADMIN: Record<BatchStatus, AdminBatchStatus> = {
  PLANTED: 'IN_PRODUCTION',
  GROWING: 'IN_PRODUCTION',
  HARVESTED: 'HARVESTED',
  IN_STOCK: 'SELLING',
  SOLD_OUT: 'SOLD_OUT',
  EXPIRED: 'EXPIRED',
};

const toNumberOrNull = (v: number | string | null | undefined): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export const mapBackendBatchToAdminItem = (b: BackendBatchSummary): AdminProductBatchItem => ({
  id: b.id,
  productId: b.productId ?? null,
  productName: b.productName ?? '',
  vendorId: b.vendorId ?? null,
  vendorName: b.vendorName ?? '',
  batchCode: b.batchCode,
  qrCode: b.qrCode,
  productionDate: b.productionDate ?? '',
  harvestDate: b.harvestDate ?? '',
  expiryDate: b.expiryDate ?? '',
  quantity: toNumberOrNull(b.quantity),
  remainingQuantity: toNumberOrNull(b.remainingQuantity),
  status: BATCH_STATUS_TO_ADMIN[b.status] ?? 'IN_PRODUCTION',
  farmingLogCount: b.farmingLogCount ?? undefined,
});

export const mapBackendProductToAdminItem = (p: BackendProductResponse): AdminProductItem => {
  const unitMap: Record<string, ProductUnit> = {
    KG: 'kg',
    GRAM: 'gram',
    BUNDLE: 'bó',
    BOX: 'hộp',
    TRAY: 'hộp',
    BAG: 'túi',
    PIECE: 'trái',
  };
  return {
    id: p.id,
    vendorId: p.vendorId || 0,
    vendorName: p.vendorName || 'Nông Hộ Liên Kết',
    categoryId: p.categoryId,
    categoryName: p.categoryName || 'Nông sản',
    name: p.name,
    slug: p.slug,
    description: p.description || '',
    price: p.price,
    // SEASONAL vẫn đang bán (theo mùa)
    status:
      p.status === 'AVAILABLE' || p.status === 'SEASONAL'
        ? 'ACTIVE'
        : p.status === 'HIDDEN'
        ? 'INACTIVE'
        : 'OUT_OF_STOCK',
    unit: unitMap[p.unit] || 'kg',
    createdAt: p.createdAt || new Date().toISOString(),
    imageUrl: p.imageUrls?.[0] || 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=400&q=80',
    certifications: p.certifications || [],
    stockQuantity: toNumberOrNull(p.stockQuantity),
    variants: (p.variants || []).map((v) => ({
      id: v.id,
      name: v.name,
      stockQuantity: toNumberOrNull(v.stockQuantity),
    })),
    soldQuantity: 0,
  };
};

export const mapBackendVoucherToAdminItem = (v: BackendVoucherResponse): AdminVoucherItem => ({
  id: v.id,
  code: v.code,
  name: v.description || v.code,
  description: v.description ?? null,
  discountType: v.discountType || 'PERCENT',
  discountValue: Number(v.discountValue) || 0,
  // Giữ nguyên null (= không giới hạn) để khi lưu lại không ghi đè bằng giá trị tự chế
  minOrderAmount: toNumberOrNull(v.minOrderAmount),
  maxDiscountAmount: toNumberOrNull(v.maxDiscountAmount),
  startAt: v.startDate ?? null,
  endAt: v.expiryDate ?? null,
  usageLimit: v.usageLimit ?? null,
  usedCount: v.usedCount || 0,
  status: v.active ? 'ACTIVE' : 'PAUSED',
});

export const mapBackendOrderToAdminItem = (o: BackendOrderResponse): AdminOrderItem => ({
  id: o.id,
  orderCode: o.orderCode,
  customerId: o.customerId || 0,
  customerName: o.customerName || o.receiverName,
  customerPhone: o.customerPhone || o.receiverPhone,
  date: o.createdAt || new Date().toISOString(),
  totalAmount: Number(o.totalAmount) || 0,
  shippingFee: Number(o.shippingFee) || 0,
  addressId: 0,
  receiverName: o.receiverName,
  receiverPhone: o.receiverPhone,
  detailAddress: o.shippingAddress,
  status: o.status,
  payment: {
    transactionCode: o.transactionCode || `TXN-${o.orderCode}`,
    paymentMethod: o.paymentMethod || 'COD',
    amount: Number(o.totalAmount) || 0,
    status: (o.paymentStatus === 'SUCCESS' ? 'PAID' : (o.paymentStatus as PaymentStatus) || 'PENDING'),
  },
  voucher: o.voucherCode
    ? {
        code: o.voucherCode,
        discountAmount: Number(o.discountAmount) || 0,
      }
    : undefined,
  items: (o.items || []).map((i, idx) => ({
    id: idx + 1,
    orderId: o.id,
    productId: i.productId,
    productName: i.productName,
    productImage: i.imageUrl || 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=400&q=80',
    vendorName: i.vendorName || 'Nông Hộ Liên Kết',
    price: Number(i.unitPrice) || 0,
    quantity: Number(i.quantity) || 1,
    unit: i.unit || 'kg',
  })),
  vendorOrders: (o.vendorOrders || []).map((vo) => ({
    id: vo.id,
    code: vo.code,
    vendorName: vo.vendorName,
    status: vo.status,
    totalAmount: Number(vo.totalAmount) || 0,
    shippingFee: Number(vo.shippingFee) || 0,
    itemCount: vo.items?.length ?? 0,
    cancelReason: vo.cancelReason,
    cancelledBy: vo.cancelledBy,
  })),
});

// ===== ĐÁNH GIÁ: khớp AdminReviewDtos.AdminReviewResponse =====
interface BackendAdminReview {
  id: number;
  customerId: number;
  customerName?: string | null;
  customerAvatar?: string | null;
  productId: number;
  productName?: string | null;
  vendorId?: number | null;
  vendorName?: string | null;
  orderId?: number | null;
  rating: number;
  comment?: string | null;
  createdAt: string;
  status?: AdminReviewStatus | null;
  hiddenReason?: string | null;
  hiddenAt?: string | null;
}

const mapAdminReview = (r: BackendAdminReview): AdminReviewItem => ({
  id: r.id,
  customerId: r.customerId,
  customerName: r.customerName || 'Khách hàng',
  customerAvatar: r.customerAvatar || undefined,
  productId: r.productId,
  productName: r.productName || `Sản phẩm #${r.productId}`,
  vendorId: r.vendorId ?? null,
  vendorName: r.vendorName ?? null,
  orderId: r.orderId ?? null,
  rating: Number(r.rating) || 0,
  comment: r.comment ?? null,
  createdAt: r.createdAt,
  // Dữ liệu cũ chưa có trạng thái = đang hiển thị
  status: r.status === 'HIDDEN' ? 'HIDDEN' : 'VISIBLE',
  hiddenReason: r.hiddenReason ?? null,
  hiddenAt: r.hiddenAt ?? null,
});

export const adminService = {
  // ===== 1. DANH MỤC (CATEGORIES) =====
  getCategories: async (): Promise<AdminCategoryItem[]> => {
    // Danh sách admin: gồm cả danh mục tạm ẩn
    const res = await request<ApiResponse<BackendCategoryResponse[]>>('/admin/categories');
    return (res.data || []).map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description || '',
      imageUrl: c.imageUrl ?? null,
      status: c.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
      productsCount: c.productCount || 0,
    }));
  },

  createCategory: async (data: { name: string; description?: string; status?: AdminCategoryItem['status'] }): Promise<AdminCategoryItem> => {
    const res = await request<ApiResponse<BackendCategoryResponse>>('/categories', {
      method: 'POST',
      body: JSON.stringify({
        name: data.name,
        description: data.description,
        status: data.status,
      }),
    });
    const c = res.data;
    return {
      id: c.id,
      name: c.name,
      description: c.description || '',
      imageUrl: c.imageUrl ?? null,
      status: c.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
      productsCount: 0,
    };
  },

  updateCategory: async (id: number, data: Partial<AdminCategoryItem>): Promise<AdminCategoryItem> => {
    const res = await request<ApiResponse<BackendCategoryResponse>>(`/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        name: data.name,
        description: data.description,
        imageUrl: data.imageUrl,
        status: data.status,
      }),
    });
    const c = res.data;
    return {
      id: c.id,
      name: c.name,
      description: c.description || '',
      imageUrl: c.imageUrl ?? null,
      status: c.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
      productsCount: c.productCount || 0,
    };
  },

  // Bật / tắt danh mục (admin)
  updateCategoryStatus: async (id: number, status: AdminCategoryItem['status']): Promise<AdminCategoryItem> => {
    const res = await request<ApiResponse<BackendCategoryResponse>>(`/admin/categories/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    const c = res.data;
    return {
      id: c.id,
      name: c.name,
      description: c.description || '',
      imageUrl: c.imageUrl ?? null,
      status: c.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
      productsCount: c.productCount || 0,
    };
  },

  deleteCategory: async (id: number): Promise<void> => {
    await request<ApiResponse<void>>(`/categories/${id}`, { method: 'DELETE' });
  },

  // ===== 2. SẢN PHẨM (PRODUCTS) =====
  getAdminProducts: async (categoryId?: number, keyword?: string): Promise<AdminProductItem[]> => {
    const params = new URLSearchParams();
    if (categoryId && categoryId > 0) params.set('categoryId', String(categoryId));
    if (keyword) params.set('keyword', keyword);
    params.set('size', '100'); // tối đa backend cho phép mỗi trang

    // Tải hết các trang: trang admin lọc, tìm và đếm sản phẩm ngay trên trình duyệt
    const items: AdminProductItem[] = [];
    let page = 0;
    let totalPages = 1;
    while (page < totalPages) {
      params.set('page', String(page));
      const res = await request<ApiResponse<{ content: BackendProductResponse[]; totalPages: number }>>(
        `/admin/products?${params.toString()}`
      );
      items.push(...(res.data?.content || []).map(mapBackendProductToAdminItem));
      totalPages = res.data?.totalPages ?? 0;
      page += 1;
    }
    return items;
  },

  toggleProductStatus: async (id: number, currentProduct: AdminProductItem): Promise<void> => {
    const nextStatus = currentProduct.status === 'ACTIVE' ? 'HIDDEN' : 'AVAILABLE';
    // Chỉ gửi trạng thái để không ghi đè nhà vườn, đơn vị, vùng... của sản phẩm
    await request<ApiResponse<BackendProductResponse>>(`/admin/products/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
  },

  deleteProduct: async (id: number): Promise<void> => {
    await request<ApiResponse<void>>(`/admin/products/${id}`, { method: 'DELETE' });
  },

  // ===== 3. MÃ GIẢM GIÁ (VOUCHERS) =====
  getVouchers: async (): Promise<AdminVoucherItem[]> => {
    const res = await request<ApiResponse<BackendVoucherResponse[]>>('/admin/vouchers');
    return (res.data || []).map(mapBackendVoucherToAdminItem);
  },

  createVoucher: async (data: Omit<AdminVoucherItem, 'id' | 'usedCount'>): Promise<AdminVoucherItem> => {
    const res = await request<ApiResponse<BackendVoucherResponse>>('/admin/vouchers', {
      method: 'POST',
      body: JSON.stringify({
        code: data.code,
        description: data.name,
        discountType: data.discountType,
        discountValue: data.discountValue,
        minOrderAmount: data.minOrderAmount,
        maxDiscountAmount: data.maxDiscountAmount,
        startDate: data.startAt,
        expiryDate: data.endAt,
        usageLimit: data.usageLimit,
        active: data.status === 'ACTIVE',
      }),
    });
    return mapBackendVoucherToAdminItem(res.data);
  },

  updateVoucher: async (id: number, data: Partial<AdminVoucherItem>, fullItem: AdminVoucherItem): Promise<AdminVoucherItem> => {
    const nextStatus = data.status !== undefined ? data.status : fullItem.status;
    const res = await request<ApiResponse<BackendVoucherResponse>>(`/admin/vouchers/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        code: fullItem.code,
        description: data.name !== undefined ? data.name : fullItem.description,
        discountType: data.discountType || fullItem.discountType,
        discountValue: data.discountValue !== undefined ? data.discountValue : fullItem.discountValue,
        minOrderAmount: data.minOrderAmount !== undefined ? data.minOrderAmount : fullItem.minOrderAmount,
        maxDiscountAmount: data.maxDiscountAmount !== undefined ? data.maxDiscountAmount : fullItem.maxDiscountAmount,
        startDate: data.startAt !== undefined ? data.startAt : fullItem.startAt,
        expiryDate: data.endAt !== undefined ? data.endAt : fullItem.endAt,
        usageLimit: data.usageLimit !== undefined ? data.usageLimit : fullItem.usageLimit,
        active: nextStatus === 'ACTIVE',
      }),
    });
    return mapBackendVoucherToAdminItem(res.data);
  },

  deleteVoucher: async (id: number): Promise<void> => {
    await request<ApiResponse<void>>(`/admin/vouchers/${id}`, { method: 'DELETE' });
  },

  // ===== 4. LÔ HÀNG & TRUY XUẤT (BATCHES) =====
  getBatches: async (productId?: number): Promise<AdminProductBatchItem[]> => {
    const query = productId ? `?productId=${productId}` : '';
    const res = await request<ApiResponse<BackendBatchSummary[]>>(`/admin/batches${query}`);
    return (res.data || []).map(mapBackendBatchToAdminItem);
  },

  // Nhật ký canh tác của 1 lô (khớp LogInfo), cũ → mới
  getBatchFarmingLogs: async (batchId: number): Promise<FarmingLog[]> => {
    const res = await request<ApiResponse<FarmingLog[]>>(`/admin/batches/${batchId}/farming-logs`);
    return res.data || [];
  },

  // ===== ĐÁNH GIÁ (REVIEWS) — kiểm duyệt ẩn / hiện =====
  /** GET /admin/reviews — mới nhất trước; không truyền status / rating = tất cả */
  getReviews: async (status?: AdminReviewStatus, rating?: number): Promise<AdminReviewItem[]> => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (rating) params.set('rating', String(rating));
    const query = params.toString();
    const res = await request<ApiResponse<BackendAdminReview[]>>(`/admin/reviews${query ? `?${query}` : ''}`);
    return (res.data || []).map(mapAdminReview);
  },

  /** PATCH /admin/reviews/{id}/visibility — HIDDEN: ẩn khỏi trang sản phẩm và điểm trung bình */
  updateReviewVisibility: async (
    id: number,
    status: AdminReviewStatus,
    reason?: string
  ): Promise<AdminReviewItem> => {
    const res = await request<ApiResponse<BackendAdminReview>>(`/admin/reviews/${id}/visibility`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    });
    return mapAdminReview(res.data);
  },

  // ===== 5. ĐƠN HÀNG (ORDERS) =====
  getOrders: async (): Promise<AdminOrderItem[]> => {
    const res = await request<ApiResponse<BackendOrderResponse[]>>('/admin/orders');
    return (res.data || []).map(mapBackendOrderToAdminItem);
  },

  updateOrderStatus: async (orderId: number, status: OrderStatus): Promise<AdminOrderItem> => {
    const res = await request<ApiResponse<BackendOrderResponse>>(`/admin/orders/${orderId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    return mapBackendOrderToAdminItem(res.data);
  },

  /** PUT /admin/orders/{id}/vendor-orders/{vendorOrderId}/status — đổi trạng thái riêng một kiện của nhà vườn */
  updateVendorOrderStatus: async (
    orderId: number,
    vendorOrderId: number,
    status: OrderStatus,
    reason?: string
  ): Promise<AdminOrderItem> => {
    const res = await request<ApiResponse<BackendOrderResponse>>(
      `/admin/orders/${orderId}/vendor-orders/${vendorOrderId}/status`,
      { method: 'PUT', body: JSON.stringify({ status, reason: reason || undefined }) }
    );
    return mapBackendOrderToAdminItem(res.data);
  },

  /** PUT /admin/orders/{orderId}/payment/confirm — xác nhận đã nhận tiền chuyển khoản (idempotent) */
  confirmOrderPayment: async (orderId: number, transactionCode?: string): Promise<void> => {
    await request<ApiResponse<unknown>>(`/admin/orders/${orderId}/payment/confirm`, {
      method: 'PUT',
      body: JSON.stringify({ transactionCode: transactionCode || undefined }),
    });
  },

  // ===== HOÀN TIỀN (REFUNDS) =====
  /** GET /admin/refunds — không truyền status = tất cả (mới nhất trước) */
  getRefunds: async (status?: RefundStatus): Promise<AdminRefundItem[]> => {
    const query = status ? `?status=${status}` : '';
    const res = await request<ApiResponse<BackendRefundResponse[]>>(`/admin/refunds${query}`);
    return (res.data || []).map(mapAdminRefund);
  },

  getRefund: async (id: number): Promise<AdminRefundItem> => {
    const res = await request<ApiResponse<BackendRefundResponse>>(`/admin/refunds/${id}`);
    return mapAdminRefund(res.data);
  },

  /** PUT /admin/refunds/{id}/complete — đánh dấu đã chuyển trả tiền cho khách */
  completeRefund: async (id: number, refundTransactionCode: string, note?: string): Promise<AdminRefundItem> => {
    const res = await request<ApiResponse<BackendRefundResponse>>(`/admin/refunds/${id}/complete`, {
      method: 'PUT',
      body: JSON.stringify({ refundTransactionCode, note: note || undefined }),
    });
    return mapAdminRefund(res.data);
  },

  /** POST /admin/orders/{orderId}/refund — admin chủ động hoàn tiền; cùng Idempotency-Key thì không tạo trùng */
  createManualRefund: async (
    orderId: number,
    amount: number,
    note: string,
    idempotencyKey: string
  ): Promise<AdminRefundItem> => {
    const res = await request<ApiResponse<BackendRefundResponse>>(`/admin/orders/${orderId}/refund`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify({ amount, note }),
    });
    return mapAdminRefund(res.data);
  },

  // ===== 6. CHỨNG NHẬN: bước 1 — duyệt giấy chứng nhận =====
  /** GET /admin/certifications — không truyền status = tất cả (mới nhất trước) */
  getCertifications: async (status?: CertStatus): Promise<VendorCertificationItem[]> => {
    const query = status ? `?status=${status}` : '';
    const res = await request<ApiResponse<BackendCertInfo[]>>(`/admin/certifications${query}`);
    return (res.data || []).map(mapCertInfo);
  },

  /** PATCH /admin/certifications/{id}/review — từ chối bắt buộc có lý do */
  reviewCertification: async (id: number, approved: boolean, reason?: string): Promise<VendorCertificationItem> => {
    const res = await request<ApiResponse<BackendCertInfo>>(`/admin/certifications/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ approved, reason }),
    });
    return mapCertInfo(res.data);
  },

  // ===== 7. CHỨNG NHẬN: bước 2 — xác minh chứng nhận gắn vào sản phẩm =====
  /** GET /admin/product-certifications */
  getProductCertLinks: async (status?: ProductCertLinkStatus): Promise<ProductCertLinkReviewItem[]> => {
    const query = status ? `?status=${status}` : '';
    const res = await request<ApiResponse<BackendCertLinkReview[]>>(`/admin/product-certifications${query}`);
    return (res.data || []).map(mapCertLinkReview);
  },

  /** PATCH /admin/product-certifications/{id}/review */
  reviewProductCertLink: async (id: number, approved: boolean, reason?: string): Promise<ProductCertLinkReviewItem> => {
    const res = await request<ApiResponse<BackendCertLinkReview>>(`/admin/product-certifications/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ approved, reason }),
    });
    return mapCertLinkReview(res.data);
  },

  // ===== 8. NHÀ VƯỜN (NÔNG HỘ / HTX) =====
  /** GET /admin/vendors — không truyền status = tất cả (mới nhất trước) */
  getVendors: async (status?: VendorStatus): Promise<VendorItem[]> => {
    const query = status ? `?status=${status}` : '';
    const res = await request<ApiResponse<BackendVendorResponse[]>>(`/admin/vendors${query}`);
    return (res.data || []).map(mapVendor);
  },

  /** GET /admin/vendors/{id} — hồ sơ mới nhất (kèm số đơn đang xử lý) */
  getVendor: async (id: number): Promise<VendorItem> => {
    const res = await request<ApiResponse<BackendVendorResponse>>(`/admin/vendors/${id}`);
    return mapVendor(res.data);
  },

  /**
   * PATCH /admin/vendors/{id}/approve | reject | lock | unlock.
   * Backend chỉ cho: duyệt/từ chối hồ sơ PENDING_APPROVAL, khóa gian hàng APPROVED, mở khóa LOCKED.
   * Từ chối bắt buộc có lý do.
   */
  updateVendorStatus: async (id: number, action: VendorAdminAction, reason?: string): Promise<VendorItem> => {
    const res = await request<ApiResponse<BackendVendorResponse>>(`/admin/vendors/${id}/${action}`, {
      method: 'PATCH',
      ...(action === 'reject' ? { body: JSON.stringify({ reason }) } : {}),
    });
    return mapVendor(res.data);
  },

  // ===== 9. TỔNG QUAN HỆ THỐNG =====
  /** GET /admin/dashboard?from&to (yyyy-MM-dd, tính trọn ngày); bỏ trống = 7 ngày gần nhất */
  getDashboard: async (from?: string, to?: string): Promise<AdminDashboard> => {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    const query = params.toString();
    const res = await request<ApiResponse<AdminDashboard>>(`/admin/dashboard${query ? `?${query}` : ''}`);
    return normalizeDashboard(res.data);
  },

  // ===== Người dùng =====
  /** GET /admin/users — mọi tài khoản, mới nhất trước, kèm số đơn và tổng chi tiêu */
  getUsers: async (): Promise<AdminUserItem[]> => {
    const res = await request<ApiResponse<BackendAdminUserResponse[]>>('/admin/users');
    return (res.data || []).map(mapAdminUser);
  },

  /**
   * PATCH /admin/users/{id}/status — khóa (BANNED) / mở khóa (ACTIVE).
   * Backend chặn tự khóa chính mình và khóa tài khoản quản trị viên (400 kèm thông báo).
   */
  updateUserStatus: async (id: number, status: 'ACTIVE' | 'BANNED'): Promise<AdminUserItem> => {
    const res = await request<ApiResponse<BackendAdminUserResponse>>(`/admin/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    return mapAdminUser(res.data);
  },
};

// BigDecimal của backend có thể về dạng chuỗi tùy cấu hình Jackson: ép về number cho chắc
const num = (v: unknown) => Number(v) || 0;
const numOrNull = (v: unknown) => (v === null || v === undefined ? null : Number(v));

const normalizeDashboard = (d: AdminDashboard): AdminDashboard => ({
  ...d,
  kpis: {
    ...d.kpis,
    revenue: num(d.kpis.revenue),
    revenueChange: numOrNull(d.kpis.revenueChange),
    grossSales: num(d.kpis.grossSales),
    discount: num(d.kpis.discount),
    averageOrderValue: num(d.kpis.averageOrderValue),
    averageOrderValueChange: numOrNull(d.kpis.averageOrderValueChange),
    newOrdersChange: numOrNull(d.kpis.newOrdersChange),
    cancellationRate: numOrNull(d.kpis.cancellationRate),
    newCustomersChange: numOrNull(d.kpis.newCustomersChange),
  },
  series: (d.series || []).map((p) => ({ ...p, revenue: num(p.revenue) })),
  categories: (d.categories || []).map((c) => ({ ...c, revenue: num(c.revenue), percent: num(c.percent) })),
  topProducts: (d.topProducts || []).map((p) => ({
    ...p,
    quantitySold: num(p.quantitySold),
    revenue: num(p.revenue),
  })),
  topVendors: (d.topVendors || []).map((v) => ({ ...v, revenue: num(v.revenue) })),
});

// ===== Nhà vườn: kiểu dữ liệu backend + ánh xạ =====

/** VendorResponse (BigDecimal tọa độ có thể về dạng number hoặc null) */
interface BackendVendorResponse {
  id: number;
  email?: string | null;
  representativeName?: string | null;
  phoneNumber?: string | null;
  businessType: VendorItem['businessType'];
  name?: string | null;
  province?: string | null;
  district?: string | null;
  ward?: string | null;
  address?: string | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
  businessLicenseUrl?: string | null;
  idCardFrontUrl?: string | null;
  idCardBackUrl?: string | null;
  landUseCertUrl?: string | null;
  description?: string | null;
  avatarUrl?: string | null;
  status: VendorStatus;
  rejectionReason?: string | null;
  createdAt?: string | null;
  openOrderCount?: number | null;
}

const toCoord = (v: number | string | null | undefined): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const mapVendor = (v: BackendVendorResponse): VendorItem => ({
  id: v.id,
  email: v.email || '',
  representativeName: v.representativeName || '',
  phoneNumber: v.phoneNumber || '',
  businessType: v.businessType,
  name: v.name || `Nhà vườn #${v.id}`,
  province: v.province || '',
  district: v.district || '',
  ward: v.ward || '',
  address: v.address || '',
  latitude: toCoord(v.latitude),
  longitude: toCoord(v.longitude),
  businessLicenseUrl: v.businessLicenseUrl || null,
  idCardFrontUrl: v.idCardFrontUrl || null,
  idCardBackUrl: v.idCardBackUrl || null,
  landUseCertUrl: v.landUseCertUrl || null,
  description: v.description || '',
  avatarUrl: v.avatarUrl || null,
  status: v.status,
  createdAt: v.createdAt || '',
  rejectionReason: v.rejectionReason ?? null,
  openOrderCount: v.openOrderCount ?? null,
});

// ===== Chứng nhận: kiểu dữ liệu backend + ánh xạ =====

/** TraceabilityDtos.CertInfo */
interface BackendCertInfo {
  id: number;
  type: CertificationType;
  certificateCode: string;
  issuer?: string | null;
  issueDate?: string | null;
  expiryDate?: string | null;
  status: CertStatus;
  documentUrl?: string | null;
  rejectionReason?: string | null;
  scopeItems?: string[] | null;
  vendorId?: number | null;
  vendorName?: string | null;
  createdAt?: string | null;
}

/** CertificationDtos.CertLinkReviewInfo */
interface BackendCertLinkReview {
  id: number;
  productId: number;
  productName: string;
  productImageUrl?: string | null;
  categoryName?: string | null;
  vendorId?: number | null;
  vendorName?: string | null;
  certification: BackendCertInfo;
  scopeItem?: string | null;
  status: ProductCertLinkStatus;
  rejectionReason?: string | null;
  createdAt?: string | null;
  reviewedAt?: string | null;
}

const mapCertInfo = (c: BackendCertInfo): VendorCertificationItem => ({
  id: c.id,
  vendorId: c.vendorId ?? 0,
  vendorName: c.vendorName || '—',
  certificationType: c.type,
  certificateCode: c.certificateCode,
  issuer: c.issuer || '',
  issueDate: c.issueDate || '',
  expiryDate: c.expiryDate || '',
  documentUrl: c.documentUrl || '',
  status: c.status,
  createdAt: c.createdAt || '',
  scopeItems: c.scopeItems || [],
  rejectionReason: c.rejectionReason ?? null,
});

const mapCertLinkReview = (l: BackendCertLinkReview): ProductCertLinkReviewItem => ({
  ...l,
  certification: mapCertInfo(l.certification),
});

// ===== Người dùng: kiểu dữ liệu backend + ánh xạ =====

/** AdminUserDtos.AdminUserResponse */
interface BackendAdminUserResponse {
  id: number;
  email?: string | null;
  phoneNumber?: string | null;
  fullName?: string | null;
  avatarUrl?: string | null;
  vendorName?: string | null;
  authProvider?: AdminUserItem['authProvider'];
  roles?: UserRole[] | null;
  primaryRole?: UserRole | null;
  status: UserStatus;
  createdAt?: string | null;
  updatedAt?: string | null;
  ordersCount?: number | null;
  totalSpent?: number | string | null;
}

const mapAdminUser = (u: BackendAdminUserResponse): AdminUserItem => {
  const roles: UserRole[] = u.roles && u.roles.length > 0 ? u.roles : [u.primaryRole || 'CUSTOMER'];
  return {
    id: u.id,
    email: u.email || '',
    phoneNumber: u.phoneNumber || null,
    name: u.fullName || u.vendorName || u.email || `Người dùng #${u.id}`,
    avatarUrl: u.avatarUrl || null,
    vendorName: u.vendorName || null,
    authProvider: u.authProvider ?? null,
    roles,
    role: u.primaryRole || roles[0],
    status: u.status,
    createdAt: u.createdAt || '',
    updatedAt: u.updatedAt ?? null,
    ordersCount: Number(u.ordersCount) || 0,
    // BigDecimal có thể về dạng chuỗi
    totalSpent: Number(u.totalSpent) || 0,
  };
};

// ===== Hoàn tiền: kiểu dữ liệu backend + ánh xạ =====

/** RefundDtos.RefundResponse (BigDecimal có thể về dạng chuỗi) */
interface BackendRefundResponse {
  id: number;
  orderId: number;
  orderCode: string;
  amount: number | string;
  reason: AdminRefundItem['reason'];
  status: RefundStatus;
  sourceTransactionCode?: string | null;
  refundTransactionCode?: string | null;
  senderName?: string | null;
  senderAccount?: string | null;
  note?: string | null;
  completedBy?: string | null;
  createdAt: string;
  completedAt?: string | null;
}

const mapAdminRefund = (r: BackendRefundResponse): AdminRefundItem => ({
  id: r.id,
  orderId: r.orderId,
  orderCode: r.orderCode,
  amount: Number(r.amount) || 0,
  reason: r.reason,
  status: r.status,
  sourceTransactionCode: r.sourceTransactionCode ?? null,
  refundTransactionCode: r.refundTransactionCode ?? null,
  senderName: r.senderName ?? null,
  senderAccount: r.senderAccount ?? null,
  note: r.note ?? null,
  completedBy: r.completedBy ?? null,
  createdAt: r.createdAt,
  completedAt: r.completedAt ?? null,
});
