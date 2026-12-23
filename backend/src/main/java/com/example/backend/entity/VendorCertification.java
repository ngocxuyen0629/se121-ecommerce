package com.example.backend.entity;

import com.example.backend.enums.Certification;
import com.example.backend.enums.CertificationStatus;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "vendor_certifications")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VendorCertification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "vendor_id", nullable = false)
    private Vendor vendor;

    @Enumerated(EnumType.STRING)
    @Column(name = "certification_type", nullable = false)
    private Certification certificationType;

    @Column(name = "certificate_code", nullable = false)
    private String certificateCode;

    @Column(name = "issuer")
    private String issuer;

    @Column(name = "issue_date")
    private LocalDate issueDate;

    @Column(name = "expiry_date")
    private LocalDate expiryDate;

    @Column(name = "document_url")
    private String documentUrl;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    @Builder.Default
    private CertificationStatus status = CertificationStatus.PENDING;

    @Column(name = "rejection_reason", columnDefinition = "TEXT")
    private String rejectionReason;

    // Các sản phẩm ghi trên giấy chứng nhận (vendor tự khai, admin đối chiếu khi duyệt)
    @ElementCollection
    @CollectionTable(name = "vendor_certification_scope_items",
            joinColumns = @JoinColumn(name = "certification_id"))
    @OrderColumn(name = "item_order")
    @Column(name = "item_name", length = 100, nullable = false)
    @Builder.Default
    private List<String> scopeItems = new ArrayList<>();

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    /** Ngày hôm nay theo giờ Việt Nam, dùng để xét hạn chứng nhận */
    public static LocalDate today() {
        return LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
    }

    /** Hết hạn từ ngày sau expiryDate; không ghi ngày hết hạn thì không bao giờ hết hạn */
    @Transient
    public boolean isExpired() {
        return expiryDate != null && expiryDate.isBefore(today());
    }
}
