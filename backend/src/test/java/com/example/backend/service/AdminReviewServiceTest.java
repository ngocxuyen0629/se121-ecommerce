package com.example.backend.service;

import com.example.backend.dto.admin.AdminReviewDtos.AdminReviewResponse;
import com.example.backend.dto.admin.AdminReviewDtos.UpdateVisibilityRequest;
import com.example.backend.entity.Customer;
import com.example.backend.entity.Order;
import com.example.backend.entity.Product;
import com.example.backend.entity.Review;
import com.example.backend.entity.Vendor;
import com.example.backend.enums.ReviewStatus;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.ReviewRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminReviewServiceTest {

    @Mock
    private ReviewRepository reviewRepository;

    @InjectMocks
    private AdminReviewService service;

    private Product product;
    private Customer customer;

    @BeforeEach
    void setUp() {
        Vendor vendor = Vendor.builder().id(3L).name("HTX Ka Đô").build();
        product = Product.builder().id(5L).name("Cà chua bi").vendor(vendor).build();
        customer = Customer.builder().id(11L).name("Nguyễn Thị Thuỳ Dung").avatarUrl("a.png").build();
    }

    private Review review(long id, int rating, ReviewStatus status) {
        return Review.builder().id(id).product(product).customer(customer).order(Order.builder().id(7L).build())
                .rating(rating).comment("ngon").status(status).createdAt(LocalDateTime.now()).build();
    }

    @Test
    void list_mapsRealFieldsAndTreatsNullStatusAsVisible() {
        when(reviewRepository.findAllForAdmin()).thenReturn(List.of(review(1L, 5, null)));

        List<AdminReviewResponse> res = service.list(null, null);

        assertEquals(1, res.size());
        AdminReviewResponse r = res.get(0);
        assertEquals(11L, r.getCustomerId());
        assertEquals("Nguyễn Thị Thuỳ Dung", r.getCustomerName()); // admin thấy tên đầy đủ
        assertEquals(5L, r.getProductId());
        assertEquals("Cà chua bi", r.getProductName());
        assertEquals(3L, r.getVendorId());
        assertEquals("HTX Ka Đô", r.getVendorName());
        assertEquals(7L, r.getOrderId());
        assertEquals(ReviewStatus.VISIBLE, r.getStatus());
    }

    @Test
    void list_filtersByStatusAndRating() {
        when(reviewRepository.findAllForAdmin()).thenReturn(List.of(
                review(1L, 5, ReviewStatus.VISIBLE),
                review(2L, 1, ReviewStatus.HIDDEN),
                review(3L, 1, null)));

        assertEquals(List.of(2L), service.list(ReviewStatus.HIDDEN, null).stream().map(AdminReviewResponse::getId).toList());
        assertEquals(List.of(1L, 3L), service.list(ReviewStatus.VISIBLE, null).stream().map(AdminReviewResponse::getId).toList());
        assertEquals(List.of(2L, 3L), service.list(null, 1).stream().map(AdminReviewResponse::getId).toList());
        assertEquals(List.of(3L), service.list(ReviewStatus.VISIBLE, 1).stream().map(AdminReviewResponse::getId).toList());
    }

    @Test
    void updateVisibility_hideSetsReasonAndTimestamp() {
        Review r = review(1L, 2, ReviewStatus.VISIBLE);
        when(reviewRepository.findByIdForAdmin(1L)).thenReturn(Optional.of(r));
        when(reviewRepository.save(any(Review.class))).thenAnswer(inv -> inv.getArgument(0));

        AdminReviewResponse res = service.updateVisibility(1L, new UpdateVisibilityRequest(ReviewStatus.HIDDEN, "  Ngôn từ không phù hợp  "));

        assertEquals(ReviewStatus.HIDDEN, res.getStatus());
        assertEquals("Ngôn từ không phù hợp", res.getHiddenReason());
        assertNotNull(res.getHiddenAt());
        assertEquals(ReviewStatus.HIDDEN, r.getStatus());
    }

    @Test
    void updateVisibility_showClearsHiddenInfo() {
        Review r = review(1L, 2, ReviewStatus.HIDDEN);
        r.setHiddenReason("spam");
        r.setHiddenAt(LocalDateTime.now());
        when(reviewRepository.findByIdForAdmin(1L)).thenReturn(Optional.of(r));
        when(reviewRepository.save(any(Review.class))).thenAnswer(inv -> inv.getArgument(0));

        AdminReviewResponse res = service.updateVisibility(1L, new UpdateVisibilityRequest(ReviewStatus.VISIBLE, "bỏ qua"));

        assertEquals(ReviewStatus.VISIBLE, res.getStatus());
        assertNull(res.getHiddenReason());
        assertNull(res.getHiddenAt());
    }

    @Test
    void updateVisibility_blankReasonStoredAsNull() {
        Review r = review(1L, 2, ReviewStatus.VISIBLE);
        when(reviewRepository.findByIdForAdmin(1L)).thenReturn(Optional.of(r));
        when(reviewRepository.save(any(Review.class))).thenAnswer(inv -> inv.getArgument(0));

        AdminReviewResponse res = service.updateVisibility(1L, new UpdateVisibilityRequest(ReviewStatus.HIDDEN, "   "));

        assertNull(res.getHiddenReason());
    }

    @Test
    void updateVisibility_notFound() {
        when(reviewRepository.findByIdForAdmin(99L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> service.updateVisibility(99L, new UpdateVisibilityRequest(ReviewStatus.HIDDEN, null)));
        verify(reviewRepository, never()).save(any());
    }
}
