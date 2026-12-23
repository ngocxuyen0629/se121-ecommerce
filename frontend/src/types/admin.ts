export type VendorBusinessType = 'INDIVIDUAL' | 'COOPERATIVE' | 'ENTERPRISE';
/** Khớp enum VendorStatus của backend */
export type VendorStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'LOCKED';

/** Thao tác admin trên hồ sơ nhà vườn: PATCH /admin/vendors/{id}/{action} */
export type VendorAdminAction = 'approve' | 'reject' | 'lock' | 'unlock';

/** Khớp VendorResponse của backend */
export interface VendorItem {
  id: number; // 1-1 với users.id
  email: string;
  representativeName: string;
  phoneNumber: string;
  businessType: VendorBusinessType;
  name: string; // Tên cơ sở / Tên thương hiệu
  province: string;
  district: string;
  ward: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  businessLicenseUrl: string | null;
  idCardFrontUrl: string | null;
  idCardBackUrl: string | null;
  landUseCertUrl: string | null;
  description: string;
  avatarUrl: string | null;
  status: VendorStatus;
  createdAt: string;
  rejectionReason: string | null;
  /** Số đơn con còn đang xử lý (PENDING/CONFIRMED/PROCESSING/SHIPPING); null nếu backend không trả */
  openOrderCount: number | null;
}

export type CertificationType = 'VIETGAP' | 'GLOBALGAP' | 'OCOP' | 'ORGANIC';
export type CertStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED';

export interface VendorCertificationItem {
  id: number;
  vendorId: number;
  vendorName: string;
  certificationType: CertificationType;
  certificateCode: string;
  issuer: string;
  issueDate: string;
  expiryDate: string;
  documentUrl: string;
  status: CertStatus;
  createdAt: string;
  notes?: string;
  /** Các sản phẩm vendor khai là có ghi trên giấy chứng nhận */
  scopeItems?: string[];
  rejectionReason?: string | null;
}

/** Trạng thái xác minh 1 chứng nhận gắn vào 1 sản phẩm (product_certifications) */
export type ProductCertLinkStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

/** Hàng đợi xác minh: đối chiếu sản phẩm với giấy chứng nhận — khớp CertLinkReviewInfo */
export interface ProductCertLinkReviewItem {
  id: number;
  productId: number;
  productName: string;
  productImageUrl?: string | null;
  categoryName?: string | null;
  vendorId?: number | null;
  vendorName?: string | null;
  certification: VendorCertificationItem;
  /** Dòng trên giấy mà vendor khai là tương ứng với sản phẩm */
  scopeItem?: string | null;
  status: ProductCertLinkStatus;
  rejectionReason?: string | null;
  createdAt?: string | null;
  reviewedAt?: string | null;
}

export type ProductStatus = 'ACTIVE' | 'INACTIVE' | 'PENDING' | 'OUT_OF_STOCK';
export type ProductUnit = 'kg' | 'gram' | 'bó' | 'hộp' | 'túi' | 'trái';

export interface AdminProductItem {
  id: number;
  vendorId: number;
  vendorName: string;
  categoryId: number;
  categoryName: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  status: ProductStatus;
  unit: ProductUnit;
  createdAt: string;
  updatedAt?: string;
  imageUrl: string;
  certifications: string[];
  /** Tồn kho khi không có phân loại; null = không giới hạn */
  stockQuantity: number | null;
  /** Phân loại đang bán (rỗng = bán theo giá chung), mỗi phân loại có tồn kho riêng */
  variants: Array<{ id: number; name: string; stockQuantity: number | null }>;
  soldQuantity: number;
}

export interface AdminCategoryItem {
  id: number;
  name: string;
  description: string;
  imageUrl?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  productsCount: number;
}

export type ActivityType = 'GIEO_HAT' | 'BON_PHAN' | 'TUOI_TIEU' | 'PHONG_TRU_SAU_BENH' | 'THU_HOACH' | 'DONG_GOI';

export interface FarmingLogItem {
  id: number;
  batchId: number;
  activityDate: string;
  activityType: ActivityType;
  description: string;
  createdAt: string;
  images?: string[];
}

export interface TraceabilityRecordItem {
  id: number;
  batchId: number;
  qrCode: string;
  description: string;
  createdAt: string;
  scansCount: number;
}

