package com.example.backend.repository;

import com.example.backend.entity.OrderItem;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {

    // Tổng số lượng đã bán trong các đơn con đã giao của nhà vườn (theo deliveredAt, khoảng [start, end))
    @Query("select coalesce(sum(oi.quantity), 0) from OrderItem oi join oi.vendorOrder vo "
            + "where vo.vendor.id = :vendorId and vo.status = com.example.backend.enums.OrderStatus.DELIVERED "
            + "and vo.deliveredAt >= :start and vo.deliveredAt < :end")
    BigDecimal sumDeliveredQuantity(Long vendorId, LocalDateTime start, LocalDateTime end);

    /**
     * Sản phẩm bán chạy theo tiền hàng (lineTotal, trước voucher), gom nhóm trong DB.
     * Mỗi dòng: [productId, productName (snapshot), imageUrl (snapshot), tổng số lượng, tổng lineTotal].
     * Tên/ảnh lấy max() của snapshot vì một sản phẩm có thể đổi tên giữa các đơn.
     */
    @Query("select oi.product.id, max(oi.productName), max(oi.imageUrl), sum(oi.quantity), sum(oi.lineTotal) "
            + "from OrderItem oi join oi.vendorOrder vo "
            + "where vo.vendor.id = :vendorId and vo.status = com.example.backend.enums.OrderStatus.DELIVERED "
            + "and vo.deliveredAt >= :start and vo.deliveredAt < :end "
            + "group by oi.product.id order by sum(oi.lineTotal) desc, oi.product.id")
    List<Object[]> findTopProducts(Long vendorId, LocalDateTime start, LocalDateTime end, Pageable pageable);

    // ===== Tổng quan toàn sàn (AdminDashboardService) =====

    // Sản phẩm bán chạy toàn sàn: [productId, tên, ảnh, tên gian hàng, tổng số lượng, tổng lineTotal] (đơn con đã giao)
    @Query("select oi.product.id, max(oi.productName), max(oi.imageUrl), max(vo.vendorName), sum(oi.quantity), "
            + "sum(oi.lineTotal) from OrderItem oi join oi.vendorOrder vo "
            + "where vo.status = com.example.backend.enums.OrderStatus.DELIVERED "
            + "and vo.deliveredAt >= :start and vo.deliveredAt < :end "
            + "group by oi.product.id order by sum(oi.lineTotal) desc, oi.product.id")
    List<Object[]> findTopProductsAll(LocalDateTime start, LocalDateTime end, Pageable pageable);

    // Tiền hàng (lineTotal, trước voucher) theo danh mục: [categoryId, tên danh mục, tổng lineTotal]
    @Query("select c.id, c.name, sum(oi.lineTotal) from OrderItem oi join oi.vendorOrder vo "
            + "join oi.product p join p.category c "
            + "where vo.status = com.example.backend.enums.OrderStatus.DELIVERED "
            + "and vo.deliveredAt >= :start and vo.deliveredAt < :end "
            + "group by c.id, c.name order by sum(oi.lineTotal) desc")
    List<Object[]> sumRevenueByCategory(LocalDateTime start, LocalDateTime end);
}
