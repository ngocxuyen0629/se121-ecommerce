package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.PageResponse;
import com.example.backend.dto.order.OrderDtos.UpdateStatusRequest;
import com.example.backend.dto.order.OrderDtos.VendorOrderCounts;
import com.example.backend.dto.order.OrderDtos.VendorOrderResponse;
import com.example.backend.enums.OrderStatus;
import com.example.backend.security.CustomUserDetails;
import com.example.backend.service.VendorOrderService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

// /api/v1/vendor/** yêu cầu role VENDOR (SecurityConfig); service kiểm tra thêm gian hàng đã được duyệt và quyền sở hữu đơn
@RestController
@RequestMapping("/api/v1/vendor/orders")
@RequiredArgsConstructor
public class VendorOrderController {

    private final VendorOrderService service;

    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<VendorOrderResponse>>> list(
            @AuthenticationPrincipal CustomUserDetails user,
            @RequestParam(required = false) OrderStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.success(service.list(user.getId(), status, page, size), "Lấy danh sách đơn hàng thành công");
    }

    @GetMapping("/counts")
    public ResponseEntity<ApiResponse<VendorOrderCounts>> counts(@AuthenticationPrincipal CustomUserDetails user) {
        return ApiResponse.success(service.counts(user.getId()), "Lấy số lượng đơn hàng thành công");
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<VendorOrderResponse>> get(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long id) {
        return ApiResponse.success(service.get(user.getId(), id), "Lấy chi tiết đơn hàng thành công");
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<ApiResponse<VendorOrderResponse>> updateStatus(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long id, @Valid @RequestBody UpdateStatusRequest request) {
        return ApiResponse.success(service.updateStatus(user.getId(), id, request.getStatus(), request.getReason()),
                "Cập nhật trạng thái đơn hàng thành công");
    }
}
