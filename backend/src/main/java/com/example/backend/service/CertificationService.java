package com.example.backend.service;

import com.example.backend.config.EvictPublicCaches;
import com.example.backend.dto.certification.CertificationDtos.CertLinkReviewInfo;
import com.example.backend.dto.certification.CertificationDtos.ReviewRequest;
import com.example.backend.dto.certification.CertificationDtos.VendorCertificationRequest;
import com.example.backend.dto.traceability.TraceabilityDtos.CertInfo;
import com.example.backend.entity.ProductCertification;
import com.example.backend.entity.Vendor;
import com.example.backend.entity.VendorCertification;
import com.example.backend.enums.Certification;
import com.example.backend.enums.CertificationStatus;
import com.example.backend.enums.ProductCertificationStatus;
import com.example.backend.enums.UploadType;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.mapper.CertificationMapper;
import com.example.backend.repository.ProductCertificationRepository;
import com.example.backend.repository.VendorCertificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

import static com.example.backend.dto.certification.CertificationDtos.MAX_SCOPE_ITEMS;
import static com.example.backend.dto.certification.CertificationDtos.MAX_SCOPE_ITEM_LENGTH;

/**
 * Luồng chứng nhận 2 bước:
 * 1. Nhà vườn nộp giấy chứng nhận + danh sách sản phẩm ghi trên giấy → admin duyệt giấy.
 * 2. Nhà vườn gắn chứng nhận đã duyệt vào sản phẩm (VendorProductService) → admin xác minh từng liên kết.
 */
@Service
@RequiredArgsConstructor
public class CertificationService {

    private final VendorCertificationRepository certificationRepository;
    private final ProductCertificationRepository productCertificationRepository;
    private final VendorService vendorService;
    private final CloudinaryService cloudinaryService;
    private final CertificationMapper mapper;

    // ===================== Nhà vườn =====================

