package com.example.backend.repository;

import com.example.backend.entity.Order;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface OrderRepository extends JpaRepository<Order, Long> {
    List<Order> findByCustomerIdOrderByCreatedAtDesc(Long customerId);

    List<Order> findAllByOrderByCreatedAtDesc();

    Optional<Order> findByIdAndCustomerId(Long id, Long customerId);

    Optional<Order> findByCustomerIdAndIdempotencyKey(Long customerId, String idempotencyKey);

    boolean existsByOrderCode(String orderCode);

    // Có đơn nào đã áp dụng mã voucher này chưa (voucher_code lưu dạng chuỗi, không có FK)
    boolean existsByVoucherCodeIgnoreCase(String voucherCode);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select o from Order o where o.id = :id")
    Optional<Order> findByIdForUpdate(Long id);

    // Đơn gần nhất của khách có chứa sản phẩm và phần chứa sản phẩm đó đã giao (căn cứ cho phép đánh giá).
    // Đơn đã tách theo nhà vườn xét trạng thái đơn con; đơn cũ chưa tách xét trạng thái cả đơn.
    @org.springframework.data.jpa.repository.Query("select distinct o from Order o join o.items i left join i.vendorOrder vo "
            + "where o.customer.id = :customerId and i.product.id = :productId "
            + "and (vo.status = com.example.backend.enums.OrderStatus.DELIVERED "
            + "or (vo is null and o.status = com.example.backend.enums.OrderStatus.DELIVERED)) order by o.createdAt desc")
    List<Order> findDeliveredByCustomerAndProduct(Long customerId, Long productId);

    // ===== Tổng quan toàn sàn (AdminDashboardService) =====

    // Một dòng: [số đơn tạo trong [start, end), số đơn trong đó đã hủy]
    @org.springframework.data.jpa.repository.Query("select count(o), coalesce(sum(case when o.status = "
            + "com.example.backend.enums.OrderStatus.CANCELLED then 1 else 0 end), 0) from Order o "
            + "where o.createdAt >= :start and o.createdAt < :end")
    List<Object[]> countCreatedAndCancelled(java.time.LocalDateTime start, java.time.LocalDateTime end);

    // Thời điểm tạo từng đơn trong khoảng, để gom số đơn mới theo ngày/tháng ở Java
    @org.springframework.data.jpa.repository.Query("select o.createdAt from Order o "
            + "where o.createdAt >= :start and o.createdAt < :end")
    List<java.time.LocalDateTime> findCreatedAtBetween(java.time.LocalDateTime start, java.time.LocalDateTime end);

    // Số đơn hiện tại theo trạng thái: [OrderStatus, count]
    @org.springframework.data.jpa.repository.Query("select o.status, count(o) from Order o group by o.status")
    List<Object[]> countGroupByStatus();

    // Id các đơn chuyển khoản chưa thanh toán, tạo trước mốc cutoff và còn hủy được (job tự hủy đơn quá hạn).
    // Chỉ lấy id: từng đơn được khóa và kiểm tra lại trong transaction riêng.
    @org.springframework.data.jpa.repository.Query("select o.id from Order o join o.payment p "
            + "where o.paymentMethod = com.example.backend.enums.PaymentMethod.BANK_TRANSFER "
            + "and p.status = com.example.backend.enums.PaymentStatus.PENDING "
            + "and o.status in :statuses and o.createdAt < :cutoff order by o.createdAt")
    List<Long> findUnpaidBankTransferIdsCreatedBefore(java.util.Collection<com.example.backend.enums.OrderStatus> statuses,
            java.time.LocalDateTime cutoff);
}
