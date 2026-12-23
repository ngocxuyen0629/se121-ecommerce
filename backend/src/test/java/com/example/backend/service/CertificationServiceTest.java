package com.example.backend.service;

import com.example.backend.dto.certification.CertificationDtos.ReviewRequest;
import com.example.backend.dto.certification.CertificationDtos.VendorCertificationRequest;
import com.example.backend.entity.*;
import com.example.backend.enums.*;
import com.example.backend.mapper.CertificationMapper;
import com.example.backend.repository.ProductCertificationRepository;
import com.example.backend.repository.VendorCertificationRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class CertificationServiceTest {

    @Mock
    private VendorCertificationRepository certificationRepository;
    @Mock
    private ProductCertificationRepository productCertificationRepository;
    @Mock
    private VendorService vendorService;
    @Mock
    private CloudinaryService cloudinaryService;
    @Spy
    private CertificationMapper mapper = new CertificationMapper();

    @InjectMocks
    private CertificationService service;

    private Vendor vendor;

    @BeforeEach
    void setUp() {
        vendor = Vendor.builder().id(3L).name("HTX Rau sạch").status(VendorStatus.APPROVED).build();
        when(vendorService.getApprovedVendor(3L)).thenReturn(vendor);
        when(cloudinaryService.isValidUrl(anyString(), eq(UploadType.CERTIFICATION))).thenReturn(true);
        when(certificationRepository.save(any(VendorCertification.class))).thenAnswer(inv -> inv.getArgument(0));
        when(productCertificationRepository.save(any(ProductCertification.class)))
                .thenAnswer(inv -> inv.getArgument(0));
    }

    private VendorCertificationRequest request(List<String> scope) {
        VendorCertificationRequest req = new VendorCertificationRequest();
        req.setCertificationType(Certification.VIETGAP);
        req.setCertificateCode(" VG-1 ");
        req.setDocumentUrl("https://res.cloudinary.com/demo/x.pdf");
        req.setScopeItems(scope);
        return req;
    }

    private static ReviewRequest review(boolean approved, String reason) {
        ReviewRequest r = new ReviewRequest();
        r.setApproved(approved);
        r.setReason(reason);
        return r;
    }

    @Test
    void create_alwaysPendingAndNormalizesScope() {
        var res = service.create(3L, request(List.of(" Cà  chua ", "cà chua", "Xà lách")));

        assertEquals(CertificationStatus.PENDING, res.getStatus());
        assertEquals("VG-1", res.getCertificateCode());
        assertEquals(List.of("Cà chua", "Xà lách"), res.getScopeItems());
    }

    @Test
    void create_requiresAtLeastOneScopeItem() {
        assertThrows(IllegalArgumentException.class, () -> service.create(3L, request(List.of("  "))));
    }

    @Test
    void create_rejectsDocumentNotOnOurCloudinary() {
        when(cloudinaryService.isValidUrl(anyString(), eq(UploadType.CERTIFICATION))).thenReturn(false);

        assertThrows(IllegalArgumentException.class, () -> service.create(3L, request(List.of("Cà chua"))));
    }

    @Test
    void update_approvedCertificateIsLocked() {
        VendorCertification approved = VendorCertification.builder().id(10L).vendor(vendor)
                .status(CertificationStatus.APPROVED).scopeItems(new ArrayList<>()).build();
        when(certificationRepository.findByIdAndVendorId(10L, 3L)).thenReturn(Optional.of(approved));

        assertThrows(IllegalStateException.class, () -> service.update(3L, 10L, request(List.of("Cà chua"))));
        verify(certificationRepository, never()).save(any());
    }

    @Test
    void update_rejectedCertificateGoesBackToPending() {
        VendorCertification rejected = VendorCertification.builder().id(10L).vendor(vendor)
                .status(CertificationStatus.REJECTED).rejectionReason("Ảnh mờ")
                .scopeItems(new ArrayList<>(List.of("Cũ"))).build();
        when(certificationRepository.findByIdAndVendorId(10L, 3L)).thenReturn(Optional.of(rejected));

        var res = service.update(3L, 10L, request(List.of("Cà chua")));

        assertEquals(CertificationStatus.PENDING, res.getStatus());
        assertNull(res.getRejectionReason());
        assertEquals(List.of("Cà chua"), res.getScopeItems());
    }

    private ProductCertification linkOfRejectedCert(ProductCertificationStatus status) {
        VendorCertification cert = VendorCertification.builder().id(10L).vendor(vendor)
                .certificationType(Certification.VIETGAP).certificateCode("VG-1")
                .status(CertificationStatus.REJECTED).scopeItems(new ArrayList<>(List.of("Cà chua", "Xà lách"))).build();
        ProductCertification link = ProductCertification.builder().id(1L).vendorCertification(cert)
                .scopeItem("Xà lách").status(status).reviewedAt(LocalDateTime.now()).build();
        when(certificationRepository.findByIdAndVendorId(10L, 3L)).thenReturn(Optional.of(cert));
        when(productCertificationRepository.findByVendorCertificationId(10L)).thenReturn(List.of(link));
        return link;
    }

    @Test
    void update_verifiedContentChanged_linksNeedVerificationAgain() {
        ProductCertification scopeLink = linkOfRejectedCert(ProductCertificationStatus.APPROVED);
        service.update(3L, 10L, request(List.of("Cà chua")));
        assertEquals(ProductCertificationStatus.PENDING, scopeLink.getStatus());
        assertNull(scopeLink.getReviewedAt());

        ProductCertification codeLink = linkOfRejectedCert(ProductCertificationStatus.APPROVED);
        VendorCertificationRequest newCode = request(List.of("Cà chua", "Xà lách"));
        newCode.setCertificateCode("VG-2");
        service.update(3L, 10L, newCode);
        assertEquals(ProductCertificationStatus.PENDING, codeLink.getStatus());

        ProductCertification typeLink = linkOfRejectedCert(ProductCertificationStatus.APPROVED);
        VendorCertificationRequest newType = request(List.of("Cà chua", "Xà lách"));
        newType.setCertificationType(Certification.ORGANIC);
        service.update(3L, 10L, newType);
        assertEquals(ProductCertificationStatus.PENDING, typeLink.getStatus());
    }

    @Test
    void update_onlyDocumentOrOrderChanged_keepsVerifiedLinks() {
        ProductCertification link = linkOfRejectedCert(ProductCertificationStatus.APPROVED);

        service.update(3L, 10L, request(List.of("xà lách", "Cà chua")));

        assertEquals(ProductCertificationStatus.APPROVED, link.getStatus());
        assertNotNull(link.getReviewedAt());
    }

    @Test
    void update_contentChanged_rejectedLinkStaysRejected() {
        ProductCertification link = linkOfRejectedCert(ProductCertificationStatus.REJECTED);

        service.update(3L, 10L, request(List.of("Cà chua")));

        assertEquals(ProductCertificationStatus.REJECTED, link.getStatus());
    }

    @Test
    void review_rejectRequiresReason() {
        VendorCertification cert = VendorCertification.builder().id(10L).vendor(vendor)
                .status(CertificationStatus.PENDING).scopeItems(new ArrayList<>()).build();
        when(certificationRepository.findById(10L)).thenReturn(Optional.of(cert));

        assertThrows(IllegalArgumentException.class, () -> service.review(10L, review(false, " ")));
    }

    @Test
    void review_cannotApproveExpiredCertificate() {
        VendorCertification cert = VendorCertification.builder().id(10L).vendor(vendor)
                .status(CertificationStatus.PENDING).expiryDate(LocalDate.now().minusDays(1))
                .scopeItems(new ArrayList<>()).build();
        when(certificationRepository.findById(10L)).thenReturn(Optional.of(cert));

        assertThrows(IllegalStateException.class, () -> service.review(10L, review(true, null)));
    }

    @Test
    void reviewLink_cannotVerifyWhenCertificateNotApproved() {
        VendorCertification cert = VendorCertification.builder().id(10L).vendor(vendor)
                .status(CertificationStatus.PENDING).scopeItems(new ArrayList<>()).build();
        Product product = Product.builder().id(4L).name("Cà chua bi").vendor(vendor).build();
        ProductCertification link = ProductCertification.builder().id(1L).product(product)
                .vendorCertification(cert).scopeItem("Cà chua").build();
        when(productCertificationRepository.findById(1L)).thenReturn(Optional.of(link));

        assertThrows(IllegalStateException.class, () -> service.reviewLink(1L, review(true, null)));
    }

    @Test
    void reviewLink_cannotVerifyExpiredCertificate() {
        VendorCertification cert = VendorCertification.builder().id(10L).vendor(vendor)
                .status(CertificationStatus.APPROVED).expiryDate(VendorCertification.today().minusDays(1))
                .scopeItems(new ArrayList<>(List.of("Cà chua"))).build();
        Product product = Product.builder().id(4L).name("Cà chua bi").vendor(vendor).build();
        ProductCertification link = ProductCertification.builder().id(1L).product(product)
                .vendorCertification(cert).scopeItem("Cà chua").build();
        when(productCertificationRepository.findById(1L)).thenReturn(Optional.of(link));

        assertThrows(IllegalStateException.class, () -> service.reviewLink(1L, review(true, null)));
        assertEquals(ProductCertificationStatus.PENDING, link.getStatus());

        // Hạn đúng hôm nay thì vẫn còn hiệu lực
        cert.setExpiryDate(VendorCertification.today());
        service.reviewLink(1L, review(true, null));
        assertEquals(ProductCertificationStatus.APPROVED, link.getStatus());
    }

    @Test
    void reviewLink_rejectStoresReason() {
        VendorCertification cert = VendorCertification.builder().id(10L).vendor(vendor)
                .certificationType(Certification.VIETGAP).status(CertificationStatus.APPROVED)
                .scopeItems(new ArrayList<>(List.of("Cà chua"))).build();
        Product product = Product.builder().id(4L).name("Cà chua bi").vendor(vendor).build();
        ProductCertification link = ProductCertification.builder().id(1L).product(product)
                .vendorCertification(cert).scopeItem("Cà chua").build();
        when(productCertificationRepository.findById(1L)).thenReturn(Optional.of(link));

        var res = service.reviewLink(1L, review(false, "Giấy ghi cà chua thường, không phải cà chua bi"));

        assertEquals(ProductCertificationStatus.REJECTED, res.getStatus());
        assertEquals("Giấy ghi cà chua thường, không phải cà chua bi", res.getRejectionReason());
        assertNotNull(link.getReviewedAt());
    }
}
