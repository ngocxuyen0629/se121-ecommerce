package com.example.backend.repository;

import com.example.backend.entity.Product;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, Long>, JpaSpecificationExecutor<Product> {
    // Nạp sẵn danh mục, nhà vườn, ảnh trong 1 truy vấn: DB ở xa nên mỗi quan hệ lazy tốn thêm một round-trip (~0,3s)
    @EntityGraph(attributePaths = { "category", "vendor", "mediaList" })
    Optional<Product> findByIdAndDeletedFalse(Long id);

    // Danh sách sản phẩm: nạp sẵn danh mục + nhà vườn (quan hệ *-to-one nên vẫn phân trang ở DB), bớt 2 round-trip mỗi trang
    @Override
    @EntityGraph(attributePaths = { "category", "vendor" })
    org.springframework.data.domain.Page<Product> findAll(org.springframework.data.jpa.domain.Specification<Product> spec,
            org.springframework.data.domain.Pageable pageable);

    boolean existsBySlug(String slug);

    boolean existsByCategoryIdAndDeletedFalse(Long categoryId);

    boolean existsByCategoryId(Long categoryId);

    // Số sản phẩm đang bán theo danh mục: [categoryId, count]
    @Query("select p.category.id, count(p) from Product p "
            + "where p.deleted = false and p.status <> com.example.backend.enums.ProductStatus.HIDDEN "
            + "group by p.category.id")
    List<Object[]> countVisibleByCategory();

    @Query("select distinct p.region from Product p "
            + "where p.deleted = false and p.status <> com.example.backend.enums.ProductStatus.HIDDEN "
            + "and p.region is not null order by p.region")
    List<String> findDistinctRegions();

    // Tổng quan nhà vườn: số sản phẩm (chưa xóa) theo trạng thái — [ProductStatus, count]
    @Query("select p.status, count(p) from Product p where p.vendor.id = :vendorId and p.deleted = false "
            + "group by p.status")
    List<Object[]> countByVendorGroupByStatus(Long vendorId);

    // Tổng quan toàn sàn: số sản phẩm (chưa xóa) theo trạng thái — [ProductStatus, count]
    @Query("select p.status, count(p) from Product p where p.deleted = false group by p.status")
    List<Object[]> countGroupByStatus();
}
