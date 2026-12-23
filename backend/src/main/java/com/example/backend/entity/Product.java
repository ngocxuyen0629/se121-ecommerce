package com.example.backend.entity;

import com.example.backend.enums.ProductStatus;
import com.example.backend.enums.ProductUnit;
import com.example.backend.enums.Season;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "products")
// Chỉ ghi các cột thực sự đổi: đơn hàng (trừ tồn kho) và nhà vườn (sửa thông tin) chạy song song không đè dữ liệu của nhau
@DynamicUpdate
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Product {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "name", nullable = false)
    private String name;

    @Column(name = "slug", nullable = false, unique = true)
    private String slug;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private Category category;

    // Nhà vườn cung cấp (không bắt buộc ở giai đoạn single-vendor)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "vendor_id")
    private Vendor vendor;

    @Column(name = "price", nullable = false, precision = 15, scale = 2)
    private BigDecimal price;

    // Tồn kho (cùng đơn vị với số lượng đặt hàng). null = không giới hạn.
    // Chỉ dùng khi sản phẩm KHÔNG có phân loại; có phân loại thì tồn kho nằm ở từng phân loại.
    @Column(name = "stock_quantity", precision = 15, scale = 2)
    private BigDecimal stockQuantity;

    @Enumerated(EnumType.STRING)
    @Column(name = "unit", nullable = false)
    private ProductUnit unit;

    @Column(name = "region")
    private String region;

    @Enumerated(EnumType.STRING)
    @Column(name = "season")
    private Season season;

    // Quy trình canh tác tóm tắt của sản phẩm (chi tiết lịch sử ghi ở farming_logs)
    @Column(name = "cultivation_process", columnDefinition = "TEXT")
    private String cultivationProcess;

    // Ghi chú độ tươi / hướng dẫn bảo quản cho người tiêu dùng
    @Column(name = "freshness_note")
    private String freshnessNote;

    // Quản lý hình ảnh và video tách sang bảng product_media
    @OneToMany(mappedBy = "product", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("displayOrder ASC")
    @Builder.Default
    private List<ProductMedia> mediaList = new ArrayList<>();

    // Quản lý các lô hàng, ngày thu hoạch, hạn dùng tách sang product_batches
    @OneToMany(mappedBy = "product", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("productionDate DESC")
    @Builder.Default
    private List<ProductBatch> batches = new ArrayList<>();

    // Liên kết chứng nhận của nhà vườn cấp cho sản phẩm qua product_certifications
    @OneToMany(mappedBy = "product", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<ProductCertification> productCertifications = new ArrayList<>();

    // Phân loại (giá riêng từng loại); gồm cả phân loại đã xóa mềm, dùng getActiveVariants() để hiển thị
    @OneToMany(mappedBy = "product", cascade = CascadeType.ALL)
    @OrderBy("displayOrder ASC, id ASC")
    @Builder.Default
    private List<ProductVariant> variants = new ArrayList<>();

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    @Builder.Default
    private ProductStatus status = ProductStatus.AVAILABLE;

    // Xóa mềm để không làm vỡ dữ liệu đơn hàng ở các sprint sau
    @Column(name = "deleted", nullable = false)
    @Builder.Default
    private boolean deleted = false;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    // ===== Helper Methods =====

    public void addMedia(ProductMedia media) {
        mediaList.add(media);
        media.setProduct(this);
    }

    public void removeMedia(ProductMedia media) {
        mediaList.remove(media);
        media.setProduct(null);
    }

    public void addBatch(ProductBatch batch) {
        batches.add(batch);
        batch.setProduct(this);
    }

    public void removeBatch(ProductBatch batch) {
        batches.remove(batch);
        batch.setProduct(null);
    }

    public void addCertification(ProductCertification certification) {
        productCertifications.add(certification);
        certification.setProduct(this);
    }

    public void removeCertification(ProductCertification certification) {
        productCertifications.remove(certification);
        certification.setProduct(null);
    }

    /** Phân loại đang bán (chưa xóa), theo thứ tự hiển thị */
    @Transient
    public List<ProductVariant> getActiveVariants() {
        if (variants == null) {
            return List.of();
        }
        return variants.stream().filter(v -> !v.isDeleted()).toList();
    }

    @Transient
    public String getPrimaryImageUrl() {
        if (mediaList == null || mediaList.isEmpty()) {
            return null;
        }
        return mediaList.stream()
                .filter(m -> Boolean.TRUE.equals(m.getIsPrimary()))
                .findFirst()
                .map(ProductMedia::getUrl)
                .orElse(mediaList.get(0).getUrl());
    }
}
