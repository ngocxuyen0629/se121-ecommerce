package com.example.backend.dto.traceability;

import com.example.backend.enums.BatchStatus;
import com.example.backend.enums.Certification;
import com.example.backend.enums.CertificationStatus;
import com.example.backend.enums.FarmingActivityType;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public class TraceabilityDtos {

    // ===== Public response =====

    @Getter
    @Builder
    public static class TraceResponse {
        private String qrCode;
        private String scanUrl;
        private ProductInfo product;
        private BatchInfo batch;
        private FarmInfo farm;
        private List<LogInfo> farmingLogs;
        private List<CertInfo> certifications;
    }

    @Getter
    @Builder
    public static class ProductInfo {
        private Long id;
        private String name;
        private String imageUrl;
        private String region;
        private String season;
        private String cultivationProcess;
        private String freshnessNote;
    }

    @Getter
    @Builder
    public static class BatchInfo {
        private Long id;
        private String batchCode;
        private LocalDate productionDate;
        private LocalDate harvestDate;
        private LocalDate expiryDate;
        private BigDecimal quantity;
        private BigDecimal remainingQuantity;
        private BatchStatus status;
    }

    @Getter
    @Builder
    public static class FarmInfo {
        private Long id;
        private String name;
        private String businessType;
        private String province;
        private String district;
        private String ward;
        private String address;
        private BigDecimal latitude;
        private BigDecimal longitude;
        private String description;
        private String avatarUrl;
    }

    @Getter
    @Builder
    public static class LogInfo {
        private Long id;
        private LocalDate activityDate;
        private FarmingActivityType activityType;
        private String activityLabel;
        private String description;
    }

    @Getter
    @Builder
    public static class CertInfo {
        private Long id;
        private Certification type;
        private String certificateCode;
        private String issuer;
        private LocalDate issueDate;
        private LocalDate expiryDate;
        private CertificationStatus status;
        private String documentUrl;
        private String rejectionReason;
        // Các sản phẩm ghi trên giấy chứng nhận
        private List<String> scopeItems;
        private Long vendorId;
        private String vendorName;
        private LocalDateTime createdAt;
    }

    // Danh sách lô của 1 sản phẩm (trang chi tiết sản phẩm)
    @Getter
    @Builder
    public static class BatchSummary {
        private Long id;
        private String batchCode;
        private String qrCode;
        private Long productId;
        private String productName;
        private Long vendorId;
        // Tên nhà vườn / gian hàng (Vendor.name)
        private String vendorName;
        private LocalDate productionDate;
        private LocalDate harvestDate;
        private LocalDate expiryDate;
        private BigDecimal quantity;
        private BigDecimal remainingQuantity;
        private BatchStatus status;
        // Chỉ có ở danh sách lô của admin (null ở API công khai)
        private Long farmingLogCount;
    }

    // ===== Admin requests =====

    @Getter
    @Setter
    @NoArgsConstructor
    public static class BatchRequest {
        @NotNull(message = "Sản phẩm không được để trống")
        private Long productId;
        @NotBlank(message = "Mã lô không được để trống")
        private String batchCode;
        private LocalDate productionDate;
        private LocalDate harvestDate;
        private LocalDate expiryDate;
        private BigDecimal quantity;
        private BigDecimal remainingQuantity;
        private BatchStatus status;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    public static class FarmingLogRequest {
        @NotNull(message = "Ngày thực hiện không được để trống")
        private LocalDate activityDate;
        @NotNull(message = "Loại hoạt động không được để trống")
        private FarmingActivityType activityType;
        private String description;
    }

    // ===== Nhà vườn: lô hàng =====

    @Getter
    @Setter
    @NoArgsConstructor
    public static class VendorBatchRequest {
        @NotNull(message = "Sản phẩm không được để trống")
        private Long productId;
        // Để trống thì hệ thống tự sinh mã lô
        @Size(max = 50, message = "Mã lô tối đa 50 ký tự")
        private String batchCode;
        private LocalDate productionDate;
        private LocalDate harvestDate;
        private LocalDate expiryDate;
        @DecimalMin(value = "0", message = "Sản lượng không được âm")
        private BigDecimal quantity;
        @DecimalMin(value = "0", message = "Số lượng còn lại không được âm")
        private BigDecimal remainingQuantity;
        private BatchStatus status;
    }

    @Getter
    @Builder
    public static class VendorBatchResponse {
        private Long id;
        private String batchCode;
        private String qrCode;
        private String scanUrl;
        private Long productId;
        private String productName;
        private String productImageUrl;
        private String unit;
        private LocalDate productionDate;
        private LocalDate harvestDate;
        private LocalDate expiryDate;
        private BigDecimal quantity;
        private BigDecimal remainingQuantity;
        private BatchStatus status;
        private long farmingLogCount;
        private LocalDateTime createdAt;
        private LocalDateTime updatedAt;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    public static class CertificationRequest {
        @NotNull(message = "Loại chứng nhận không được để trống")
        private Certification certificationType;
        @NotBlank(message = "Mã chứng nhận không được để trống")
        private String certificateCode;
        private String issuer;
        private LocalDate issueDate;
        private LocalDate expiryDate;
        private String documentUrl;
        private CertificationStatus status;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    public static class LinkCertificationsRequest {
        @NotNull
        private List<Long> vendorCertificationIds;
    }
}
