package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.review.ReviewDtos.*;
import com.example.backend.security.CustomUserDetails;
import com.example.backend.service.ReviewService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class ReviewController {

    private final ReviewService reviewService;

    // Public: GET /products/** đã được permitAll
    @GetMapping("/products/{productId}/reviews")
    public ResponseEntity<ApiResponse<ReviewPage>> list(@PathVariable Long productId,
            @RequestParam(required = false) Integer rating,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "5") int size) {
        return ApiResponse.success(reviewService.list(productId, rating, page, size), "Lấy đánh giá thành công");
    }

    // Cần đăng nhập (nằm ngoài /products/** nên không public)
    @GetMapping("/reviews/eligibility")
    public ResponseEntity<ApiResponse<Eligibility>> eligibility(@AuthenticationPrincipal CustomUserDetails user,
            @RequestParam Long productId) {
        return ApiResponse.success(reviewService.eligibility(user.getId(), productId), "Kiểm tra quyền đánh giá thành công");
    }

    @PostMapping("/reviews/products/{productId}")
    public ResponseEntity<ApiResponse<ReviewResponse>> create(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long productId, @Valid @RequestBody CreateRequest request) {
        return ApiResponse.created(reviewService.create(user.getId(), productId, request));
    }
}
