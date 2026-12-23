package com.example.backend.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Phân loại của sản phẩm (VD: "Hộp 500g", "Thùng 5kg"), mỗi phân loại có giá riêng.
 * Xóa mềm: giỏ hàng / đơn hàng cũ vẫn tham chiếu được phân loại đã bỏ.
 */
@Entity
@Table(name = "product_variants")
// Chỉ ghi các cột thực sự đổi: đơn hàng (trừ tồn kho) và nhà vườn (sửa thông tin) chạy song song không đè dữ liệu của nhau
@DynamicUpdate
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductVariant {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    @Column(name = "name", nullable = false, length = 100)
    private String name;

    @Column(name = "price", nullable = false, precision = 15, scale = 2)
    private BigDecimal price;

    // Giá gốc để hiển thị gạch ngang (không bắt buộc, phải lớn hơn giá bán)
    @Column(name = "original_price", precision = 15, scale = 2)
    private BigDecimal originalPrice;

    // Tồn kho của riêng phân loại này. null = không giới hạn.
    @Column(name = "stock_quantity", precision = 15, scale = 2)
    private BigDecimal stockQuantity;

    @Column(name = "display_order", nullable = false)
    @Builder.Default
    private int displayOrder = 0;

    @Column(name = "deleted", nullable = false)
    @Builder.Default
    private boolean deleted = false;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
