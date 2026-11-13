package com.example.backend.dto.admin;

import com.example.backend.enums.ReviewStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.time.LocalDateTime;

/**
 * Tab "Người dùng & Đánh giá" của admin: kiểm duyệt đánh giá sản phẩm.
 * Đánh giá HIDDEN không hiển thị ở trang sản phẩm và không tính vào điểm trung bình / số lượt.
 */
public final class AdminReviewDtos {

    private AdminReviewDtos() {
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class AdminReviewResponse {
        private Long id;
        private Long customerId;
        // Tên đầy đủ (admin cần biết ai viết, khác với trang công khai đã che bớt)
        private String customerName;
        private String customerAvatar;
        private Long productId;
        private String productName;
        private Long vendorId;
        private String vendorName;
        // Đơn DELIVERED làm căn cứ cho phép đánh giá
        private Long orderId;
        private int rating;
        private String comment;
        private LocalDateTime createdAt;
        private ReviewStatus status;
        private String hiddenReason;
        private LocalDateTime hiddenAt;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class UpdateVisibilityRequest {
        @NotNull(message = "Trạng thái hiển thị không được để trống")
        private ReviewStatus status;

        // Lý do ẩn (không bắt buộc), bỏ qua khi hiện lại
        @Size(max = 500, message = "Lý do ẩn tối đa 500 ký tự")
        private String reason;
    }
}
