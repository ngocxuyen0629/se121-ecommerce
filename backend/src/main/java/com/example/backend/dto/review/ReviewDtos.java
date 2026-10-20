package com.example.backend.dto.review;

import com.example.backend.dto.PageResponse;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.time.LocalDateTime;
import java.util.Map;

public class ReviewDtos {

    @Getter
    @Setter
    @NoArgsConstructor
    public static class CreateRequest {
        @Min(value = 1, message = "Điểm đánh giá tối thiểu là 1 sao")
        @Max(value = 5, message = "Điểm đánh giá tối đa là 5 sao")
        private int rating;

        @Size(max = 1000, message = "Nhận xét tối đa 1000 ký tự")
        private String comment;
    }

    @Getter
    @Builder
    public static class ReviewResponse {
        private Long id;
        private Long productId;
        private String userName;
        private String userAvatar;
        private int rating;
        private String comment;
        private LocalDateTime createdAt;
        // Mọi đánh giá đều từ đơn DELIVERED nên luôn là mua hàng đã xác thực
        private boolean verifiedPurchase;
    }

    @Getter
    @Builder
    public static class Summary {
        private double average;
        private long total;
        // key = số sao (1..5), value = số lượt
        private Map<Integer, Long> distribution;
    }

    @Getter
    @Builder
    public static class ReviewPage {
        private Summary summary;
        private PageResponse<ReviewResponse> reviews;
    }

    @Getter
    @Builder
    public static class Eligibility {
        private boolean canReview;
        // NOT_DELIVERED | ALREADY_REVIEWED | null khi được phép
        private String reason;
    }
}
