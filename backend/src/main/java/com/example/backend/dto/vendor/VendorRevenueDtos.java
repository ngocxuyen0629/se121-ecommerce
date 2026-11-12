package com.example.backend.dto.vendor;

import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Báo cáo doanh thu của nhà vườn.
 * Doanh thu = tiền hàng (subtotal) − phần voucher sàn chia cho đơn con (discountAmount), không gồm phí vận chuyển,
 * chỉ tính đơn con DELIVERED và theo ngày giao (deliveredAt).
 */
public final class VendorRevenueDtos {

    private VendorRevenueDtos() {
    }

    public enum GroupBy {
        DAY, MONTH
    }

    // Các chỉ số của một khoảng thời gian
    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class RevenueMetrics {
        // Doanh thu thuần = grossSales - discount
        private BigDecimal revenue;
        // Tổng tiền hàng trước voucher
        private BigDecimal grossSales;
        // Tổng voucher sàn được chia cho các đơn con
        private BigDecimal discount;
        private long deliveredOrders;
        // revenue / deliveredOrders (0 nếu chưa có đơn)
        private BigDecimal averageOrderValue;
        // Tổng số lượng nông sản đã giao (đơn vị khác nhau được cộng thẳng: kg, bó, hộp...)
        private BigDecimal itemsSold;
        // Đơn con được tạo trong khoảng (theo createdAt) và số đơn trong đó đã bị hủy
        private long totalOrders;
        private long cancelledOrders;
        // Phần trăm (0-100), null nếu không có đơn nào được tạo trong khoảng
        private Double cancellationRate;
    }

    // % thay đổi so với kỳ trước; null khi kỳ trước bằng 0 (không so sánh được)
    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class RevenueChange {
        private Double revenue;
        private Double deliveredOrders;
        private Double averageOrderValue;
        private Double itemsSold;
        // Riêng tỉ lệ hủy: chênh lệch điểm phần trăm (hiện tại − kỳ trước), null nếu một trong hai kỳ không có đơn
        private Double cancellationRate;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class RevenueSummary {
        private LocalDate from;
        private LocalDate to;
        // Kỳ trước có cùng số ngày, kết thúc ngay trước from
        private LocalDate previousFrom;
        private LocalDate previousTo;
        private RevenueMetrics current;
        private RevenueMetrics previous;
        private RevenueChange change;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class RevenuePoint {
        // yyyy-MM-dd (DAY) hoặc yyyy-MM (MONTH)
        private String period;
        private BigDecimal revenue;
        private long orders;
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
        private BigDecimal quantitySold;
        // Tiền hàng của sản phẩm (tổng lineTotal, trước voucher sàn)
        private BigDecimal revenue;
    }
}
