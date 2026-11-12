package com.example.backend.mapper;

import com.example.backend.dto.certification.CertificationDtos.CertLinkInfo;
import com.example.backend.dto.certification.CertificationDtos.CertLinkReviewInfo;
import com.example.backend.dto.traceability.TraceabilityDtos.CertInfo;
import com.example.backend.entity.Product;
import com.example.backend.entity.ProductCertification;
import com.example.backend.entity.Vendor;
import com.example.backend.entity.VendorCertification;
import org.springframework.stereotype.Component;

import java.util.ArrayList;

// Phải gọi trong transaction vì vendor / scopeItems / product là lazy
@Component
public class CertificationMapper {

    public CertInfo toCertInfo(VendorCertification c) {
        Vendor v = c.getVendor();
        return CertInfo.builder()
                .id(c.getId())
                .type(c.getCertificationType())
                .certificateCode(c.getCertificateCode())
                .issuer(c.getIssuer())
                .issueDate(c.getIssueDate())
                .expiryDate(c.getExpiryDate())
                .status(c.getStatus())
                .documentUrl(c.getDocumentUrl())
                .rejectionReason(c.getRejectionReason())
                .scopeItems(c.getScopeItems() != null ? new ArrayList<>(c.getScopeItems()) : new ArrayList<>())
                .vendorId(v != null ? v.getId() : null)
                .vendorName(v != null ? v.getName() : null)
                .createdAt(c.getCreatedAt())
                .build();
    }

    public CertLinkInfo toLinkInfo(ProductCertification pc) {
        VendorCertification c = pc.getVendorCertification();
        return CertLinkInfo.builder()
                .id(pc.getId())
                .vendorCertificationId(c.getId())
                .certificationType(c.getCertificationType())
                .certificateCode(c.getCertificateCode())
                .scopeItem(pc.getScopeItem())
                .status(pc.getStatus())
                .rejectionReason(pc.getRejectionReason())
                .build();
    }

    public CertLinkReviewInfo toLinkReview(ProductCertification pc) {
        Product p = pc.getProduct();
        Vendor v = p.getVendor();
        return CertLinkReviewInfo.builder()
                .id(pc.getId())
                .productId(p.getId())
                .productName(p.getName())
                .productImageUrl(p.getPrimaryImageUrl())
                .categoryName(p.getCategory() != null ? p.getCategory().getName() : null)
                .vendorId(v != null ? v.getId() : null)
                .vendorName(v != null ? v.getName() : null)
                .certification(toCertInfo(pc.getVendorCertification()))
                .scopeItem(pc.getScopeItem())
                .status(pc.getStatus())
                .rejectionReason(pc.getRejectionReason())
                .createdAt(pc.getCreatedAt())
                .reviewedAt(pc.getReviewedAt())
                .build();
    }
}
