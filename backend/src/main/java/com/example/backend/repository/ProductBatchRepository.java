package com.example.backend.repository;

import com.example.backend.entity.ProductBatch;
import com.example.backend.enums.BatchStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ProductBatchRepository extends JpaRepository<ProductBatch, Long> {
    Optional<ProductBatch> findByBatchCode(String batchCode);

    List<ProductBatch> findByProductId(Long productId);

    boolean existsByBatchCode(String batchCode);

    // Admin: lô kèm sản phẩm + nhà vườn (fetch join, tránh N+1), mới nhất trước
    @Query("select b from ProductBatch b join fetch b.product p left join fetch p.vendor "
            + "order by b.createdAt desc, b.id desc")
    List<ProductBatch> findAllWithProductAndVendor();

    @Query("select b from ProductBatch b join fetch b.product p left join fetch p.vendor "
            + "where p.id = :productId order by b.createdAt desc, b.id desc")
    List<ProductBatch> findByProductIdWithProductAndVendor(Long productId);

    // Lô của gian hàng (bỏ qua sản phẩm đã xóa mềm), mới nhất trước
    List<ProductBatch> findByProductVendorIdAndProductDeletedFalseOrderByCreatedAtDescIdDesc(Long vendorId);

    List<ProductBatch> findByProductIdAndProductVendorIdAndProductDeletedFalseOrderByCreatedAtDescIdDesc(
            Long productId, Long vendorId);

    // Tổng quan nhà vườn: số lô theo trạng thái (sản phẩm chưa xóa) — [BatchStatus, count]
    @Query("select b.status, count(b) from ProductBatch b "
            + "where b.product.vendor.id = :vendorId and b.product.deleted = false group by b.status")
    List<Object[]> countByVendorGroupByStatus(Long vendorId);

    // Lô sắp hết hạn: hạn dùng trong [from, to] và đang ở các trạng thái còn hàng
    long countByProductVendorIdAndProductDeletedFalseAndStatusInAndExpiryDateBetween(Long vendorId,
            Collection<BatchStatus> statuses, LocalDate from, LocalDate to);
}
