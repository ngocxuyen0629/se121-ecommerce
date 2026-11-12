package com.example.backend.dto.vendor;

import com.example.backend.enums.BatchStatus;
import com.example.backend.enums.CertificationStatus;
import com.example.backend.enums.OrderStatus;
import com.example.backend.enums.ProductStatus;
import lombok.*;

import java.util.Map;

// Số liệu cho trang "Tổng quan" của kênh người bán: mọi map đều đủ khóa enum (trạng thái không có dữ liệu = 0)
public class VendorDashboardDtos {

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class VendorDashboardResponse {
        private OrderSummary orders;
        private ProductSummary products;
        private CertificationSummary certifications;
        private BatchSummary batches;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class OrderSummary {
        private long total;
        private Map<OrderStatus, Long> byStatus;
        // Đơn chờ nhà vườn xử lý: PENDING + CONFIRMED
        private long needsAction;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class ProductSummary {
        // Chỉ tính sản phẩm chưa xóa mềm
        private long total;
        private Map<ProductStatus, Long> byStatus;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CertificationSummary {
        private long total;
        private Map<CertificationStatus, Long> byStatus;
        // Chứng nhận đã duyệt, hết hạn trong 30 ngày tới
        private long expiringSoon;
        // Liên kết sản phẩm - chứng nhận đang chờ admin xác minh
        private long pendingProductLinks;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class BatchSummary {
        private long total;
        private Map<BatchStatus, Long> byStatus;
        // Lô đang canh tác: PLANTED + GROWING
        private long growing;
        // Lô còn hàng (HARVESTED / IN_STOCK) hết hạn trong 7 ngày tới
        private long expiringSoon;
    }
}
