package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.order.OrderDtos.OrderResponse;
import com.example.backend.dto.order.OrderDtos.UpdateStatusRequest;
import com.example.backend.service.OrderService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/orders")
@RequiredArgsConstructor
public class AdminOrderController {

    private final OrderService orderService;

    /**
     * Lấy toàn bộ đơn hàng của tất cả khách hàng (sắp xếp mới nhất trước)
     */
    @GetMapping
    public ResponseEntity<ApiResponse<List<OrderResponse>>> getAllOrders() {
        return ApiResponse.success(orderService.getAllOrdersForAdmin(), "Lấy danh sách tất cả đơn hàng thành công");
    }

    /**
     * Cập nhật trạng thái cả đơn: áp cho mọi đơn con (theo nhà vườn) đang chuyển được sang trạng thái mới
     */
    @PutMapping("/{id}/status")
    public ResponseEntity<ApiResponse<OrderResponse>> updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateStatusRequest request) {
        return ApiResponse.success(orderService.updateOrderStatusForAdmin(id, request.getStatus(), request.getReason()),
                "Cập nhật trạng thái đơn hàng thành công");
    }

    /**
     * Cập nhật trạng thái riêng một đơn con của một nhà vườn
     */
    @PutMapping("/{id}/vendor-orders/{vendorOrderId}/status")
    public ResponseEntity<ApiResponse<OrderResponse>> updateVendorOrderStatus(
            @PathVariable Long id,
            @PathVariable Long vendorOrderId,
            @Valid @RequestBody UpdateStatusRequest request) {
        return ApiResponse.success(
                orderService.updateVendorOrderStatusForAdmin(id, vendorOrderId, request.getStatus(), request.getReason()),
                "Cập nhật trạng thái đơn hàng thành công");
    }
}
