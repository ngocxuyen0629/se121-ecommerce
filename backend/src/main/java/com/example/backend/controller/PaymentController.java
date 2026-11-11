package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.payment.PaymentDtos.ManualConfirmRequest;
import com.example.backend.dto.payment.PaymentDtos.PaymentInfo;
import com.example.backend.dto.payment.PaymentDtos.WebhookRequest;
import com.example.backend.dto.payment.PaymentDtos.WebhookResult;
import com.example.backend.service.PaymentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentService paymentService;

    // Webhook ngân hàng/cổng thanh toán báo có tiền vào. Công khai nhưng bắt buộc header X-Webhook-Secret đúng với PAYMENT_WEBHOOK_SECRET.
    @PostMapping("/payments/bank-transfer/webhook")
    public ResponseEntity<ApiResponse<WebhookResult>> bankTransferWebhook(
            @RequestHeader(value = "X-Webhook-Secret", required = false) String secret,
            @Valid @RequestBody WebhookRequest request) {
        return ApiResponse.success(paymentService.handleWebhook(secret, request), "OK");
    }

    // Admin xác nhận đã nhận tiền thủ công (idempotent)
    @PutMapping("/admin/orders/{orderId}/payment/confirm")
    public ResponseEntity<ApiResponse<PaymentInfo>> confirm(@PathVariable Long orderId,
            @RequestBody(required = false) @Valid ManualConfirmRequest request) {
        return ApiResponse.success(
                paymentService.confirmManually(orderId, request != null ? request.getTransactionCode() : null),
                "Đã xác nhận thanh toán");
    }
}
