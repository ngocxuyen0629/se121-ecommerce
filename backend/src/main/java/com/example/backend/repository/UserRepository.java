package com.example.backend.repository;

import com.example.backend.entity.User;
import com.example.backend.enums.Role;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    Optional<User> findByPhoneNumber(String phoneNumber);

    boolean existsByPhoneNumber(String phoneNumber);

    // Số tài khoản có role trong khoảng tạo [start, end)
    @Query("select count(distinct u) from User u join u.roles r "
            + "where r = :role and u.createdAt >= :start and u.createdAt < :end")
    long countByRoleCreatedBetween(Role role, LocalDateTime start, LocalDateTime end);

    @Query("select count(distinct u) from User u join u.roles r where r = :role")
    long countByRole(Role role);
}
