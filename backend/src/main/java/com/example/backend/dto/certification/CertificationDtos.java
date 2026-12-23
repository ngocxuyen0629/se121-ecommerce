package com.example.backend.dto.certification;

import com.example.backend.dto.traceability.TraceabilityDtos.CertInfo;
import com.example.backend.enums.Certification;
import com.example.backend.enums.ProductCertificationStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public class CertificationDtos {

    public static final int MAX_SCOPE_ITEMS = 30;
    public static final int MAX_SCOPE_ITEM_LENGTH = 100;

    // ===== Vendor nộp / sửa chứng nhận (luôn về trạng thái PENDING) =====

    @Getter
    @Setter
    @NoArgsConstructor
    public static class VendorCertificationRequest {
        @NotNull(message = "Loại chứng nhận không được để trống")
        private Certification certificationType;

        @NotBlank(message = "Mã chứng nhận không được để trống")
        @Size(max = 100, message = "Mã chứng nhận tối đa 100 ký tự")
        private String certificateCode;

        @Size(max = 255, message = "Đơn vị cấp tối đa 255 ký tự")
        private String issuer;

        private LocalDate issueDate;

        private LocalDate expiryDate;

        @NotBlank(message = "Vui lòng tải lên bản scan / ảnh giấy chứng nhận")
        private String documentUrl;

        @NotEmpty(message = "Vui lòng ghi ít nhất 1 sản phẩm có trong giấy chứng nhận")
        @Size(max = MAX_SCOPE_ITEMS, message = "Tối đa " + MAX_SCOPE_ITEMS + " sản phẩm")
        private List<@NotBlank(message = "Tên sản phẩm không được để trống")
                @Size(max = MAX_SCOPE_ITEM_LENGTH, message = "Mỗi sản phẩm tối đa " + MAX_SCOPE_ITEM_LENGTH + " ký tự")
                String> scopeItems;
    }

    // ===== Admin duyệt / từ chối (dùng cho cả giấy chứng nhận và liên kết sản phẩm) =====

    @Getter
    @Setter
    @NoArgsConstructor
    public static class ReviewRequest {
        @NotNull(message = "Thiếu quyết định duyệt")
        private Boolean approved;

        // Bắt buộc khi từ chối (kiểm tra ở service)
        @Size(max = 500, message = "Lý do tối đa 500 ký tự")
        private String reason;
    }

    // ===== Liên kết chứng nhận ↔ sản phẩm =====

    /** Vendor gửi khi tạo / sửa sản phẩm */
    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CertLinkRequest {
        @NotNull(message = "Thiếu chứng nhận")
        private Long vendorCertificationId;

        @NotBlank(message = "Chọn sản phẩm tương ứng trong giấy chứng nhận")
        @Size(max = MAX_SCOPE_ITEM_LENGTH)
        private String scopeItem;
    }

    /** Trả cho vendor trong ProductResponse.certificationLinks */
    @Getter
    @Builder
    public static class CertLinkInfo {
        private Long id;
        private Long vendorCertificationId;
        private Certification certificationType;
        private String certificateCode;
        private String scopeItem;
        private ProductCertificationStatus status;
        private String rejectionReason;
    }

    /** Hàng đợi xác minh của admin: đủ thông tin để đối chiếu sản phẩm với giấy chứng nhận */
    @Getter
    @Builder
    public static class CertLinkReviewInfo {
        private Long id;
        private Long productId;
        private String productName;
        private String productImageUrl;
        private String categoryName;
        private Long vendorId;
        private String vendorName;
        private CertInfo certification;
        private String scopeItem;
        private ProductCertificationStatus status;
        private String rejectionReason;
        private LocalDateTime createdAt;
        private LocalDateTime reviewedAt;
    }
}
