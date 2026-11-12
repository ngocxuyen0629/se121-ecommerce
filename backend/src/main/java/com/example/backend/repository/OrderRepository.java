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
}
