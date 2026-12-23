package com.example.backend.dto.payment;

import com.example.backend.enums.PaymentMethod;
import com.example.backend.enums.PaymentStatus;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public final class PaymentDtos {

    private PaymentDtos() {
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class BankInfo {
        private String bankName;
        private String bin;
        private String accountNumber;
        private String accountName;
    }

    // Thông tin thanh toán của một đơn; với chuyển khoản có thêm tài khoản nhận, nội dung chuyển khoản và mã QR
    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class PaymentInfo {
        private PaymentMethod method;
        private PaymentStatus status;
        private BigDecimal amount;
        private LocalDateTime paidAt;
        private String transactionCode;
        private BankInfo bank;
        // Nội dung khách phải nhập khi chuyển khoản (định danh đơn hàng)
        private String transferContent;
        // Hạn chuyển khoản: quá hạn mà chưa nhận được tiền thì đơn tự hủy (chỉ có khi còn chờ chuyển khoản)
        private LocalDateTime expiresAt;
        // Chuỗi VietQR và ảnh PNG dạng data URI của chính chuỗi đó
        private String qrPayload;
        private String qrImage;
        // Các khoản hoàn tiền của đơn (chỉ có ở chi tiết đơn)
        private List<RefundDtos.RefundSummary> refunds;
    }

    // Dữ liệu ngân hàng/cổng thanh toán gọi về khi có tiền vào tài khoản
    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class WebhookRequest {
        // Mã giao dịch duy nhất của ngân hàng: khóa idempotency, gửi lại nhiều lần chỉ ghi nhận một lần
        @NotBlank(message = "Thiếu mã giao dịch")
        @Size(max = 100, message = "Mã giao dịch quá dài")
        private String transactionId;
        @NotNull(message = "Thiếu số tiền")
        @DecimalMin(value = "0.01", message = "Số tiền phải lớn hơn 0")
        private BigDecimal amount;
        @Size(max = 500, message = "Nội dung quá dài")
        private String content;
        // Tài khoản nhận (nếu cổng thanh toán gửi kèm) để loại giao dịch vào nhầm tài khoản khác
        @Size(max = 30)
        private String accountNumber;
        // Người chuyển (nếu cổng thanh toán gửi kèm): lưu vào yêu cầu hoàn tiền để admin biết chuyển trả vào đâu
        @Size(max = 255)
        private String senderName;
        @Size(max = 50)
        private String senderAccount;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class WebhookResult {
        // PAID | DUPLICATE | ALREADY_PAID | AMOUNT_MISMATCH | ORDER_CANCELLED | UNKNOWN_ORDER | IGNORED | WRONG_ACCOUNT
        private String result;
        private String message;
        private String orderCode;
        // Có khi khoản tiền này tạo ra yêu cầu hoàn tiền (chuyển trùng/thừa/thiếu, đơn đã hủy)
        private Long refundId;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ManualConfirmRequest {
        @Size(max = 100)
        private String transactionCode;
    }
}
