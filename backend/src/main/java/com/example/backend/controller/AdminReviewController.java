package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.admin.AdminReviewDtos.AdminReviewResponse;
import com.example.backend.dto.admin.AdminReviewDtos.UpdateVisibilityRequest;
import com.example.backend.enums.ReviewStatus;
import com.example.backend.service.AdminReviewService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

// /api/v1/admin/** chỉ dành cho ADMIN (SecurityConfig)
@RestController
@RequestMapping("/api/v1/admin/reviews")
@RequiredArgsConstructor
public class AdminReviewController {

    private final AdminReviewService adminReviewService;

    // 1. Danh sách đánh giá, mới nhất trước; lọc theo trạng thái / số sao (không truyền = tất cả)
    @GetMapping
    public ResponseEntity<ApiResponse<List<AdminReviewResponse>>> list(
            @RequestParam(required = false) ReviewStatus status,
            @RequestParam(required = false) Integer rating) {
        return ApiResponse.success(adminReviewService.list(status, rating), "Lấy danh sách đánh giá thành công");
    }

    // 2. Ẩn / hiện đánh giá: body { "status": "HIDDEN" | "VISIBLE", "reason": "..." }
    @PatchMapping("/{id}/visibility")
    public ResponseEntity<ApiResponse<AdminReviewResponse>> updateVisibility(@PathVariable Long id,
            @Valid @RequestBody UpdateVisibilityRequest request) {
        AdminReviewResponse updated = adminReviewService.updateVisibility(id, request);
        return ApiResponse.success(updated,
                updated.getStatus() == ReviewStatus.HIDDEN ? "Đã ẩn đánh giá" : "Đã hiện lại đánh giá");
    }
}
