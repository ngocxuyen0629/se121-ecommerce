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

    // Đơn DELIVERED gần nhất của khách có chứa sản phẩm (căn cứ cho phép đánh giá)
    @org.springframework.data.jpa.repository.Query("select o from Order o join o.items i "
            + "where o.customer.id = :customerId and i.product.id = :productId "
            + "and o.status = com.example.backend.enums.OrderStatus.DELIVERED order by o.createdAt desc")
    List<Order> findDeliveredByCustomerAndProduct(Long customerId, Long productId);
}
