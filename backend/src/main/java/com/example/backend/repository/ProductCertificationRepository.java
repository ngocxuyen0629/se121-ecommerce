package com.example.backend.repository;

import com.example.backend.entity.ProductCertification;
import com.example.backend.enums.ProductCertificationStatus;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ProductCertificationRepository extends JpaRepository<ProductCertification, Long> {
    List<ProductCertification> findByProductId(Long productId);

    List<ProductCertification> findByVendorCertificationId(Long vendorCertificationId);

    void deleteByProductId(Long productId);

    // Hàng đợi xác minh của admin (bỏ qua sản phẩm đã xóa mềm)
    @EntityGraph(attributePaths = { "product", "product.vendor", "product.category", "vendorCertification" })
    List<ProductCertification> findByProductDeletedFalseAndStatusOrderByCreatedAtAsc(ProductCertificationStatus status);

    @EntityGraph(attributePaths = { "product", "product.vendor", "product.category", "vendorCertification" })
    List<ProductCertification> findByProductDeletedFalseOrderByCreatedAtDesc();

    // Tổng quan nhà vườn: số liên kết sản phẩm–chứng nhận theo trạng thái (sản phẩm chưa xóa)
    long countByProductVendorIdAndProductDeletedFalseAndStatus(Long vendorId, ProductCertificationStatus status);

    // Tổng quan toàn sàn: số liên kết sản phẩm–chứng nhận chờ xác minh (sản phẩm chưa xóa)
    long countByProductDeletedFalseAndStatus(ProductCertificationStatus status);
}
