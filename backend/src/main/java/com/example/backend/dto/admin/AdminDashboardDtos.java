package com.example.backend.dto.admin;

import com.example.backend.dto.vendor.VendorRevenueDtos.GroupBy;
import com.example.backend.enums.OrderStatus;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * Trang "Tổng quan hệ thống" của admin.
 * Doanh thu toàn sàn dùng cùng định nghĩa với báo cáo của nhà vườn để hai nơi khớp số:
 * tiền hàng − voucher sàn của các đơn con DELIVERED, theo ngày giao, không gồm phí vận chuyển.
 */
public final class AdminDashboardDtos {

    private AdminDashboardDtos() {
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class AdminDashboardResponse {
        private LocalDate from;
        private LocalDate to;
        // Kỳ trước cùng số ngày, kết thúc ngay trước from (để so sánh %)
        private LocalDate previousFrom;
        private LocalDate previousTo;
        // DAY khi khoảng ≤ 62 ngày, ngược lại MONTH
        private GroupBy groupBy;

        private Kpis kpis;
        private Snapshot snapshot;
        private List<SeriesPoint> series;
        private List<CategoryShare> categories;
        private List<TopProduct> topProducts;
        private List<TopVendor> topVendors;
    }

    // Chỉ số trong khoảng thời gian đã chọn; các trường *Change là % so với kỳ trước (null = kỳ trước bằng 0)
    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class Kpis {
        private BigDecimal revenue;
        private Double revenueChange;
        private BigDecimal grossSales;
        private BigDecimal discount;
        // Đơn con đã giao trong khoảng (theo deliveredAt)
        private long deliveredOrders;
        private BigDecimal averageOrderValue;
        private Double averageOrderValueChange;
        // Đơn của khách (đơn cha) tạo trong khoảng
        private long newOrders;
        private Double newOrdersChange;
        private long cancelledOrders;
        // % đơn bị hủy trong số đơn tạo trong khoảng; null nếu không có đơn
        private Double cancellationRate;
        private long newCustomers;
        private Double newCustomersChange;
    }

    // Số liệu tại thời điểm hiện tại, không phụ thuộc khoảng thời gian
    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class Snapshot {
        private long totalCustomers;
        private long approvedVendors;
        private long pendingVendors;
        private long lockedVendors;
        private long pendingCertifications;
        private long pendingProductCertifications;
        // Sản phẩm đang bán (AVAILABLE, chưa xóa) và tổng sản phẩm chưa xóa
        private long activeProducts;
        private long totalProducts;
        // Đơn cha theo trạng thái (đủ mọi trạng thái, không có = 0)
        private Map<OrderStatus, Long> ordersByStatus;
        // Cần xử lý: chờ xác nhận + đã xác nhận + đang chuẩn bị
        private long ordersNeedingAction;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class SeriesPoint {
        // yyyy-MM-dd (DAY) hoặc yyyy-MM (MONTH)
        private String period;
        private BigDecimal revenue;
        private long deliveredOrders;
        private long newOrders;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CategoryShare {
        private Long categoryId;
        private String categoryName;
        // Tiền hàng trước voucher (voucher sàn áp cho cả đơn nên không chia được theo danh mục)
        private BigDecimal revenue;
        // Tỉ trọng 0-100, làm tròn 1 chữ số
        private double percent;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class TopProduct {
        private Long productId;
        private String productName;
        private String imageUrl;
        private String vendorName;
        private BigDecimal quantitySold;
        // Tiền hàng trước voucher
        private BigDecimal revenue;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class TopVendor {
        // null = sản phẩm do sàn tự bán
        private Long vendorId;
        private String vendorName;
        private long deliveredOrders;
        private BigDecimal revenue;
    }
}
