package com.example.backend.entity;

import com.example.backend.enums.OrderStatus;
import com.example.backend.enums.PaymentMethod;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "orders", uniqueConstraints = @UniqueConstraint(name = "uk_orders_customer_idempotency", columnNames = { "customer_id", "idempotency_key" }))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Order {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Idempotency-Key của request tạo đơn (gửi lại cùng khóa trả về đúng đơn đã tạo) và dấu vân tay nội dung request để phát hiện dùng sai khóa
    @Column(name = "idempotency_key", length = 64)
    private String idempotencyKey;

    @Column(name = "idempotency_hash", length = 64)
    private String idempotencyHash;

    @Column(name = "order_code", nullable = false, unique = true)
    private String orderCode;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id", nullable = false)
    private Customer customer;

    // Snapshot địa chỉ tại thời điểm đặt để sửa/xóa sổ địa chỉ không ảnh hưởng đơn
    @Column(name = "receiver_name", nullable = false)
    private String receiverName;

    @Column(name = "receiver_phone", nullable = false)
    private String receiverPhone;

    @Column(name = "shipping_address", columnDefinition = "TEXT", nullable = false)
    private String shippingAddress;

    @Column(name = "note", columnDefinition = "TEXT")
    private String note;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method", nullable = false)
    private PaymentMethod paymentMethod;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    @Builder.Default
    private OrderStatus status = OrderStatus.PENDING;

    @Column(name = "voucher_code")
    private String voucherCode;

    @Column(name = "subtotal", nullable = false, precision = 15, scale = 2)
    private BigDecimal subtotal;

    @Column(name = "discount_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal discountAmount;

    @Column(name = "shipping_fee", nullable = false, precision = 15, scale = 2)
    private BigDecimal shippingFee;

    @Column(name = "total_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal totalAmount;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<OrderItem> items = new ArrayList<>();

    // Đơn con theo từng nhà vườn (mỗi nhà vườn tự xử lý phần của mình)
    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id")
    @Builder.Default
    private List<VendorOrder> vendorOrders = new ArrayList<>();

    @OneToOne(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    private Payment payment;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public void addItem(OrderItem item) {
        items.add(item);
        item.setOrder(this);
    }

    public void addVendorOrder(VendorOrder vendorOrder) {
        vendorOrders.add(vendorOrder);
        vendorOrder.setOrder(this);
    }

    /**
     * Suy ra trạng thái đơn cha từ các đơn con: tất cả đã hủy thì đơn cha hủy; ngược lại là bước chậm nhất
     * trong các đơn con còn hiệu lực (đơn cha chỉ "Đã giao" khi mọi phần còn lại đều đã giao).
     * Đơn chưa tách (không có đơn con) giữ nguyên trạng thái.
     */
    public void syncStatusFromVendorOrders() {
        if (vendorOrders.isEmpty()) {
            return;
        }
        OrderStatus slowest = null;
        for (VendorOrder vo : vendorOrders) {
            if (!vo.isActive()) {
                continue;
            }
            if (slowest == null || vo.getStatus().ordinal() < slowest.ordinal()) {
                slowest = vo.getStatus();
            }
        }
        status = slowest == null ? OrderStatus.CANCELLED : slowest;
    }

}
