package com.example.backend.service;

import com.example.backend.dto.review.ReviewDtos.CreateRequest;
import com.example.backend.dto.review.ReviewDtos.Eligibility;
import com.example.backend.dto.review.ReviewDtos.ReviewResponse;
import com.example.backend.dto.review.ReviewDtos.Summary;
import com.example.backend.entity.Customer;
import com.example.backend.entity.Order;
import com.example.backend.entity.Product;
import com.example.backend.entity.Review;
import com.example.backend.enums.ProductStatus;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.CustomerRepository;
import com.example.backend.repository.OrderRepository;
import com.example.backend.repository.ProductRepository;
import com.example.backend.repository.ReviewRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ReviewServiceTest {

    private static final long CUSTOMER_ID = 2L;
    private static final long PRODUCT_ID = 5L;

    @Mock
    private ReviewRepository reviewRepository;
    @Mock
    private ProductRepository productRepository;
    @Mock
    private OrderRepository orderRepository;
    @Mock
    private CustomerRepository customerRepository;

    @InjectMocks
    private ReviewService service;

    private Product product;

    @BeforeEach
    void setUp() {
        product = Product.builder().id(PRODUCT_ID).name("Xoài cát Hòa Lộc").status(ProductStatus.AVAILABLE).build();
    }

    private CreateRequest request(int rating, String comment) {
        CreateRequest r = new CreateRequest();
        // Field private, không có setter công khai cho từng trường nên dùng reflection test util
        org.springframework.test.util.ReflectionTestUtils.setField(r, "rating", rating);
        org.springframework.test.util.ReflectionTestUtils.setField(r, "comment", comment);
        return r;
    }

    @Test
    void create_rejectsWhenCustomerHasNoDeliveredOrder() {
        when(productRepository.findByIdAndDeletedFalse(PRODUCT_ID)).thenReturn(Optional.of(product));
        when(reviewRepository.existsByCustomerIdAndProductId(CUSTOMER_ID, PRODUCT_ID)).thenReturn(false);
        when(orderRepository.findDeliveredByCustomerAndProduct(CUSTOMER_ID, PRODUCT_ID)).thenReturn(List.of());

        IllegalStateException ex = assertThrows(IllegalStateException.class,
                () -> service.create(CUSTOMER_ID, PRODUCT_ID, request(5, "ngon")));

        assertTrue(ex.getMessage().contains("giao thành công"));
        verify(reviewRepository, never()).save(any());
    }

    @Test
    void create_rejectsDuplicateReview() {
        when(productRepository.findByIdAndDeletedFalse(PRODUCT_ID)).thenReturn(Optional.of(product));
        when(reviewRepository.existsByCustomerIdAndProductId(CUSTOMER_ID, PRODUCT_ID)).thenReturn(true);

        assertThrows(IllegalStateException.class, () -> service.create(CUSTOMER_ID, PRODUCT_ID, request(4, null)));
        verify(reviewRepository, never()).save(any());
    }

    @Test
    void create_savesReviewLinkedToDeliveredOrderAndMasksName() {
        Order delivered = Order.builder().id(77L).build();
        Customer customer = Customer.builder().id(CUSTOMER_ID).name("Nguyễn Văn An").build();
        when(productRepository.findByIdAndDeletedFalse(PRODUCT_ID)).thenReturn(Optional.of(product));
        when(reviewRepository.existsByCustomerIdAndProductId(CUSTOMER_ID, PRODUCT_ID)).thenReturn(false);
        when(orderRepository.findDeliveredByCustomerAndProduct(CUSTOMER_ID, PRODUCT_ID)).thenReturn(List.of(delivered));
        when(customerRepository.findById(CUSTOMER_ID)).thenReturn(Optional.of(customer));
        when(reviewRepository.save(any(Review.class))).thenAnswer(inv -> inv.getArgument(0));

        ReviewResponse res = service.create(CUSTOMER_ID, PRODUCT_ID, request(5, "  Rất tươi  "));

        ArgumentCaptor<Review> captor = ArgumentCaptor.forClass(Review.class);
        verify(reviewRepository).save(captor.capture());
        assertEquals(77L, captor.getValue().getOrder().getId());
        assertEquals("Rất tươi", captor.getValue().getComment());
        assertEquals(5, res.getRating());
        assertTrue(res.isVerifiedPurchase());
        assertEquals("Nguyễn V. An", res.getUserName());
    }

    @Test
    void create_blankCommentIsStoredAsNull() {
        Order delivered = Order.builder().id(1L).build();
        Customer customer = Customer.builder().id(CUSTOMER_ID).name("An").build();
        when(productRepository.findByIdAndDeletedFalse(PRODUCT_ID)).thenReturn(Optional.of(product));
        when(orderRepository.findDeliveredByCustomerAndProduct(CUSTOMER_ID, PRODUCT_ID)).thenReturn(List.of(delivered));
        when(customerRepository.findById(CUSTOMER_ID)).thenReturn(Optional.of(customer));
        when(reviewRepository.save(any(Review.class))).thenAnswer(inv -> inv.getArgument(0));

        ReviewResponse res = service.create(CUSTOMER_ID, PRODUCT_ID, request(3, "   "));

        assertNull(res.getComment());
        assertEquals("An", res.getUserName());
    }

    @Test
    void create_hiddenProductIsNotFound() {
        product.setStatus(ProductStatus.HIDDEN);
        when(productRepository.findByIdAndDeletedFalse(PRODUCT_ID)).thenReturn(Optional.of(product));

        assertThrows(ResourceNotFoundException.class, () -> service.create(CUSTOMER_ID, PRODUCT_ID, request(5, "x")));
    }

    @Test
    void eligibility_reportsReasons() {
        when(reviewRepository.existsByCustomerIdAndProductId(CUSTOMER_ID, 1L)).thenReturn(true);
        assertEquals("ALREADY_REVIEWED", service.eligibility(CUSTOMER_ID, 1L).getReason());

        when(reviewRepository.existsByCustomerIdAndProductId(CUSTOMER_ID, 2L)).thenReturn(false);
        when(orderRepository.findDeliveredByCustomerAndProduct(CUSTOMER_ID, 2L)).thenReturn(List.of());
        assertEquals("NOT_DELIVERED", service.eligibility(CUSTOMER_ID, 2L).getReason());

        when(reviewRepository.existsByCustomerIdAndProductId(CUSTOMER_ID, 3L)).thenReturn(false);
        when(orderRepository.findDeliveredByCustomerAndProduct(CUSTOMER_ID, 3L))
                .thenReturn(List.of(Order.builder().id(9L).build()));
        Eligibility ok = service.eligibility(CUSTOMER_ID, 3L);
        assertTrue(ok.isCanReview());
        assertNull(ok.getReason());
    }

    @Test
    void summary_computesAverageAndDistribution() {
        when(reviewRepository.countByRating(PRODUCT_ID)).thenReturn(List.of(
                new Object[] { 5, 2L }, new Object[] { 4, 1L }));

        Summary s = service.summary(PRODUCT_ID);

        assertEquals(3, s.getTotal());
        assertEquals(4.7, s.getAverage(), 0.001);
        assertEquals(2L, s.getDistribution().get(5));
        assertEquals(0L, s.getDistribution().get(1));
    }

    @Test
    void summary_emptyProductHasZeroAverage() {
        when(reviewRepository.countByRating(PRODUCT_ID)).thenReturn(List.of());

        Summary s = service.summary(PRODUCT_ID);

        assertEquals(0, s.getTotal());
        assertEquals(0.0, s.getAverage());
    }

    @Test
    void list_usesVisibleOnlyQueries() {
        when(productRepository.findByIdAndDeletedFalse(PRODUCT_ID)).thenReturn(Optional.of(product));
        when(reviewRepository.findVisibleByProduct(org.mockito.ArgumentMatchers.eq(PRODUCT_ID), any()))
                .thenReturn(org.springframework.data.domain.Page.empty());
        when(reviewRepository.findVisibleByProductAndRating(org.mockito.ArgumentMatchers.eq(PRODUCT_ID),
                org.mockito.ArgumentMatchers.eq(4), any()))
                .thenReturn(org.springframework.data.domain.Page.empty());
        when(reviewRepository.countByRating(PRODUCT_ID)).thenReturn(List.of());

        assertEquals(0, service.list(PRODUCT_ID, null, 0, 5).getSummary().getTotal());
        service.list(PRODUCT_ID, 4, 0, 5);

        verify(reviewRepository).findVisibleByProduct(org.mockito.ArgumentMatchers.eq(PRODUCT_ID), any());
        verify(reviewRepository).findVisibleByProductAndRating(org.mockito.ArgumentMatchers.eq(PRODUCT_ID),
                org.mockito.ArgumentMatchers.eq(4), any());
    }
}
