package com.example.backend.dto.order;

import com.example.backend.dto.cart.CartDtos.LineRequest;
import com.example.backend.enums.OrderStatus;
import com.example.backend.enums.PaymentMethod;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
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
        // Các dòng giỏ hàng được chọn để đặt; bỏ trống = cả giỏ
        private List<Long> cartItemIds;
        // Các dòng được chọn theo (productId, variantId, quantity). Có thì được ưu tiên hơn cartItemIds
        @Size(max = 200, message = "Chọn tối đa 200 sản phẩm mỗi lần đặt")
        @Valid
        private List<LineRequest> items;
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
        // Đơn sẽ được tách theo từng nhà vườn: mỗi nhóm giao riêng, có phí vận chuyển riêng
        private List<PreviewGroup> groups;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class PreviewGroup {
        private Long vendorId;
        private String vendorName;
        private int itemCount;
        private BigDecimal subtotal;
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
        // Các dòng giỏ hàng được chọn để đặt; bỏ trống = cả giỏ
        @Size(max = 200, message = "Chọn tối đa 200 sản phẩm mỗi lần đặt")
        private List<Long> cartItemIds;
        // Các dòng được chọn theo (productId, variantId, quantity), dành cho FE cập nhật localStorage trước.
        // Có thì được ưu tiên hơn cartItemIds; đơn được dựng từ đây, không phụ thuộc giỏ trên server
        @Size(max = 200, message = "Chọn tối đa 200 sản phẩm mỗi lần đặt")
        @Valid
        private List<LineRequest> items;
        // Tổng tiền khách đã thấy ở trang thanh toán, chỉ để đối chiếu: server vẫn tự tính mọi khoản.
        // Lệch với tổng server tính => từ chối (409 PRICE_CHANGED) thay vì âm thầm tạo đơn với giá khác
        @DecimalMin(value = "0", message = "Tổng tiền dự kiến không được âm")
        private BigDecimal expectedTotal;

        public CreateRequest(Long addressId, PaymentMethod paymentMethod, String voucherCode, String note,
                List<Long> cartItemIds) {
            this(addressId, paymentMethod, voucherCode, note, cartItemIds, null);
        }

        public CreateRequest(Long addressId, PaymentMethod paymentMethod, String voucherCode, String note,
                List<Long> cartItemIds, List<LineRequest> items) {
            this(addressId, paymentMethod, voucherCode, note, cartItemIds, items, null);
        }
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
        private Long vendorOrderId;
        private String vendorName;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class UpdateStatusRequest {
        @NotNull(message = "Trạng thái đơn hàng không được để trống")
        private OrderStatus status;
        // Lý do hủy (bắt buộc khi nhà vườn hủy đơn)
        @Size(max = 500, message = "Lý do tối đa 500 ký tự")
        private String reason;
    }

    // Khách tự hủy đơn (chỉ khi mọi phần còn hiệu lực đang chờ xác nhận / đã xác nhận)
    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CancelRequest {
        @NotBlank(message = "Vui lòng chọn hoặc nhập lý do hủy đơn")
        @Size(max = 500, message = "Lý do hủy đơn tối đa 500 ký tự")
        private String reason;
    }

    // Đơn con của một nhà vườn. Dùng trong chi tiết đơn của khách/admin và trong kênh người bán
    // (kênh người bán có thêm thông tin người nhận, thanh toán của đơn cha).
    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class VendorOrderResponse {
        private Long id;
        private String code;
        private Long orderId;
        private String orderCode;
        private Long vendorId;
        private String vendorName;
        private OrderStatus status;
        private BigDecimal subtotal;
        private BigDecimal discountAmount;
        private BigDecimal shippingFee;
        private BigDecimal totalAmount;
        private String cancelReason;
        private String cancelledBy;
        private LocalDateTime createdAt;
        private LocalDateTime confirmedAt;
        private LocalDateTime shippedAt;
        private LocalDateTime deliveredAt;
        private LocalDateTime cancelledAt;
        private List<ItemResponse> items;
        // Chỉ có ở kênh người bán
        private String receiverName;
        private String receiverPhone;
        private String shippingAddress;
        private String note;
        private PaymentMethod paymentMethod;
        private String paymentStatus;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class VendorOrderCounts {
        private long all;
        private java.util.Map<OrderStatus, Long> byStatus;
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
        // Đơn con theo từng nhà vườn, mỗi đơn con có trạng thái giao hàng riêng
        private List<VendorOrderResponse> vendorOrders;
        private LocalDateTime createdAt;
        // Chỉ có ở chi tiết đơn / kết quả tạo đơn (không có trong danh sách): thông tin thanh toán, với chuyển khoản gồm mã QR
        private com.example.backend.dto.payment.PaymentDtos.PaymentInfo payment;
    }
}
