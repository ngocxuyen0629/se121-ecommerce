package com.example.backend.service;

import com.example.backend.config.CacheConfig;
import com.example.backend.config.EvictPublicCaches;
import org.springframework.cache.annotation.Cacheable;
import com.example.backend.dto.PageResponse;
import com.example.backend.dto.review.ReviewDtos.*;
import com.example.backend.entity.*;
import com.example.backend.enums.ProductStatus;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final ProductRepository productRepository;
    private final OrderRepository orderRepository;
    private final CustomerRepository customerRepository;

    @Transactional(readOnly = true)
    @Cacheable(cacheNames = CacheConfig.REVIEWS, key = "#productId + ':' + #rating + ':' + #page + ':' + #size", sync = true)
    public ReviewPage list(Long productId, Integer rating, int page, int size) {
        ensureProductVisible(productId);
        PageRequest pr = PageRequest.of(Math.max(page, 0), Math.max(1, Math.min(size, 50)));
        Page<Review> data = (rating != null && rating >= 1 && rating <= 5)
                ? reviewRepository.findByProductIdAndRatingOrderByCreatedAtDesc(productId, rating, pr)
                : reviewRepository.findByProductIdOrderByCreatedAtDesc(productId, pr);
        return ReviewPage.builder().summary(summary(productId)).reviews(PageResponse.of(data, this::toResponse)).build();
    }

    @Transactional(readOnly = true)
    public Summary summary(Long productId) {
        Map<Integer, Long> dist = new LinkedHashMap<>();
        for (int i = 5; i >= 1; i--) dist.put(i, 0L);
        long total = 0;
        long sum = 0;
        for (Object[] r : reviewRepository.countByRating(productId)) {
            int star = ((Number) r[0]).intValue();
            long cnt = ((Number) r[1]).longValue();
            dist.put(star, cnt);
            total += cnt;
            sum += (long) star * cnt;
        }
        double avg = total == 0 ? 0 : Math.round(sum * 10.0 / total) / 10.0;
        return Summary.builder().average(avg).total(total).distribution(dist).build();
    }

    @Transactional(readOnly = true)
    public Eligibility eligibility(Long customerId, Long productId) {
        if (reviewRepository.existsByCustomerIdAndProductId(customerId, productId)) {
            return Eligibility.builder().canReview(false).reason("ALREADY_REVIEWED").build();
        }
        if (orderRepository.findDeliveredByCustomerAndProduct(customerId, productId).isEmpty()) {
            return Eligibility.builder().canReview(false).reason("NOT_DELIVERED").build();
        }
        return Eligibility.builder().canReview(true).build();
    }

    // Quy tắc: chỉ khách đã nhận hàng (đơn DELIVERED) mới được đánh giá, mỗi sản phẩm một lần
    @Transactional
    @EvictPublicCaches
    public ReviewResponse create(Long customerId, Long productId, CreateRequest req) {
        Product product = ensureProductVisible(productId);
        if (reviewRepository.existsByCustomerIdAndProductId(customerId, productId)) {
            throw new IllegalStateException("Bạn đã đánh giá sản phẩm này rồi");
        }
        List<Order> delivered = orderRepository.findDeliveredByCustomerAndProduct(customerId, productId);
        if (delivered.isEmpty()) {
            throw new IllegalStateException("Bạn chỉ có thể đánh giá sản phẩm sau khi đơn hàng đã được giao thành công");
        }
        Customer customer = customerRepository.findById(customerId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy khách hàng"));
        String comment = req.getComment() == null ? null : req.getComment().trim();
        Review saved = reviewRepository.save(Review.builder().product(product).customer(customer)
                .order(delivered.get(0)).rating(req.getRating())
                .comment(comment == null || comment.isEmpty() ? null : comment).build());
        return toResponse(saved);
    }

    private Product ensureProductVisible(Long productId) {
        Product p = productRepository.findByIdAndDeletedFalse(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm với id: " + productId));
        if (p.getStatus() == ProductStatus.HIDDEN) {
            throw new ResourceNotFoundException("Không tìm thấy sản phẩm với id: " + productId);
        }
        return p;
    }

    private ReviewResponse toResponse(Review r) {
        Customer c = r.getCustomer();
        String name = c.getName() != null && !c.getName().isBlank() ? c.getName() : "Khách hàng";
        return ReviewResponse.builder().id(r.getId()).productId(r.getProduct().getId())
                .userName(maskName(name)).userAvatar(c.getAvatarUrl()).rating(r.getRating())
                .comment(r.getComment()).createdAt(r.getCreatedAt()).verifiedPurchase(true).build();
    }

    // Ẩn bớt tên thật: "Nguyễn Văn An" -> "Nguyễn V. An"
    private String maskName(String name) {
        String[] parts = name.trim().split("\\s+");
        if (parts.length < 3) return name;
        StringBuilder sb = new StringBuilder(parts[0]);
        for (int i = 1; i < parts.length - 1; i++) sb.append(' ').append(parts[i].charAt(0)).append('.');
        return sb.append(' ').append(parts[parts.length - 1]).toString();
    }
}
