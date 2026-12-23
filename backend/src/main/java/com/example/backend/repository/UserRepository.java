package com.example.backend.repository;

import com.example.backend.entity.User;
import com.example.backend.enums.Role;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);

    // Có thể nhiều hơn 1: dữ liệu cũ có thể chứa các email chỉ khác nhau chữ hoa/thường
    List<User> findAllByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    Optional<User> findByPhoneNumber(String phoneNumber);

    boolean existsByPhoneNumber(String phoneNumber);

    // Số tài khoản có role trong khoảng tạo [start, end)
    @Query("select count(distinct u) from User u join u.roles r "
            + "where r = :role and u.createdAt >= :start and u.createdAt < :end")
    long countByRoleCreatedBetween(Role role, LocalDateTime start, LocalDateTime end);

    @Query("select count(distinct u) from User u join u.roles r where r = :role")
    long countByRole(Role role);

    // ===== Quản lý người dùng của admin (truy vấn tổng hợp, tránh N+1) =====

    // [id, email, phone, authProvider, status, createdAt, updatedAt, tên khách, avatar khách,
    //  tên gian hàng, tên người đại diện, avatar nhà vườn], mới nhất trước
    @Query("select u.id, u.email, u.phoneNumber, u.authProvider, u.status, u.createdAt, u.updatedAt, "
            + "c.name, c.avatarUrl, v.name, v.representativeName, v.avatarUrl "
            + "from User u left join u.customer c left join u.vendor v "
            + "order by u.createdAt desc nulls last, u.id desc")
    List<Object[]> findAdminUserRows();

    // [userId, role] của mọi tài khoản
    @Query("select u.id, r from User u join u.roles r")
    List<Object[]> findAllUserRoles();

    // [customerId (= userId), số đơn cha đã đặt (mọi trạng thái)]
    @Query("select o.customer.id, count(o) from Order o group by o.customer.id")
    List<Object[]> countOrdersByCustomer();

    // [customerId, tổng tiền hàng − voucher của các đơn con DELIVERED] (cùng định nghĩa doanh thu trang tổng quan)
    @Query("select vo.order.customer.id, coalesce(sum(vo.subtotal - coalesce(vo.discountAmount, 0)), 0) "
            + "from VendorOrder vo where vo.status = com.example.backend.enums.OrderStatus.DELIVERED "
            + "group by vo.order.customer.id")
    List<Object[]> sumDeliveredSpentByCustomer();

    // Hai số liệu trên cho một khách (dùng sau khi đổi trạng thái một tài khoản)
    @Query("select count(o) from Order o where o.customer.id = :customerId")
    long countOrdersOfCustomer(Long customerId);

    @Query("select coalesce(sum(vo.subtotal - coalesce(vo.discountAmount, 0)), 0) from VendorOrder vo "
            + "where vo.status = com.example.backend.enums.OrderStatus.DELIVERED and vo.order.customer.id = :customerId")
    java.math.BigDecimal sumDeliveredSpentOfCustomer(Long customerId);
}
