package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.PageResponse;
import com.example.backend.dto.product.ProductResponse;
import com.example.backend.dto.product.ProductStatusRequest;
import com.example.backend.dto.product.VendorProductRequest;
import com.example.backend.enums.ProductStatus;
import com.example.backend.security.CustomUserDetails;
import com.example.backend.service.VendorProductService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

// /api/v1/vendor/** yêu cầu role VENDOR (SecurityConfig); service kiểm tra thêm gian hàng đã được duyệt
@RestController
@RequestMapping("/api/v1/vendor/products")
@RequiredArgsConstructor
public class VendorProductController {

    private final VendorProductService service;

    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<ProductResponse>>> list(
            @AuthenticationPrincipal CustomUserDetails user,
            @RequestParam(required = false) ProductStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.success(service.list(user.getId(), status, page, size), "Lấy danh sách sản phẩm thành công");
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<ProductResponse>> get(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long id) {
        return ApiResponse.success(service.get(user.getId(), id), "Lấy chi tiết sản phẩm thành công");
    }

    @PostMapping
    public ResponseEntity<ApiResponse<ProductResponse>> create(@AuthenticationPrincipal CustomUserDetails user,
            @Valid @RequestBody VendorProductRequest request) {
        return ApiResponse.created(service.create(user.getId(), request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<ProductResponse>> update(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long id, @Valid @RequestBody VendorProductRequest request) {
        return ApiResponse.success(service.update(user.getId(), id, request), "Cập nhật sản phẩm thành công");
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<ApiResponse<ProductResponse>> updateStatus(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long id, @Valid @RequestBody ProductStatusRequest request) {
        return ApiResponse.success(service.updateStatus(user.getId(), id, request.getStatus()),
                "Cập nhật trạng thái sản phẩm thành công");
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long id) {
        service.delete(user.getId(), id);
        return ApiResponse.success(null, "Xóa sản phẩm thành công");
    }
}
