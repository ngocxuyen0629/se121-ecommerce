package com.example.backend.repository;

import com.example.backend.entity.Vendor;
import com.example.backend.enums.VendorStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface VendorRepository extends JpaRepository<Vendor, Long> {
    List<Vendor> findByNameContainingIgnoreCase(String name);

    List<Vendor> findAllByOrderByCreatedAtDesc();

    List<Vendor> findByStatusOrderByCreatedAtDesc(VendorStatus status);

    long countByStatus(VendorStatus status);
}
