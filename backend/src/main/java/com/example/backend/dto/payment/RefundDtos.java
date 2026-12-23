package com.example.backend.dto.payment;

import com.example.backend.enums.RefundReason;
import com.example.backend.enums.RefundStatus;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public final class RefundDtos {

    private RefundDtos() {
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class RefundResponse {
        private Long id;
        private Long orderId;
        private String orderCode;
        private BigDecimal amount;
        private RefundReason reason;
        private RefundStatus status;
        private String sourceTransactionCode;
        private String refundTransactionCode;
        private String senderName;
        private String senderAccount;
        private String note;
        private String completedBy;
        private LocalDateTime createdAt;
        private LocalDateTime completedAt;
    }

    // Phần hiển thị cho khách trong thông tin thanh toán của đơn
    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class RefundSummary {
        private BigDecimal amount;
        private RefundReason reason;
        private RefundStatus status;
        private LocalDateTime createdAt;
        private LocalDateTime completedAt;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CompleteRequest {
        @NotBlank(message = "Vui lòng nhập mã giao dịch chuyển trả tiền")
        @Size(max = 100, message = "Mã giao dịch quá dài")
        private String refundTransactionCode;
        @Size(max = 500, message = "Ghi chú tối đa 500 ký tự")
        private String note;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ManualRefundRequest {
        @NotNull(message = "Vui lòng nhập số tiền hoàn")
        @DecimalMin(value = "0.01", message = "Số tiền hoàn phải lớn hơn 0")
        private BigDecimal amount;
        @NotBlank(message = "Vui lòng nhập lý do hoàn tiền")
        @Size(max = 500, message = "Lý do tối đa 500 ký tự")
        private String note;
    }
}