export type AdminBatchStatus = 'IN_PRODUCTION' | 'HARVESTED' | 'SELLING' | 'SOLD_OUT' | 'EXPIRED';

// Lô hàng ở trang admin — khớp TraceabilityDtos.BatchSummary (GET /admin/batches).
// Trường không có dữ liệu: id = null, chuỗi = '' (ngày yyyy-MM-dd), số lượng = null.
export interface AdminProductBatchItem {
  id: number;
  productId: number | null;
  productName: string;
  vendorId: number | null;
  vendorName: string;
  batchCode: string;
  qrCode?: string;
  productionDate: string;
  harvestDate: string;
  expiryDate: string;
  quantity: number | null;
  remainingQuantity: number | null;
  status: AdminBatchStatus;
  farmingLogCount?: number;
  // Nhật ký canh tác được tải riêng khi mở chi tiết lô (GET /admin/batches/{id}/farming-logs)
  logs?: FarmingLogItem[];
  traceability?: TraceabilityRecordItem;
}

export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPING' | 'DELIVERED' | 'CANCELLED';
export type PaymentMethod = 'COD' | 'VNPAY' | 'MOMO' | 'BANK_TRANSFER';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

export interface AdminOrderItemDetail {
  id: number;
  orderId: number;
  productId: number;
  productName: string;
  productImage: string;
  vendorName: string;
  price: number;
  quantity: number;
  unit: string;
}

export interface AdminOrderItem {
  id: number;
  orderCode: string;
  customerId: number;
  customerName: string;
  customerPhone: string;
  date: string;
  totalAmount: number;
  shippingFee: number;
  addressId: number;
  receiverName: string;
  receiverPhone: string;
  detailAddress: string;
  status: OrderStatus;
  payment: {
    transactionCode: string;
    paymentMethod: PaymentMethod;
    amount: number;
    paidAt?: string;
    status: PaymentStatus;
  };
  voucher?: {
    code: string;
    discountAmount: number;
  };
  items: AdminOrderItemDetail[];
  /** Đơn con theo từng nhà vườn, mỗi đơn con có trạng thái riêng */
  vendorOrders?: AdminVendorOrderPart[];
}

export interface AdminVendorOrderPart {
  id: number;
  code: string;
  vendorName: string;
  status: OrderStatus;
  totalAmount: number;
  shippingFee: number;
  itemCount: number;
  cancelReason: string | null;
  cancelledBy: 'VENDOR' | 'ADMIN' | 'CUSTOMER' | null;
}

// ===== Hoàn tiền: khớp RefundDtos.RefundResponse =====
export type RefundStatus = 'PENDING' | 'COMPLETED';
export type RefundReason =
  | 'ORDER_CANCELLED'
  | 'MANUAL'
  | 'LATE_PAYMENT'
  | 'DUPLICATE_PAYMENT'
  | 'UNDERPAYMENT'
  | 'OVERPAYMENT';

export interface AdminRefundItem {
  id: number;
  orderId: number;
  orderCode: string;
  amount: number;
  reason: RefundReason;
  status: RefundStatus;
  sourceTransactionCode: string | null;
  refundTransactionCode: string | null;
  senderName: string | null;
  senderAccount: string | null;
  note: string | null;
  completedBy: string | null;
  createdAt: string;
  completedAt: string | null;
}

/** Khớp enum DiscountType của backend */
export type DiscountType = 'PERCENT' | 'FIXED';
export type VoucherStatus = 'ACTIVE' | 'EXPIRED' | 'PAUSED';

export interface AdminVoucherItem {
  id: number;
  code: string;
  name: string;
  /** Mô tả gốc của backend (name dùng code thay thế khi mô tả trống) */
  description?: string | null;
  discountType: DiscountType;
  discountValue: number;
  /** null = không yêu cầu đơn tối thiểu */
  minOrderAmount: number | null;
  /** null = không giới hạn số tiền giảm */
  maxDiscountAmount: number | null;
  /** Giờ địa phương không kèm múi giờ (LocalDateTime); null = không giới hạn */
  startAt: string | null;
  endAt: string | null;
  /** null = không giới hạn lượt dùng */
  usageLimit: number | null;
  usedCount: number;
  status: VoucherStatus;
}

