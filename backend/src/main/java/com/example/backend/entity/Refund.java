package com.example.backend.entity;

import com.example.backend.enums.RefundReason;
import com.example.backend.enums.RefundStatus;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;

// Yêu cầu hoàn tiền cho khách. Mỗi yêu cầu có khóa idempotency (lý do + giao dịch gốc) nên webhook gửi lại hoặc hủy đơn lặp lại không tạo trùng.
@Entity
@Table(name = "refunds", uniqueConstraints = {
        @UniqueConstraint(name = "uk_refund_idempotency", columnNames = "idempotency_key"),
        @UniqueConstraint(name = "uk_refund_transaction", columnNames = "refund_transaction_code") })
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Refund {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "payment_id", nullable = false)
    private Payment payment;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id", nullable = false)
    private Order order;

    @Column(name = "amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    @Column(name = "reason", nullable = false)
    private RefundReason reason;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    @Builder.Default
    private RefundStatus status = RefundStatus.PENDING;

    @Column(name = "idempotency_key", nullable = false, length = 150)
    private String idempotencyKey;

    // Mã giao dịch ngân hàng của khoản tiền khách đã chuyển (nguồn của khoản hoàn)
    @Column(name = "source_transaction_code", length = 255)
    private String sourceTransactionCode;

    // Mã giao dịch ngân hàng của lần chuyển trả tiền cho khách (admin nhập khi hoàn tất). Unique: một giao dịch chỉ trả cho một yêu cầu
    @Column(name = "refund_transaction_code", length = 255)
    private String refundTransactionCode;

    // Thông tin người chuyển (nếu cổng thanh toán gửi kèm) để admin biết chuyển trả vào đâu
    @Column(name = "sender_name", length = 255)
    private String senderName;

    @Column(name = "sender_account", length = 50)
    private String senderAccount;

    @Column(name = "note", length = 500)
    private String note;

    @Column(name = "completed_by", length = 254)
    private String completedBy;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}
