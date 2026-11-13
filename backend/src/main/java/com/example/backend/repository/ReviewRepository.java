package com.example.backend.repository;

import com.example.backend.entity.Review;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface ReviewRepository extends JpaRepository<Review, Long> {

    // Đánh giá công khai: bỏ đánh giá bị admin ẩn (status NULL = dữ liệu cũ, coi như VISIBLE)
    @Query(value = "select r from Review r join fetch r.customer where r.product.id = :productId"
            + " and (r.status is null or r.status <> com.example.backend.enums.ReviewStatus.HIDDEN)"
            + " order by r.createdAt desc",
            countQuery = "select count(r) from Review r where r.product.id = :productId"
                    + " and (r.status is null or r.status <> com.example.backend.enums.ReviewStatus.HIDDEN)")
    Page<Review> findVisibleByProduct(Long productId, Pageable pageable);

    @Query(value = "select r from Review r join fetch r.customer where r.product.id = :productId and r.rating = :rating"
            + " and (r.status is null or r.status <> com.example.backend.enums.ReviewStatus.HIDDEN)"
            + " order by r.createdAt desc",
            countQuery = "select count(r) from Review r where r.product.id = :productId and r.rating = :rating"
                    + " and (r.status is null or r.status <> com.example.backend.enums.ReviewStatus.HIDDEN)")
    Page<Review> findVisibleByProductAndRating(Long productId, int rating, Pageable pageable);

    boolean existsByCustomerIdAndProductId(Long customerId, Long productId);

    // [rating, count] — chỉ tính đánh giá đang hiển thị
    @Query("select r.rating, count(r) from Review r where r.product.id = :productId"
            + " and (r.status is null or r.status <> com.example.backend.enums.ReviewStatus.HIDDEN)"
            + " group by r.rating")
    List<Object[]> countByRating(Long productId);

    // Admin: toàn bộ đánh giá kèm khách hàng, sản phẩm, nhà vườn trong 1 truy vấn (tránh N+1), mới nhất trước
    @Query("select r from Review r join fetch r.customer join fetch r.product p left join fetch p.vendor"
            + " order by r.createdAt desc, r.id desc")
    List<Review> findAllForAdmin();

    @Query("select r from Review r join fetch r.customer join fetch r.product p left join fetch p.vendor"
            + " where r.id = :id")
    Optional<Review> findByIdForAdmin(Long id);
}
