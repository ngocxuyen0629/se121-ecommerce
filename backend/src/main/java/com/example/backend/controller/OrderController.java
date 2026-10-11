package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.order.OrderDtos.*;
import com.example.backend.security.CustomUserDetails;
import com.example.backend.service.OrderService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class OrderController {

    private final OrderService orderService;

    // Tính tạm tính / giảm giá / phí ship / tổng tiền cho trang Checkout
    @PostMapping("/checkout/preview")
    public ResponseEntity<ApiResponse<PreviewResponse>> preview(@AuthenticationPrincipal CustomUserDetails user,
            @RequestBody(required = false) PreviewRequest request) {
        String code = request != null ? request.getVoucherCode() : null;
        return ApiResponse.success(orderService.preview(user.getId(), code), "Tính tiền thành công");
    }

    @PostMapping("/orders")
    public ResponseEntity<ApiResponse<OrderResponse>> create(@AuthenticationPrincipal CustomUserDetails user,
            @Valid @RequestBody CreateRequest request) {
        return ApiResponse.created(orderService.create(user.getId(), request));
    }

    @GetMapping("/orders")
    public ResponseEntity<ApiResponse<List<OrderResponse>>> myOrders(@AuthenticationPrincipal CustomUserDetails user) {
        return ApiResponse.success(orderService.getMyOrders(user.getId()), "Lấy danh sách đơn hàng thành công");
    }

    @GetMapping("/orders/{id}")
    public ResponseEntity<ApiResponse<OrderResponse>> detail(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long id) {
        return ApiResponse.success(orderService.getMyOrder(user.getId(), id), "Lấy chi tiết đơn hàng thành công");
    }
}
