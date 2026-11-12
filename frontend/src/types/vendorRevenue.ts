/** Báo cáo doanh thu của nhà vườn (khớp VendorRevenueDtos ở backend) */

export type RevenueGroupBy = 'DAY' | 'MONTH';

export interface RevenueMetrics {
  /** Doanh thu = tiền hàng − voucher sàn được chia, không gồm phí vận chuyển */
  revenue: number;
  grossSales: number;
  discount: number;
  deliveredOrders: number;
  averageOrderValue: number;
  itemsSold: number;
  /** Đơn tạo trong khoảng (theo ngày đặt) và số đơn trong đó đã hủy */
  totalOrders: number;
  cancelledOrders: number;
  /** % (0-100), null nếu không có đơn nào */
  cancellationRate: number | null;
}

/** % thay đổi so với kỳ trước; null khi kỳ trước bằng 0. Riêng cancellationRate là chênh lệch điểm % */
export interface RevenueChange {
  revenue: number | null;
  deliveredOrders: number | null;
  averageOrderValue: number | null;
  itemsSold: number | null;
  cancellationRate: number | null;
}

export interface RevenueSummary {
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
  current: RevenueMetrics;
  previous: RevenueMetrics;
  change: RevenueChange;
}

export interface RevenuePoint {
  /** yyyy-MM-dd (DAY) hoặc yyyy-MM (MONTH) */
  period: string;
  revenue: number;
  orders: number;
}

export interface RevenueTopProduct {
  productId: number;
  productName: string;
  imageUrl: string | null;
  quantitySold: number;
  /** Tiền hàng của sản phẩm (trước voucher sàn) */
  revenue: number;
}
