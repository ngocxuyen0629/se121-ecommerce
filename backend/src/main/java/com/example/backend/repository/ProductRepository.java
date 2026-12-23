package com.example.backend.repository;

import com.example.backend.entity.Product;
import com.example.backend.enums.ProductStatus;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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

    /**
     * Khóa dòng sản phẩm (SELECT ... FOR UPDATE) khi trừ / hoàn tồn kho và trả về tồn kho MỚI NHẤT trong DB.
     * Trả về giá trị cột thay vì entity: entity có thể đã nằm sẵn trong persistence context (nạp từ giỏ hàng)
     * và Hibernate không nạp lại dữ liệu cho entity đó, nên đọc entity sẽ ra số cũ.
     */
    @Query(value = "select stock_quantity from products where id = :id for update", nativeQuery = true)
    java.math.BigDecimal findStockByIdForUpdate(@Param("id") Long id);

    /**
     * Ghi thẳng tồn kho xuống DB (dòng đã được khóa). Không dựa vào Hibernate tự phát hiện thay đổi: entity nạp trước
     * khi khóa giữ số cũ làm mốc, số mới tình cờ trùng số cũ đó thì Hibernate bỏ qua lệnh ghi.
     */
    @Modifying
    @Query("update Product p set p.stockQuantity = :stock where p.id = :id")
    int updateStock(@Param("id") Long id, @Param("stock") java.math.BigDecimal stock);

    /** Đổi trạng thái chỉ khi trong DB vẫn đang là from (nhà vườn có thể vừa ẩn sản phẩm); trả về số dòng đã đổi */
    @Modifying
    @Query("update Product p set p.status = :to where p.id = :id and p.status = :from")
    int updateStatusIfCurrent(@Param("id") Long id, @Param("from") ProductStatus from, @Param("to") ProductStatus to);

    boolean existsBySlug(String slug);

    boolean existsByCategoryIdAndDeletedFalse(Long categoryId);

    boolean existsByCategoryId(Long categoryId);

    // Số sản phẩm đang bán theo danh mục: [categoryId, count]
    @Query("select p.category.id, count(p) from Product p "
            + "where p.deleted = false and p.status <> com.example.backend.enums.ProductStatus.HIDDEN "
            + "group by p.category.id")
    List<Object[]> countVisibleByCategory();

    // Số sản phẩm khách hàng nhìn thấy theo danh mục (loại sản phẩm của nhà vườn chưa duyệt / bị khóa)
    @Query("select p.category.id, count(p) from Product p left join p.vendor v "
            + "where p.deleted = false and p.status <> com.example.backend.enums.ProductStatus.HIDDEN "
            + "and (v is null or v.status = com.example.backend.enums.VendorStatus.APPROVED) "
            + "group by p.category.id")
    List<Object[]> countPublicByCategory();

    // Vùng trồng hiển thị cho khách hàng: cùng điều kiện với tìm kiếm công khai
    @Query("select distinct p.region from Product p join p.category c left join p.vendor v "
            + "where p.deleted = false and p.status <> com.example.backend.enums.ProductStatus.HIDDEN "
            + "and c.status <> com.example.backend.enums.CategoryStatus.INACTIVE "
            + "and (v is null or v.status = com.example.backend.enums.VendorStatus.APPROVED) "
            + "and p.region is not null order by p.region")
    List<String> findDistinctPublicRegions();

    // Mọi vùng trồng của sản phẩm chưa ẩn (dùng để ánh xạ địa danh khi lọc)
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
