package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.category.CategoryResponse;
import com.example.backend.dto.category.CategoryStatusRequest;
import com.example.backend.enums.CategoryStatus;
import com.example.backend.service.CategoryService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

// /api/v1/admin/** chỉ dành cho ADMIN (SecurityConfig)
@RestController
@RequestMapping("/api/v1/admin/categories")
@RequiredArgsConstructor
public class AdminCategoryController {

    private final CategoryService categoryService;

    // 1. Tất cả danh mục, kể cả đang tạm ngưng
    @GetMapping
    public ResponseEntity<ApiResponse<List<CategoryResponse>>> list() {
        return ApiResponse.success(categoryService.getAllForAdmin(), "Lấy danh sách danh mục thành công");
    }

    // 2. Bật / tắt danh mục: body { "status": "ACTIVE" | "INACTIVE" }
    @PatchMapping("/{id}/status")
    public ResponseEntity<ApiResponse<CategoryResponse>> updateStatus(@PathVariable Long id,
            @Valid @RequestBody CategoryStatusRequest request) {
        CategoryResponse updated = categoryService.updateStatus(id, request.getStatus());
        return ApiResponse.success(updated,
                updated.getStatus() == CategoryStatus.INACTIVE ? "Đã tạm ngưng danh mục" : "Đã kích hoạt danh mục");
    }
}
