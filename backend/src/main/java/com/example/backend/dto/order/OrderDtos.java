package com.example.backend.dto.order;

import com.example.backend.enums.OrderStatus;
import com.example.backend.enums.PaymentMethod;
import jakarta.validation.constraints.NotNull;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public final class OrderDtos {

    private OrderDtos() {
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PreviewRequest {
        private String voucherCode;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class PreviewResponse {
        private BigDecimal subtotal;
        private String voucherCode;
        private BigDecimal discountAmount;
        private BigDecimal shippingFee;
        private BigDecimal totalAmount;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CreateRequest {
        @NotNull(message = "Vui lòng chọn địa chỉ nhận hàng")
        private Long addressId;
        @NotNull(message = "Vui lòng chọn phương thức thanh toán")
        private PaymentMethod paymentMethod;
        private String voucherCode;
        private String note;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class ItemResponse {
        private Long productId;
        private String productName;
        private Long variantId;
        private String variantName;
        private String imageUrl;
        private String unit;
        private BigDecimal unitPrice;
        private BigDecimal quantity;
        private BigDecimal lineTotal;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class UpdateStatusRequest {
        @NotNull(message = "Trạng thái đơn hàng không được để trống")
        private OrderStatus status;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class OrderResponse {
        private Long id;
        private String orderCode;
        private OrderStatus status;
        private PaymentMethod paymentMethod;
        private String receiverName;
        private String receiverPhone;
        private String shippingAddress;
        private String note;
        private String voucherCode;
        private BigDecimal subtotal;
        private BigDecimal discountAmount;
        private BigDecimal shippingFee;
        private BigDecimal totalAmount;
        private Long customerId;
        private String customerName;
        private String customerPhone;
        private String paymentStatus;
        private String transactionCode;
        private List<ItemResponse> items;
        private LocalDateTime createdAt;
        // Chỉ có ở chi tiết đơn / kết quả tạo đơn (không có trong danh sách): thông tin thanh toán, với chuyển khoản gồm mã QR
        private com.example.backend.dto.payment.PaymentDtos.PaymentInfo payment;
    }
}
