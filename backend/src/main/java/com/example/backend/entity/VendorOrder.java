package com.example.backend.entity;

import com.example.backend.enums.OrderStatus;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Đơn con của một nhà vườn trong đơn hàng của khách.
 * Khách đặt 1 lần (1 đơn cha, 1 khoản thanh toán), hệ thống tách thành mỗi nhà vườn 1 đơn con để từng nhà vườn
 * tự xác nhận, đóng gói, giao hàng hoặc hủy phần của mình. Trạng thái đơn cha được suy ra từ các đơn con
 * ({@link Order#syncStatusFromVendorOrders()}).
 * vendor = null: sản phẩm do sàn tự bán (chưa gắn nhà vườn), admin xử lý.
 */
@Entity
@Table(name = "vendor_orders", indexes = {
        @Index(name = "idx_vendor_orders_vendor_status", columnList = "vendor_id, status"),
        @Index(name = "idx_vendor_orders_order", columnList = "order_id") })
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VendorOrder {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id", nullable = false)
    private Order order;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "vendor_id")
    private Vendor vendor;

    // Snapshot tên gian hàng lúc đặt
    @Column(name = "vendor_name")
    private String vendorName;

    // Mã đơn cha + số thứ tự, vd ORD25111200001-1
    @Column(name = "code", nullable = false, unique = true, length = 40)
    private String code;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    @Builder.Default
    private OrderStatus status = OrderStatus.PENDING;

    @Column(name = "subtotal", nullable = false, precision = 15, scale = 2)
    private BigDecimal subtotal;

    // Phần voucher của sàn được chia cho đơn con này (theo tỉ lệ tiền hàng)
    @Column(name = "discount_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal discountAmount;

    @Column(name = "shipping_fee", nullable = false, precision = 15, scale = 2)
    private BigDecimal shippingFee;

    @Column(name = "total_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal totalAmount;

    @Column(name = "cancel_reason", columnDefinition = "TEXT")
    private String cancelReason;

    // VENDOR / ADMIN
    @Column(name = "cancelled_by", length = 20)
    private String cancelledBy;

    @Column(name = "confirmed_at")
    private LocalDateTime confirmedAt;

    @Column(name = "shipped_at")
    private LocalDateTime shippedAt;

    @Column(name = "delivered_at")
    private LocalDateTime deliveredAt;

    @Column(name = "cancelled_at")
    private LocalDateTime cancelledAt;

    @OneToMany(mappedBy = "vendorOrder")
    @OrderBy("id")
    @Builder.Default
    private List<OrderItem> items = new ArrayList<>();

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public void addItem(OrderItem item) {
        items.add(item);
        item.setVendorOrder(this);
    }

    public boolean isActive() {
        return status != OrderStatus.CANCELLED;
    }
}
