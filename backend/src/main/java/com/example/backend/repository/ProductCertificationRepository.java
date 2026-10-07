package com.example.backend.repository;

import com.example.backend.entity.ProductCertification;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ProductCertificationRepository extends JpaRepository<ProductCertification, Long> {
    List<ProductCertification> findByProductId(Long productId);

    List<ProductCertification> findByVendorCertificationId(Long vendorCertificationId);

    void deleteByProductId(Long productId);
}
