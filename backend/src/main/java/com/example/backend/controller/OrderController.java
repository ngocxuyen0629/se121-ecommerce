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

import com.example.backend.dto.payment.PaymentDtos.PaymentInfo;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class OrderController {

    private final OrderService orderService;

    // Tính tạm tính / giảm giá / phí ship / tổng tiền cho trang Checkout
    @PostMapping("/checkout/preview")
    public ResponseEntity<ApiResponse<PreviewResponse>> preview(@AuthenticationPrincipal CustomUserDetails user,
            @Valid @RequestBody(required = false) PreviewRequest request) {
        if (request == null) {
            return ApiResponse.success(orderService.preview(user.getId(), null, null, null), "Tính tiền thành công");
        }
        return ApiResponse.success(orderService.preview(user.getId(), request.getVoucherCode(),
                request.getCartItemIds(), request.getItems()), "Tính tiền thành công");
    }

    // Header Idempotency-Key (không bắt buộc): gửi lại cùng khóa trả về đúng đơn đã tạo, không tạo thêm đơn
    @PostMapping("/orders")
    public ResponseEntity<ApiResponse<OrderResponse>> create(@AuthenticationPrincipal CustomUserDetails user,
            @RequestHeader(value = "Idempotency-Key", required = false) String rawKey,
            @Valid @RequestBody CreateRequest request) {
        String key = OrderService.validateIdempotencyKey(rawKey);
        Optional<OrderResponse> replay = orderService.findReplay(user.getId(), key, request);
        if (replay.isPresent()) {
            return replayed(replay.get());
        }
        try {
            return ApiResponse.created(orderService.create(user.getId(), request, key));
        } catch (DataIntegrityViolationException e) {
            // Hai request cùng khóa chạy đồng thời: request thua vi phạm ràng buộc unique, trả về đơn của request thắng
            if (key != null) {
                Optional<OrderResponse> winner = orderService.findReplay(user.getId(), key, request);
                if (winner.isPresent()) {
                    return replayed(winner.get());
                }
            }
            throw e;
        }
    }

    private static ResponseEntity<ApiResponse<OrderResponse>> replayed(OrderResponse order) {
        ResponseEntity<ApiResponse<OrderResponse>> ok = ApiResponse.success(order, "Đơn hàng đã được tạo trước đó");
        return ResponseEntity.status(HttpStatus.OK).header("Idempotent-Replayed", "true").body(ok.getBody());
    }

    // Thông tin thanh toán của đơn (chuyển khoản: tài khoản nhận, nội dung chuyển khoản, mã QR); dùng để polling trạng thái
    @GetMapping("/orders/{id}/payment")
    public ResponseEntity<ApiResponse<PaymentInfo>> payment(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long id) {
        return ApiResponse.success(orderService.getMyPayment(user.getId(), id), "Lấy thông tin thanh toán thành công");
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

    // Khách tự hủy đơn của mình khi chưa nhà vườn nào chuẩn bị hàng (mọi phần còn hiệu lực đang PENDING/CONFIRMED)
    @PostMapping("/orders/{id}/cancel")
    public ResponseEntity<ApiResponse<OrderResponse>> cancel(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long id, @Valid @RequestBody CancelRequest request) {
        return ApiResponse.success(orderService.cancelByCustomer(user.getId(), id, request.getReason()),
                "Hủy đơn hàng thành công");
    }
}
