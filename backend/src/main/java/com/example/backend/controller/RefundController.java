package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.payment.RefundDtos.CompleteRequest;
import com.example.backend.dto.payment.RefundDtos.ManualRefundRequest;
import com.example.backend.dto.payment.RefundDtos.RefundResponse;
import com.example.backend.enums.RefundStatus;
import com.example.backend.security.CustomUserDetails;
import com.example.backend.service.OrderService;
import com.example.backend.service.RefundService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

// Quản lý hoàn tiền (chỉ ADMIN: đã được chặn bởi /api/v1/admin/** trong SecurityConfig)
@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
public class RefundController {

    private final RefundService refundService;

    @GetMapping("/refunds")
    public ResponseEntity<ApiResponse<List<RefundResponse>>> list(@RequestParam(required = false) RefundStatus status) {
        return ApiResponse.success(refundService.list(status), "Lấy danh sách hoàn tiền thành công");
    }

    @GetMapping("/refunds/{id}")
    public ResponseEntity<ApiResponse<RefundResponse>> get(@PathVariable Long id) {
        return ApiResponse.success(refundService.get(id), "Lấy yêu cầu hoàn tiền thành công");
    }

    // Đánh dấu đã chuyển tiền trả khách (kèm mã giao dịch ngân hàng của lần chuyển trả)
    @PutMapping("/refunds/{id}/complete")
    public ResponseEntity<ApiResponse<RefundResponse>> complete(@PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails admin, @Valid @RequestBody CompleteRequest request) {
        return ApiResponse.success(
                refundService.complete(id, request.getRefundTransactionCode(), request.getNote(), admin.getUsername()),
                "Đã ghi nhận hoàn tiền");
    }

    // Admin chủ động tạo yêu cầu hoàn tiền cho đơn đã thanh toán (vd khách trả hàng). Header Idempotency-Key giúp gửi lại không tạo trùng.
    @PostMapping("/orders/{orderId}/refund")
    public ResponseEntity<ApiResponse<RefundResponse>> createManual(@PathVariable Long orderId,
            @RequestHeader(value = "Idempotency-Key", required = false) String rawKey,
            @Valid @RequestBody ManualRefundRequest request) {
        String key = OrderService.validateIdempotencyKey(rawKey);
        return ApiResponse.created(refundService.createManual(orderId, request.getAmount(), request.getNote(), key));
    }
}
