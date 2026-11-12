package com.example.backend.repository;

import com.example.backend.entity.VendorCertification;
import com.example.backend.enums.CertificationStatus;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface VendorCertificationRepository extends JpaRepository<VendorCertification, Long> {
    List<VendorCertification> findByVendorId(Long vendorId);

    // Tab "Chứng nhận" của nhà vườn
    @EntityGraph(attributePaths = { "scopeItems" })
    List<VendorCertification> findByVendorIdOrderByCreatedAtDesc(Long vendorId);

    Optional<VendorCertification> findByIdAndVendorId(Long id, Long vendorId);

    // Hàng đợi duyệt của admin
    @EntityGraph(attributePaths = { "vendor", "scopeItems" })
    List<VendorCertification> findByStatusOrderByCreatedAtAsc(CertificationStatus status);

    @EntityGraph(attributePaths = { "vendor", "scopeItems" })
    List<VendorCertification> findAllByOrderByCreatedAtDesc();
}
