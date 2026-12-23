// Số liệu trang "Tổng quan" của kênh người bán — khớp VendorDashboardDtos.VendorDashboardResponse
// Mọi map byStatus luôn đủ khóa (trạng thái không có dữ liệu = 0)

import type { OrderStatus } from '../services/shoppingService';
import type { ProductStatus } from './vendorProduct';
import type { BatchStatus } from './vendorTraceability';

export type CertificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED';

export interface VendorDashboard {
  orders: {
    total: number;
    byStatus: Record<OrderStatus, number>;
    /** Đơn chờ nhà vườn xử lý: chờ xác nhận + đã xác nhận */
    needsAction: number;
  };
  products: {
    /** Sản phẩm chưa xóa */
    total: number;
    byStatus: Record<ProductStatus, number>;
  };
  certifications: {
    total: number;
    byStatus: Record<CertificationStatus, number>;
    /** Chứng nhận đã duyệt, hết hạn trong 30 ngày tới */
    expiringSoon: number;
    /** Liên kết sản phẩm - chứng nhận đang chờ admin xác minh */
    pendingProductLinks: number;
  };
  batches: {
    total: number;
    byStatus: Record<BatchStatus, number>;
    /** Lô đang canh tác: đã gieo trồng + đang phát triển */
    growing: number;
    /** Lô còn hàng hết hạn trong 7 ngày tới */
    expiringSoon: number;
  };
}
