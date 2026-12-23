package com.example.backend.repository;

import com.example.backend.entity.VendorOrder;
import com.example.backend.enums.OrderStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface VendorOrderRepository extends JpaRepository<VendorOrder, Long> {

    @EntityGraph(attributePaths = { "order" })
    Page<VendorOrder> findByVendorId(Long vendorId, Pageable pageable);

    @EntityGraph(attributePaths = { "order" })
    Page<VendorOrder> findByVendorIdAndStatus(Long vendorId, OrderStatus status, Pageable pageable);

    Optional<VendorOrder> findByIdAndVendorId(Long id, Long vendorId);

    // Chỉ lấy id đơn cha (không nạp entity) để khóa đơn cha trước khi đọc trạng thái các đơn con
    @Query("select vo.order.id from VendorOrder vo where vo.id = :id and vo.vendor.id = :vendorId")
    Optional<Long> findOrderIdByIdAndVendorId(Long id, Long vendorId);

    // Số đơn con theo trạng thái của một nhà vườn (cho các tab lọc)
    @Query("select vo.status, count(vo) from VendorOrder vo where vo.vendor.id = :vendorId group by vo.status")
    List<Object[]> countByStatus(Long vendorId);

    // ===== Admin quản lý nhà vườn: số đơn con còn đang xử lý (PENDING/CONFIRMED/PROCESSING/SHIPPING) =====

    // Một nhà vườn
    @Query("select count(vo) from VendorOrder vo where vo.vendor.id = :vendorId and vo.status in :statuses")
    long countByVendorIdAndStatusIn(Long vendorId, Collection<OrderStatus> statuses);

    // Gom nhóm cho cả danh sách (tránh N+1): [vendorId, số đơn]; nhà vườn không có đơn sẽ không có dòng
    @Query("select vo.vendor.id, count(vo) from VendorOrder vo where vo.vendor.id in :vendorIds "
            + "and vo.status in :statuses group by vo.vendor.id")
    List<Object[]> countByVendorIdsAndStatusIn(Collection<Long> vendorIds, Collection<OrderStatus> statuses);

    // ===== Báo cáo doanh thu (VendorRevenueService) =====
    // Doanh thu = subtotal - discountAmount của đơn con đã giao (DELIVERED), tính theo ngày giao deliveredAt; khoảng [start, end)

    // Một dòng: [số đơn đã giao, tổng tiền hàng (subtotal), tổng voucher được chia (discountAmount)]
    @Query("select count(vo), coalesce(sum(vo.subtotal), 0), coalesce(sum(vo.discountAmount), 0) from VendorOrder vo "
            + "where vo.vendor.id = :vendorId and vo.status = com.example.backend.enums.OrderStatus.DELIVERED "
            + "and vo.deliveredAt >= :start and vo.deliveredAt < :end")
    List<Object[]> sumDelivered(Long vendorId, LocalDateTime start, LocalDateTime end);

    // Từng đơn đã giao trong khoảng: [deliveredAt, subtotal - discountAmount]; gom nhóm theo ngày/tháng ở Java cho khỏi phụ thuộc hàm ngày của DB
    @Query("select vo.deliveredAt, vo.subtotal - vo.discountAmount from VendorOrder vo "
            + "where vo.vendor.id = :vendorId and vo.status = com.example.backend.enums.OrderStatus.DELIVERED "
            + "and vo.deliveredAt >= :start and vo.deliveredAt < :end")
    List<Object[]> findDeliveredRevenueRows(Long vendorId, LocalDateTime start, LocalDateTime end);

    // Một dòng: [số đơn tạo trong khoảng (theo createdAt), số đơn trong đó đã bị hủy]
    @Query("select count(vo), coalesce(sum(case when vo.status = com.example.backend.enums.OrderStatus.CANCELLED "
            + "then 1 else 0 end), 0) from VendorOrder vo "
            + "where vo.vendor.id = :vendorId and vo.createdAt >= :start and vo.createdAt < :end")
    List<Object[]> countCreatedAndCancelled(Long vendorId, LocalDateTime start, LocalDateTime end);

    // ===== Tổng quan toàn sàn (AdminDashboardService): mọi nhà vườn, kể cả phần sàn tự bán (vendor = null) =====

    // Một dòng: [số đơn con đã giao, tổng tiền hàng, tổng voucher được chia] theo deliveredAt trong [start, end)
    @Query("select count(vo), coalesce(sum(vo.subtotal), 0), coalesce(sum(vo.discountAmount), 0) from VendorOrder vo "
            + "where vo.status = com.example.backend.enums.OrderStatus.DELIVERED "
            + "and vo.deliveredAt >= :start and vo.deliveredAt < :end")
    List<Object[]> sumDeliveredAll(LocalDateTime start, LocalDateTime end);

    // Từng đơn con đã giao: [deliveredAt, subtotal - discountAmount] để gom theo ngày/tháng ở Java
    @Query("select vo.deliveredAt, vo.subtotal - vo.discountAmount from VendorOrder vo "
            + "where vo.status = com.example.backend.enums.OrderStatus.DELIVERED "
            + "and vo.deliveredAt >= :start and vo.deliveredAt < :end")
    List<Object[]> findDeliveredRevenueRowsAll(LocalDateTime start, LocalDateTime end);

    // Nhà vườn doanh thu cao nhất: [vendorId (null = sàn tự bán), tên gian hàng (snapshot), số đơn đã giao, doanh thu]
    @Query("select v.id, max(vo.vendorName), count(vo), sum(vo.subtotal - vo.discountAmount) "
            + "from VendorOrder vo left join vo.vendor v "
            + "where vo.status = com.example.backend.enums.OrderStatus.DELIVERED "
            + "and vo.deliveredAt >= :start and vo.deliveredAt < :end "
            + "group by v.id order by sum(vo.subtotal - vo.discountAmount) desc")
    List<Object[]> findTopVendors(LocalDateTime start, LocalDateTime end, Pageable pageable);
}