    @Transactional(readOnly = true)
    public List<CertInfo> myCertifications(Long userId) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        return certificationRepository.findByVendorIdOrderByCreatedAtDesc(vendor.getId()).stream()
                .map(mapper::toCertInfo).toList();
    }

    @Transactional
    public CertInfo create(Long userId, VendorCertificationRequest req) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        VendorCertification cert = VendorCertification.builder().vendor(vendor).build();
        apply(cert, req);
        return mapper.toCertInfo(certificationRepository.save(cert));
    }

    // Chỉ sửa được khi chưa được duyệt; sửa xong luôn quay về chờ duyệt
    @Transactional
    @EvictPublicCaches
    public CertInfo update(Long userId, Long id, VendorCertificationRequest req) {
        VendorCertification cert = findOwnedEditable(userId, id);
        Certification oldType = cert.getCertificationType();
        String oldCode = cert.getCertificateCode();
        Set<String> oldScope = scopeKeys(cert);
        apply(cert, req);
        if (oldType != cert.getCertificationType() || !cert.getCertificateCode().equals(oldCode)
                || !oldScope.equals(scopeKeys(cert))) {
            resetVerifiedLinks(id);
        }
        return mapper.toCertInfo(certificationRepository.save(cert));
    }

    @Transactional
    @EvictPublicCaches
    public void delete(Long userId, Long id) {
        VendorCertification cert = findOwnedEditable(userId, id);
        // Chứng nhận từng được duyệt rồi bị hủy có thể còn liên kết với sản phẩm
        productCertificationRepository.deleteAll(productCertificationRepository.findByVendorCertificationId(id));
        certificationRepository.delete(cert);
    }

    // ===================== Admin: duyệt giấy chứng nhận =====================

    @Transactional(readOnly = true)
    public List<CertInfo> adminList(CertificationStatus status) {
        List<VendorCertification> list = status != null
                ? certificationRepository.findByStatusOrderByCreatedAtAsc(status)
                : certificationRepository.findAllByOrderByCreatedAtDesc();
        return list.stream().map(mapper::toCertInfo).toList();
    }

    // Từ chối / hủy duyệt một giấy đã duyệt sẽ tự ẩn chứng nhận khỏi các sản phẩm (xem ProductCertification#isPubliclyVisible)
    @Transactional
    @EvictPublicCaches
    public CertInfo review(Long id, ReviewRequest req) {
        VendorCertification cert = certificationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy chứng nhận với id: " + id));
        if (Boolean.TRUE.equals(req.getApproved())) {
            if (cert.getExpiryDate() != null && cert.getExpiryDate().isBefore(LocalDate.now())) {
                throw new IllegalStateException("Chứng nhận đã hết hạn, không thể duyệt");
            }
            cert.setStatus(CertificationStatus.APPROVED);
            cert.setRejectionReason(null);
        } else {
            cert.setStatus(CertificationStatus.REJECTED);
            cert.setRejectionReason(requireReason(req));
        }
        return mapper.toCertInfo(certificationRepository.save(cert));
    }

    // ===================== Admin: xác minh chứng nhận của từng sản phẩm =====================

    @Transactional(readOnly = true)
    public List<CertLinkReviewInfo> adminLinks(ProductCertificationStatus status) {
        List<ProductCertification> list = status != null
                ? productCertificationRepository.findByProductDeletedFalseAndStatusOrderByCreatedAtAsc(status)
                : productCertificationRepository.findByProductDeletedFalseOrderByCreatedAtDesc();
        return list.stream().map(mapper::toLinkReview).toList();
    }

    @Transactional
    @EvictPublicCaches
    public CertLinkReviewInfo reviewLink(Long id, ReviewRequest req) {
        ProductCertification link = productCertificationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy liên kết chứng nhận với id: " + id));
        if (link.getProduct().isDeleted()) {
            throw new ResourceNotFoundException("Sản phẩm đã bị xóa");
        }
        if (Boolean.TRUE.equals(req.getApproved())) {
            if (link.getVendorCertification().getStatus() != CertificationStatus.APPROVED) {
                throw new IllegalStateException("Giấy chứng nhận chưa được duyệt, không thể xác minh cho sản phẩm");
            }
            if (link.getVendorCertification().isExpired()) {
                throw new IllegalStateException("Giấy chứng nhận đã hết hạn, không thể xác minh cho sản phẩm");
            }
            link.setStatus(ProductCertificationStatus.APPROVED);
            link.setRejectionReason(null);
        } else {
            link.setStatus(ProductCertificationStatus.REJECTED);
            link.setRejectionReason(requireReason(req));
        }
        link.setReviewedAt(LocalDateTime.now());
        return mapper.toLinkReview(productCertificationRepository.save(link));
    }

    // ===================== Helpers =====================

    private void apply(VendorCertification cert, VendorCertificationRequest req) {
        LocalDate today = LocalDate.now();
        if (req.getIssueDate() != null && req.getIssueDate().isAfter(today)) {
            throw new IllegalArgumentException("Ngày cấp không được ở tương lai");
        }
        if (req.getExpiryDate() != null) {
            if (req.getIssueDate() != null && !req.getExpiryDate().isAfter(req.getIssueDate())) {
                throw new IllegalArgumentException("Ngày hết hạn phải sau ngày cấp");
            }
            if (req.getExpiryDate().isBefore(today)) {
                throw new IllegalArgumentException("Chứng nhận đã hết hạn, không thể nộp");
            }
        }
        // Tài liệu phải là file đã upload lên Cloudinary của hệ thống, đúng thư mục chứng nhận
        if (!cloudinaryService.isValidUrl(req.getDocumentUrl(), UploadType.CERTIFICATION)) {
            throw new IllegalArgumentException("Đường dẫn tài liệu chứng nhận không hợp lệ");
        }

        cert.setCertificationType(req.getCertificationType());
        cert.setCertificateCode(req.getCertificateCode().trim());
        cert.setIssuer(req.getIssuer() != null && !req.getIssuer().isBlank() ? req.getIssuer().trim() : null);
        cert.setIssueDate(req.getIssueDate());
        cert.setExpiryDate(req.getExpiryDate());
        cert.setDocumentUrl(req.getDocumentUrl());
        cert.getScopeItems().clear();
        cert.getScopeItems().addAll(normalizeScope(req.getScopeItems()));
        // Nộp mới / nộp lại đều phải chờ duyệt — nhà vườn không tự đặt trạng thái
        cert.setStatus(CertificationStatus.PENDING);
        cert.setRejectionReason(null);
    }

    // Giấy đã đổi nội dung thì liên kết từng xác minh theo nội dung cũ không còn giá trị: admin phải xác minh lại
    private void resetVerifiedLinks(Long certificationId) {
        for (ProductCertification link : productCertificationRepository.findByVendorCertificationId(certificationId)) {
            if (link.getStatus() == ProductCertificationStatus.APPROVED) {
                link.setStatus(ProductCertificationStatus.PENDING);
                link.setReviewedAt(null);
                productCertificationRepository.save(link);
            }
        }
    }

    // So sánh danh sách sản phẩm trên giấy, không tính thứ tự và hoa thường
    private static Set<String> scopeKeys(VendorCertification cert) {
        Set<String> keys = new HashSet<>();
        cert.getScopeItems().forEach(s -> keys.add(s.toLowerCase(Locale.ROOT)));
        return keys;
    }

    /** Bỏ khoảng trắng thừa, bỏ trùng (không phân biệt hoa thường), giữ thứ tự nhập */
    static List<String> normalizeScope(List<String> items) {
        List<String> result = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        if (items != null) {
            for (String raw : items) {
                if (raw == null) continue;
                String item = raw.trim().replaceAll("\\s+", " ");
                if (item.isEmpty()) continue;
                if (item.length() > MAX_SCOPE_ITEM_LENGTH) {
                    throw new IllegalArgumentException("Mỗi sản phẩm tối đa " + MAX_SCOPE_ITEM_LENGTH + " ký tự");
                }
                if (seen.add(item.toLowerCase(Locale.ROOT))) result.add(item);
            }
        }
        if (result.isEmpty()) {
            throw new IllegalArgumentException("Vui lòng ghi ít nhất 1 sản phẩm có trong giấy chứng nhận");
        }
        if (result.size() > MAX_SCOPE_ITEMS) {
            throw new IllegalArgumentException("Tối đa " + MAX_SCOPE_ITEMS + " sản phẩm");
        }
        return result;
    }

    private VendorCertification findOwnedEditable(Long userId, Long id) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        VendorCertification cert = certificationRepository.findByIdAndVendorId(id, vendor.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy chứng nhận"));
        if (cert.getStatus() != CertificationStatus.PENDING && cert.getStatus() != CertificationStatus.REJECTED) {
            throw new IllegalStateException("Chỉ sửa / xóa được chứng nhận đang chờ duyệt hoặc bị từ chối");
        }
        return cert;
    }

    private static String requireReason(ReviewRequest req) {
        if (req.getReason() == null || req.getReason().isBlank()) {
            throw new IllegalArgumentException("Vui lòng nhập lý do từ chối");
        }
        return req.getReason().trim();
    }
}
