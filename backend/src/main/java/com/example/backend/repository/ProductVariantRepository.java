package com.example.backend.repository;

import com.example.backend.entity.ProductVariant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;

public interface ProductVariantRepository extends JpaRepository<ProductVariant, Long> {

    /** Khóa dòng phân loại (SELECT ... FOR UPDATE) và trả về tồn kho mới nhất trong DB — xem ProductRepository#findStockByIdForUpdate */
    @Query(value = "select stock_quantity from product_variants where id = :id for update", nativeQuery = true)
    BigDecimal findStockByIdForUpdate(@Param("id") Long id);
}
