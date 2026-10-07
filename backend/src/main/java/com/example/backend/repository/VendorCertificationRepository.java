package com.example.backend.repository;

import com.example.backend.entity.VendorCertification;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface VendorCertificationRepository extends JpaRepository<VendorCertification, Long> {
    List<VendorCertification> findByVendorId(Long vendorId);
}
