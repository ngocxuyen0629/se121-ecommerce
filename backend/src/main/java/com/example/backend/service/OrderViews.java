package com.example.backend.service;

import com.example.backend.dto.order.OrderDtos.ItemResponse;
import com.example.backend.dto.order.OrderDtos.VendorOrderResponse;
import com.example.backend.entity.Order;
import com.example.backend.entity.OrderItem;
import com.example.backend.entity.VendorOrder;

// Chuyển đơn / đơn con sang DTO, dùng chung cho khách, admin và kênh người bán
final class OrderViews {

    private OrderViews() {
    }

    static ItemResponse item(OrderItem i) {
        VendorOrder vo = i.getVendorOrder();
        return ItemResponse.builder()
                .productId(i.getProduct().getId()).productName(i.getProductName())
                .variantId(i.getVariant() != null ? i.getVariant().getId() : null)
                .variantName(i.getVariantName())
                .imageUrl(i.getImageUrl()).unit(i.getUnit())
                .unitPrice(i.getUnitPrice()).quantity(i.getQuantity()).lineTotal(i.getLineTotal())
                .vendorOrderId(vo != null ? vo.getId() : null)
                .vendorName(vo != null ? vo.getVendorName() : null)
                .build();
    }

    // forVendor = true: kèm thông tin người nhận và thanh toán để nhà vườn giao hàng
    static VendorOrderResponse vendorOrder(VendorOrder vo, boolean forVendor) {
        Order o = vo.getOrder();
        VendorOrderResponse.VendorOrderResponseBuilder b = VendorOrderResponse.builder()
                .id(vo.getId()).code(vo.getCode())
                .orderId(o.getId()).orderCode(o.getOrderCode())
                .vendorId(vo.getVendor() != null ? vo.getVendor().getId() : null)
                .vendorName(vo.getVendorName())
                .status(vo.getStatus())
                .subtotal(vo.getSubtotal()).discountAmount(vo.getDiscountAmount())
                .shippingFee(vo.getShippingFee()).totalAmount(vo.getTotalAmount())
                .cancelReason(vo.getCancelReason()).cancelledBy(vo.getCancelledBy())
                .createdAt(vo.getCreatedAt()).confirmedAt(vo.getConfirmedAt()).shippedAt(vo.getShippedAt())
                .deliveredAt(vo.getDeliveredAt()).cancelledAt(vo.getCancelledAt())
                .items(vo.getItems().stream().map(OrderViews::item).toList());
        if (forVendor) {
            b.receiverName(o.getReceiverName()).receiverPhone(o.getReceiverPhone())
                    .shippingAddress(o.getShippingAddress()).note(o.getNote())
                    .paymentMethod(o.getPaymentMethod())
                    .paymentStatus(o.getPayment() != null && o.getPayment().getStatus() != null
                            ? o.getPayment().getStatus().name()
                            : "PENDING");
        }
        return b.build();
    }
}