export type UserRole = 'ADMIN' | 'VENDOR' | 'CUSTOMER';
export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'BANNED' | 'PENDING';

/** Tài khoản trong tab "Người dùng" (GET /admin/users) */
export interface AdminUserItem {
  id: number;
  authProvider: 'LOCAL' | 'GOOGLE' | 'FACEBOOK' | null;
  email: string;
  phoneNumber: string | null;
  name: string;
  avatarUrl?: string | null;
  /** Tên gian hàng nếu tài khoản có hồ sơ nhà vườn */
  vendorName?: string | null;
  createdAt: string;
  updatedAt?: string | null;
  status: UserStatus;
  /** Vai trò chính (ADMIN > VENDOR > CUSTOMER) */
  role: UserRole;
  /** Mọi vai trò của tài khoản (một tài khoản có thể vừa là khách vừa là nhà vườn); luôn có khi lấy từ API */
  roles?: UserRole[];
  /** Số đơn đã đặt (mọi trạng thái) */
  ordersCount?: number;
  /** Tiền hàng − voucher của các đơn đã giao (không gồm phí ship) */
  totalSpent?: number;
}

export type AdminReviewStatus = 'VISIBLE' | 'HIDDEN';

/** GET /admin/reviews — khớp AdminReviewDtos.AdminReviewResponse của backend */
export interface AdminReviewItem {
  id: number;
  customerId: number;
  customerName: string;
  customerAvatar?: string;
  productId: number;
  productName: string;
  vendorId?: number | null;
  vendorName?: string | null;
  /** Đơn DELIVERED làm căn cứ cho phép đánh giá */
  orderId?: number | null;
  rating: number; // 1-5
  comment?: string | null;
  createdAt: string;
  /** HIDDEN: không hiển thị ở trang sản phẩm, không tính vào điểm trung bình */
  status: AdminReviewStatus;
  hiddenReason?: string | null;
  hiddenAt?: string | null;
}

/** GET /admin/dashboard — khớp AdminDashboardDtos của backend */
export interface AdminDashboardKpis {
  /** Doanh thu = tiền hàng − voucher của đơn con đã giao (theo ngày giao), không gồm phí ship */
  revenue: number;
  /** % so với kỳ trước; null = kỳ trước bằng 0 */
  revenueChange: number | null;
  grossSales: number;
  discount: number;
  deliveredOrders: number;
  averageOrderValue: number;
  averageOrderValueChange: number | null;
  /** Đơn của khách tạo trong kỳ */
  newOrders: number;
  newOrdersChange: number | null;
  cancelledOrders: number;
  cancellationRate: number | null;
  newCustomers: number;
  newCustomersChange: number | null;
}

export interface AdminDashboardSnapshot {
  totalCustomers: number;
  approvedVendors: number;
  pendingVendors: number;
  lockedVendors: number;
  pendingCertifications: number;
  pendingProductCertifications: number;
  activeProducts: number;
  totalProducts: number;
  ordersByStatus: Record<OrderStatus, number>;
  /** Chờ xác nhận + đã xác nhận + đang chuẩn bị */
  ordersNeedingAction: number;
}

export interface AdminDashboardSeriesPoint {
  period: string;
  revenue: number;
  deliveredOrders: number;
  newOrders: number;
}

export interface AdminDashboardCategoryShare {
  categoryId: number | null;
  categoryName: string;
  /** Tiền hàng trước voucher */
  revenue: number;
  percent: number;
}

export interface AdminDashboardTopProduct {
  productId: number;
  productName: string;
  imageUrl: string | null;
  vendorName: string | null;
  quantitySold: number;
  revenue: number;
}

export interface AdminDashboardTopVendor {
  /** null = sàn tự bán */
  vendorId: number | null;
  vendorName: string;
  deliveredOrders: number;
  revenue: number;
}

export interface AdminDashboard {
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
  groupBy: 'DAY' | 'MONTH';
  kpis: AdminDashboardKpis;
  snapshot: AdminDashboardSnapshot;
  series: AdminDashboardSeriesPoint[];
  categories: AdminDashboardCategoryShare[];
  topProducts: AdminDashboardTopProduct[];
  topVendors: AdminDashboardTopVendor[];
}
