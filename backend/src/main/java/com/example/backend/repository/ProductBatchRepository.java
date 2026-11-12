package com.example.backend.repository;

import com.example.backend.entity.ProductBatch;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ProductBatchRepository extends JpaRepository<ProductBatch, Long> {
    Optional<ProductBatch> findByBatchCode(String batchCode);

    List<ProductBatch> findByProductId(Long productId);

    boolean existsByBatchCode(String batchCode);

    // Lô của gian hàng (bỏ qua sản phẩm đã xóa mềm), mới nhất trước
    List<ProductBatch> findByProductVendorIdAndProductDeletedFalseOrderByCreatedAtDescIdDesc(Long vendorId);

    List<ProductBatch> findByProductIdAndProductVendorIdAndProductDeletedFalseOrderByCreatedAtDescIdDesc(
            Long productId, Long vendorId);
}
