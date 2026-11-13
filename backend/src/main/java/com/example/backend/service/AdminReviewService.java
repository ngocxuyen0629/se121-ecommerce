package com.example.backend.service;

import com.example.backend.config.EvictPublicCaches;
import com.example.backend.dto.admin.AdminReviewDtos.AdminReviewResponse;
import com.example.backend.dto.admin.AdminReviewDtos.UpdateVisibilityRequest;
import com.example.backend.entity.Customer;
import com.example.backend.entity.Product;
import com.example.backend.entity.Review;
import com.example.backend.entity.Vendor;
import com.example.backend.enums.ReviewStatus;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.ReviewRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

// Kiểm duyệt đánh giá sản phẩm cho admin (ẩn / hiện)
@Service
@RequiredArgsConstructor
public class AdminReviewService {

    private final ReviewRepository reviewRepository;

    // Mới nhất trước; status / rating không truyền = không lọc
    @Transactional(readOnly = true)
    public List<AdminReviewResponse> list(ReviewStatus status, Integer rating) {
        return reviewRepository.findAllForAdmin().stream()
                .filter(r -> status == null || statusOf(r) == status)
                .filter(r -> rating == null || r.getRating() == rating)
                .map(this::toResponse)
                .toList();
    }

    // Ẩn / hiện đánh giá. Xóa cache đọc công khai để trang sản phẩm và điểm trung bình cập nhật ngay.
    @Transactional
    @EvictPublicCaches
    public AdminReviewResponse updateVisibility(Long id, UpdateVisibilityRequest req) {
        Review review = reviewRepository.findByIdForAdmin(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đánh giá với id: " + id));
        if (req.getStatus() == ReviewStatus.HIDDEN) {
            String reason = req.getReason() == null ? null : req.getReason().trim();
            review.setStatus(ReviewStatus.HIDDEN);
            review.setHiddenReason(reason == null || reason.isEmpty() ? null : reason);
            // Ẩn lại đánh giá đang ẩn: giữ thời điểm ẩn ban đầu
            if (review.getHiddenAt() == null) review.setHiddenAt(LocalDateTime.now());
        } else {
            review.setStatus(ReviewStatus.VISIBLE);
            review.setHiddenReason(null);
            review.setHiddenAt(null);
        }
        return toResponse(reviewRepository.save(review));
    }

    private static ReviewStatus statusOf(Review r) {
        return r.getStatus() == null ? ReviewStatus.VISIBLE : r.getStatus();
    }

    private AdminReviewResponse toResponse(Review r) {
        Customer c = r.getCustomer();
        Product p = r.getProduct();
        Vendor v = p.getVendor();
        String name = c.getName() != null && !c.getName().isBlank() ? c.getName() : "Khách hàng";
        return AdminReviewResponse.builder()
                .id(r.getId())
                .customerId(c.getId())
                .customerName(name)
                .customerAvatar(c.getAvatarUrl())
                .productId(p.getId())
                .productName(p.getName())
                .vendorId(v == null ? null : v.getId())
                .vendorName(v == null ? null : v.getName())
                .orderId(r.getOrder() == null ? null : r.getOrder().getId())
                .rating(r.getRating())
                .comment(r.getComment())
                .createdAt(r.getCreatedAt())
                .status(statusOf(r))
                .hiddenReason(r.getHiddenReason())
                .hiddenAt(r.getHiddenAt())
                .build();
    }
}
