package com.example.backend.repository;

import com.example.backend.entity.VendorCertification;
import com.example.backend.enums.CertificationStatus;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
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

    // Tổng quan nhà vườn: số chứng nhận theo trạng thái — [CertificationStatus, count]
    @Query("select c.status, count(c) from VendorCertification c where c.vendor.id = :vendorId group by c.status")
    List<Object[]> countByVendorGroupByStatus(Long vendorId);

    // Chứng nhận còn hiệu lực nhưng sắp hết hạn trong khoảng [from, to]
    long countByVendorIdAndStatusAndExpiryDateBetween(Long vendorId, CertificationStatus status,
            LocalDate from, LocalDate to);

    // Tổng quan toàn sàn: số giấy chứng nhận chờ duyệt
    long countByStatus(CertificationStatus status);
}
