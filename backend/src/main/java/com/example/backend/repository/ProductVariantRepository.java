package com.example.backend.repository;

import com.example.backend.entity.ProductVariant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;

public interface ProductVariantRepository extends JpaRepository<ProductVariant, Long> {

    /** Khóa dòng phân loại (SELECT ... FOR UPDATE) và trả về tồn kho mới nhất trong DB — xem ProductRepository#findStockByIdForUpdate */
    @Query(value = "select stock_quantity from product_variants where id = :id for update", nativeQuery = true)
    BigDecimal findStockByIdForUpdate(@Param("id") Long id);

    /** Ghi thẳng tồn kho xuống DB (dòng đã được khóa) — xem ProductRepository#updateStock */
    @Modifying
    @Query("update ProductVariant v set v.stockQuantity = :stock where v.id = :id")
    int updateStock(@Param("id") Long id, @Param("stock") BigDecimal stock);

    /** Tồn kho mới nhất của mọi phân loại đang bán (phần tử null = không giới hạn) */
    @Query("select v.stockQuantity from ProductVariant v where v.product.id = :productId and v.deleted = false")
    List<BigDecimal> findActiveStocks(@Param("productId") Long productId);
}
