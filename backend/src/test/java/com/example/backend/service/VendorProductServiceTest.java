package com.example.backend.service;

import com.example.backend.dto.certification.CertificationDtos.CertLinkRequest;
import com.example.backend.dto.product.ProductVariantDtos.VariantRequest;
import com.example.backend.dto.product.VendorProductRequest;
import com.example.backend.entity.*;
import com.example.backend.enums.*;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.mapper.ProductMapper;
import com.example.backend.repository.ProductRepository;
import com.example.backend.repository.VendorCertificationRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class VendorProductServiceTest {

    @Mock
    private ProductRepository productRepository;
    @Mock
    private VendorCertificationRepository certificationRepository;
    @Mock
    private ProductService productService;
    @Mock
    private VendorService vendorService;
    @Mock
    private CloudinaryService cloudinaryService;
    @Mock
    private ProductMapper productMapper;

    @InjectMocks
    private VendorProductService service;

    private Vendor vendor;
    private VendorCertification vietgap;
    private Product product;

    @BeforeEach
    void setUp() {
        vendor = Vendor.builder().id(3L).name("HTX Rau sạch").status(VendorStatus.APPROVED).build();
        vietgap = VendorCertification.builder().id(10L).vendor(vendor)
                .certificationType(Certification.VIETGAP).certificateCode("VG-1")
                .status(CertificationStatus.APPROVED).expiryDate(LocalDate.now().plusYears(1))
                .scopeItems(new ArrayList<>(List.of("Cà chua", "Xà lách"))).build();
        product = Product.builder().id(4L).name("Cà chua bi").vendor(vendor).build();
        product.addMedia(ProductMedia.builder().url("https://images.unsplash.com/old.jpg")
                .mediaType(MediaType.IMAGE).isPrimary(true).displayOrder(0).build());
        product.addCertification(ProductCertification.builder().id(1L).vendorCertification(vietgap)
                .scopeItem("Cà chua").status(ProductCertificationStatus.APPROVED).build());

        when(vendorService.getApprovedVendor(3L)).thenReturn(vendor);
        when(productRepository.findByIdAndDeletedFalse(4L)).thenReturn(Optional.of(product));
        when(certificationRepository.findAllById(any())).thenReturn(List.of(vietgap));
        when(productService.updateEntity(eq(product), any())).thenReturn(product);
        when(productRepository.save(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));
        when(cloudinaryService.isValidUrl(anyString(), eq(UploadType.PRODUCT_IMAGE))).thenReturn(false);
    }

    private VendorProductRequest request(CertLinkRequest... links) {
        VendorProductRequest req = new VendorProductRequest();
        req.setName("Cà chua bi");
        req.setCategoryId(1L);
        req.setPrice(new BigDecimal("60000"));
        req.setUnit(ProductUnit.KG);
        req.setImageUrls(List.of("https://images.unsplash.com/old.jpg"));
        req.setCertificationLinks(List.of(links));
        return req;
    }

    private ProductCertification onlyLink() {
        assertEquals(1, product.getProductCertifications().size());
        return product.getProductCertifications().get(0);
    }

    @Test
    void update_sameCertificateLine_keepsVerification() {
        service.update(3L, 4L, request(new CertLinkRequest(10L, "  cà   chua ")));

        assertEquals(ProductCertificationStatus.APPROVED, onlyLink().getStatus());
        assertEquals("Cà chua", onlyLink().getScopeItem());
    }

    @Test
    void update_changedCertificateLine_needsVerificationAgain() {
        service.update(3L, 4L, request(new CertLinkRequest(10L, "Xà lách")));

        assertEquals(ProductCertificationStatus.PENDING, onlyLink().getStatus());
        assertEquals("Xà lách", onlyLink().getScopeItem());
    }

    @Test
    void update_lineNotOnCertificate_isRejected() {
        assertThrows(IllegalArgumentException.class,
                () -> service.update(3L, 4L, request(new CertLinkRequest(10L, "Dâu tây"))));
        verify(productService, never()).updateEntity(any(), any());
    }

    @Test
    void update_unapprovedCertificate_isRejected() {
        vietgap.setStatus(CertificationStatus.PENDING);

        assertThrows(IllegalArgumentException.class,
                () -> service.update(3L, 4L, request(new CertLinkRequest(10L, "Cà chua"))));
    }

    @Test
    void update_certificateOfAnotherVendor_isNotFound() {
        vietgap.setVendor(Vendor.builder().id(99L).build());

        assertThrows(ResourceNotFoundException.class,
                () -> service.update(3L, 4L, request(new CertLinkRequest(10L, "Cà chua"))));
    }

    @Test
    void update_untickedCertificate_removesLink() {
        service.update(3L, 4L, request());

        assertTrue(product.getProductCertifications().isEmpty());
    }

    @Test
    void update_productOfAnotherVendor_isNotFound() {
        product.setVendor(Vendor.builder().id(99L).build());

        assertThrows(ResourceNotFoundException.class, () -> service.update(3L, 4L, request()));
    }

    // ===== Phân loại =====

    private ProductVariant existingVariant(long id, String name, String price) {
        ProductVariant v = ProductVariant.builder().id(id).product(product).name(name)
                .price(new BigDecimal(price)).build();
        product.getVariants().add(v);
        return v;
    }

    private static VariantRequest variant(Long id, String name, String price, String originalPrice) {
        return new VariantRequest(id, name, new BigDecimal(price),
                originalPrice == null ? null : new BigDecimal(originalPrice), null);
    }

    @Test
    void update_variants_addUpdateAndSoftDelete_priceIsCheapestVariant() {
        ProductVariant box = existingVariant(1L, "Hộp 500g", "35000");
        ProductVariant crate = existingVariant(2L, "Thùng 5kg", "300000");
        VendorProductRequest req = request();
        req.setVariants(List.of(
                variant(1L, "  Hộp   500g ", "38000", "45000"),
                variant(null, "Túi 1kg", "72000", null)));

        service.update(3L, 4L, req);

        assertEquals("Hộp 500g", box.getName());
        assertEquals(new BigDecimal("38000"), box.getPrice());
        assertEquals(new BigDecimal("45000"), box.getOriginalPrice());
        assertTrue(crate.isDeleted(), "Phân loại bị bỏ phải xóa mềm để giỏ hàng / đơn cũ không lỗi");
        List<ProductVariant> active = product.getActiveVariants();
        assertEquals(List.of("Hộp 500g", "Túi 1kg"), active.stream().map(ProductVariant::getName).toList());
        assertEquals(new BigDecimal("38000"), product.getPrice());
    }

    // ===== Tồn kho =====

    @Test
    void update_variantStock_isSaved_andNullMeansUnlimited() {
        ProductVariant box = existingVariant(1L, "Hộp 500g", "35000");
        VendorProductRequest req = request();
        VariantRequest boxReq = variant(1L, "Hộp 500g", "35000", null);
        boxReq.setStockQuantity(new BigDecimal("12"));
        req.setVariants(List.of(boxReq, variant(null, "Túi 1kg", "72000", null)));

        service.update(3L, 4L, req);

        assertEquals(new BigDecimal("12"), box.getStockQuantity());
        ProductVariant bag = product.getActiveVariants().get(1);
        assertNull(bag.getStockQuantity());
    }

    @Test
    void update_negativeStock_isRejected() {
        VendorProductRequest req = request();
        req.setStockQuantity(new BigDecimal("-1"));
        assertThrows(IllegalArgumentException.class, () -> service.update(3L, 4L, req));

        VendorProductRequest withVariant = request();
        VariantRequest v = variant(null, "Hộp 500g", "35000", null);
        v.setStockQuantity(new BigDecimal("-0.5"));
        withVariant.setVariants(List.of(v));
        assertThrows(IllegalArgumentException.class, () -> service.update(3L, 4L, withVariant));
        verify(productService, never()).updateEntity(any(), any());
    }

    @Test
    void update_productStock_isPassedToSharedSaveLogic() {
        VendorProductRequest req = request();
        req.setStockQuantity(new BigDecimal("25.5"));

        service.update(3L, 4L, req);

        verify(productService).updateEntity(eq(product),
                argThat(r -> new BigDecimal("25.5").equals(r.getStockQuantity())));
    }

    @Test
    void update_noVariants_softDeletesAllAndKeepsOwnPrice() {
        ProductVariant box = existingVariant(1L, "Hộp 500g", "35000");
        product.setPrice(new BigDecimal("60000"));

        service.update(3L, 4L, request());

        assertTrue(box.isDeleted());
        assertTrue(product.getActiveVariants().isEmpty());
        assertEquals(new BigDecimal("60000"), product.getPrice());
    }

    @Test
    void update_duplicateVariantNames_isRejected() {
        VendorProductRequest req = request();
        req.setVariants(List.of(variant(null, "Hộp 500g", "38000", null), variant(null, "hộp 500G", "40000", null)));

        assertThrows(IllegalArgumentException.class, () -> service.update(3L, 4L, req));
        verify(productService, never()).updateEntity(any(), any());
    }

    @Test
    void update_originalPriceNotAbovePrice_isRejected() {
        VendorProductRequest req = request();
        req.setVariants(List.of(variant(null, "Hộp 500g", "38000", "38000")));

        assertThrows(IllegalArgumentException.class, () -> service.update(3L, 4L, req));
    }

    @Test
    void update_variantIdOfDeletedVariant_isRejected() {
        existingVariant(1L, "Hộp 500g", "35000").setDeleted(true);
        VendorProductRequest req = request();
        req.setVariants(List.of(variant(1L, "Hộp 500g", "38000", null)));

        assertThrows(IllegalArgumentException.class, () -> service.update(3L, 4L, req));
    }

    @Test
    void update_newImageMustBeUploadedToCloudinary() {
        VendorProductRequest req = request();
        req.setImageUrls(List.of("https://images.unsplash.com/old.jpg", "https://evil.example.com/x.jpg"));

        assertThrows(IllegalArgumentException.class, () -> service.update(3L, 4L, req));
    }
}
