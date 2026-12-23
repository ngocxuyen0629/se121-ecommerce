package com.example.backend.entity;

import com.example.backend.enums.ProductCertificationStatus;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "product_certifications")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductCertification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "vendor_certification_id", nullable = false)
    private VendorCertification vendorCertification;

    // Dòng trong scopeItems của chứng nhận mà vendor khai là tương ứng với sản phẩm này
    // (null với liên kết do admin tạo trực tiếp / dữ liệu cũ)
    @Column(name = "scope_item", length = 100)
    private String scopeItem;

    // Liên kết vendor tạo phải chờ admin xác minh. DEFAULT 'APPROVED' chỉ để điền cho các dòng cũ khi thêm cột.
    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    @ColumnDefault("'APPROVED'")
    @Builder.Default
    private ProductCertificationStatus status = ProductCertificationStatus.PENDING;

    @Column(name = "rejection_reason", columnDefinition = "TEXT")
    private String rejectionReason;

    @Column(name = "reviewed_at")
    private LocalDateTime reviewedAt;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    /** Người mua chỉ thấy chứng nhận khi liên kết đã xác minh và giấy chứng nhận vẫn đang được duyệt, còn hạn */
    @Transient
    public boolean isPubliclyVisible() {
        return (status == null || status == ProductCertificationStatus.APPROVED)
                && vendorCertification != null
                && vendorCertification.getStatus() == com.example.backend.enums.CertificationStatus.APPROVED
                && !vendorCertification.isExpired();
    }
}
