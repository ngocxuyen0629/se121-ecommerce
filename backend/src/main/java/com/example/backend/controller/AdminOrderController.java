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
     * Cập nhật trạng thái xử lý / vận chuyển của đơn hàng
     */
    @PutMapping("/{id}/status")
    public ResponseEntity<ApiResponse<OrderResponse>> updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateStatusRequest request) {
        return ApiResponse.success(orderService.updateOrderStatusForAdmin(id, request.getStatus()),
                "Cập nhật trạng thái đơn hàng thành công");
    }
}
