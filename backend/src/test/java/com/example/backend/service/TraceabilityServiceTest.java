package com.example.backend.service;

import com.example.backend.dto.traceability.TraceabilityDtos.BatchRequest;
import com.example.backend.dto.traceability.TraceabilityDtos.BatchSummary;
import com.example.backend.dto.traceability.TraceabilityDtos.TraceResponse;
import com.example.backend.entity.*;
import com.example.backend.enums.BatchStatus;
import com.example.backend.enums.Certification;
import com.example.backend.enums.CertificationStatus;
import com.example.backend.enums.FarmingActivityType;
import com.example.backend.enums.ProductCertificationStatus;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.mapper.CertificationMapper;
import com.example.backend.repository.*;
import com.google.zxing.BinaryBitmap;
import com.google.zxing.MultiFormatReader;
import com.google.zxing.client.j2se.BufferedImageLuminanceSource;
import com.google.zxing.common.HybridBinarizer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import javax.imageio.ImageIO;
import java.io.ByteArrayInputStream;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TraceabilityServiceTest {

    @Mock
    private ProductBatchRepository batchRepository;
    @Mock
    private TraceabilityRecordRepository recordRepository;
    @Mock
    private FarmingLogRepository farmingLogRepository;
    @Mock
    private ProductRepository productRepository;
    @Mock
    private VendorRepository vendorRepository;
    @Mock
    private VendorCertificationRepository vendorCertificationRepository;
    @Spy
    private CertificationMapper certificationMapper = new CertificationMapper();

    @InjectMocks
    private TraceabilityService service;

    private Vendor vendor;
    private Product product;
    private ProductBatch batch;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(service, "frontendUrl", "https://nongsan.example.vn/");
        vendor = Vendor.builder().id(3L).name("HTX Rau sạch Đà Lạt").province("Lâm Đồng").build();
        product = Product.builder().id(4L).name("Cà chua bi").vendor(vendor).region("Lâm Đồng").build();
        VendorCertification cert = VendorCertification.builder().id(10L).vendor(vendor)
                .certificationType(Certification.VIETGAP).certificateCode("VG-LD-2025-0141")
                .status(CertificationStatus.APPROVED).build();
        product.addCertification(ProductCertification.builder().vendorCertification(cert)
                .status(ProductCertificationStatus.APPROVED).build());
        batch = ProductBatch.builder().id(37L).product(product).batchCode("LOT-CACHUABI")
                .harvestDate(LocalDate.of(2026, 10, 9)).status(BatchStatus.IN_STOCK).build();
    }

    @Test
    void trace_byQrCodeReturnsFullChain() {
        TraceabilityRecord record = TraceabilityRecord.builder().batch(batch).qrCode("TRACE-LOT-CACHUABI").build();
        when(recordRepository.findByQrCode("TRACE-LOT-CACHUABI")).thenReturn(Optional.of(record));
        when(farmingLogRepository.findByBatchIdOrderByActivityDateAsc(37L)).thenReturn(List.of(
                FarmingLog.builder().id(1L).batch(batch).activityDate(LocalDate.of(2026, 7, 8))
                        .activityType(FarmingActivityType.SOWING).description("Gieo hạt").build()));

        TraceResponse res = service.trace("TRACE-LOT-CACHUABI");

        assertEquals("TRACE-LOT-CACHUABI", res.getQrCode());
        assertEquals("https://nongsan.example.vn/trace/TRACE-LOT-CACHUABI", res.getScanUrl());
        assertEquals("HTX Rau sạch Đà Lạt", res.getFarm().getName());
        assertEquals("Gieo trồng", res.getFarmingLogs().get(0).getActivityLabel());
        assertEquals("VG-LD-2025-0141", res.getCertifications().get(0).getCertificateCode());
        assertEquals("LOT-CACHUABI", res.getBatch().getBatchCode());
    }

    @Test
    void trace_hidesCertificationsNotVerifiedForProduct() {
        VendorCertification organic = VendorCertification.builder().id(11L).vendor(vendor)
                .certificationType(Certification.ORGANIC).certificateCode("ORG-1")
                .status(CertificationStatus.APPROVED).build();
        VendorCertification revoked = VendorCertification.builder().id(12L).vendor(vendor)
                .certificationType(Certification.OCOP).certificateCode("OCOP-1")
                .status(CertificationStatus.REJECTED).build();
        // Liên kết chờ xác minh + liên kết đã xác minh nhưng giấy bị hủy duyệt: đều không hiển thị
        product.addCertification(ProductCertification.builder().vendorCertification(organic)
                .status(ProductCertificationStatus.PENDING).build());
        product.addCertification(ProductCertification.builder().vendorCertification(revoked)
                .status(ProductCertificationStatus.APPROVED).build());
        TraceabilityRecord record = TraceabilityRecord.builder().batch(batch).qrCode("TRACE-LOT-CACHUABI").build();
        when(recordRepository.findByQrCode("TRACE-LOT-CACHUABI")).thenReturn(Optional.of(record));
        when(farmingLogRepository.findByBatchIdOrderByActivityDateAsc(37L)).thenReturn(List.of());

        TraceResponse res = service.trace("TRACE-LOT-CACHUABI");

        assertEquals(1, res.getCertifications().size());
        assertEquals("VG-LD-2025-0141", res.getCertifications().get(0).getCertificateCode());
    }

    @Test
    void trace_fallsBackToBatchCode() {
        when(recordRepository.findByQrCode("LOT-CACHUABI")).thenReturn(Optional.empty());
        when(batchRepository.findByBatchCode("LOT-CACHUABI")).thenReturn(Optional.of(batch));
        when(recordRepository.findByBatchId(37L)).thenReturn(Optional.empty());
        when(farmingLogRepository.findByBatchIdOrderByActivityDateAsc(37L)).thenReturn(List.of());

        TraceResponse res = service.trace("LOT-CACHUABI");

        assertEquals("TRACE-LOT-CACHUABI", res.getQrCode());
        assertTrue(res.getFarmingLogs().isEmpty());
    }

    @Test
    void trace_unknownCodeIsNotFound() {
        when(recordRepository.findByQrCode("NOPE")).thenReturn(Optional.empty());
        when(batchRepository.findByBatchCode("NOPE")).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.trace("NOPE"));
    }

    @Test
    void trace_deletedProductIsNotFound() {
        product.setDeleted(true);
        when(recordRepository.findByQrCode("TRACE-LOT-CACHUABI"))
                .thenReturn(Optional.of(TraceabilityRecord.builder().batch(batch).qrCode("TRACE-LOT-CACHUABI").build()));

        assertThrows(ResourceNotFoundException.class, () -> service.trace("TRACE-LOT-CACHUABI"));
    }

    @Test
    void qrImage_decodesBackToScanUrl() throws Exception {
        TraceabilityRecord record = TraceabilityRecord.builder().batch(batch).qrCode("TRACE-LOT-CACHUABI").build();
        when(recordRepository.findByQrCode("TRACE-LOT-CACHUABI")).thenReturn(Optional.of(record));
        when(farmingLogRepository.findByBatchIdOrderByActivityDateAsc(37L)).thenReturn(List.of());

        byte[] png = service.qrImage("TRACE-LOT-CACHUABI", 300);

        BinaryBitmap bitmap = new BinaryBitmap(new HybridBinarizer(
                new BufferedImageLuminanceSource(ImageIO.read(new ByteArrayInputStream(png)))));
        String decoded = new MultiFormatReader().decode(bitmap).getText();
        assertEquals("https://nongsan.example.vn/trace/TRACE-LOT-CACHUABI", decoded);
    }

    @Test
    void adminBatches_returnsProductVendorAndQuantities() {
        batch.setProductionDate(LocalDate.of(2026, 8, 1));
        batch.setQuantity(new java.math.BigDecimal("500"));
        batch.setRemainingQuantity(new java.math.BigDecimal("120.5"));
        ProductBatch noRecord = ProductBatch.builder().id(38L).product(product).batchCode("LOT-2")
                .status(BatchStatus.GROWING).build();
        when(batchRepository.findAllWithProductAndVendor()).thenReturn(List.of(batch, noRecord));
        when(recordRepository.findByBatchIdIn(List.of(37L, 38L))).thenReturn(List.of(
                TraceabilityRecord.builder().batch(batch).qrCode("TRACE-LOT-CACHUABI").build()));
        when(farmingLogRepository.countGroupByBatchIds(List.of(37L, 38L)))
                .thenReturn(List.<Object[]>of(new Object[] {37L, 4L}));

        List<BatchSummary> res = service.adminBatches(null);

        assertEquals(2, res.size());
        BatchSummary first = res.get(0);
        assertEquals(4L, first.getProductId());
        assertEquals("Cà chua bi", first.getProductName());
        assertEquals(3L, first.getVendorId());
        assertEquals("HTX Rau sạch Đà Lạt", first.getVendorName());
        assertEquals(LocalDate.of(2026, 8, 1), first.getProductionDate());
        assertEquals(new java.math.BigDecimal("500"), first.getQuantity());
        assertEquals(new java.math.BigDecimal("120.5"), first.getRemainingQuantity());
        assertEquals("TRACE-LOT-CACHUABI", first.getQrCode());
        assertEquals(4L, first.getFarmingLogCount());
        assertEquals("TRACE-LOT-2", res.get(1).getQrCode());
        assertEquals(0L, res.get(1).getFarmingLogCount());
    }

    @Test
    void createBatch_normalizesCodeAndCreatesQrRecord() {
        BatchRequest req = new BatchRequest();
        req.setProductId(4L);
        req.setBatchCode("  lot-moi-01 ");
        req.setQuantity(new java.math.BigDecimal("100"));
        when(productRepository.findByIdAndDeletedFalse(4L)).thenReturn(Optional.of(product));
        when(batchRepository.existsByBatchCode("LOT-MOI-01")).thenReturn(false);
        when(batchRepository.save(any(ProductBatch.class))).thenAnswer(inv -> {
            ProductBatch b = inv.getArgument(0);
            b.setId(99L);
            return b;
        });
        when(recordRepository.findByBatchId(99L)).thenReturn(Optional.empty());

        BatchSummary res = service.createBatch(req);

        ArgumentCaptor<TraceabilityRecord> rec = ArgumentCaptor.forClass(TraceabilityRecord.class);
        verify(recordRepository).save(rec.capture());
        assertEquals("TRACE-LOT-MOI-01", rec.getValue().getQrCode());
        assertEquals("LOT-MOI-01", res.getBatchCode());
        assertEquals(BatchStatus.IN_STOCK, res.getStatus());
    }

    @Test
    void createBatch_rejectsDuplicateCode() {
        BatchRequest req = new BatchRequest();
        req.setProductId(4L);
        req.setBatchCode("lot-cachuabi");
        when(productRepository.findByIdAndDeletedFalse(4L)).thenReturn(Optional.of(product));
        when(batchRepository.existsByBatchCode("LOT-CACHUABI")).thenReturn(true);

        assertThrows(IllegalArgumentException.class, () -> service.createBatch(req));
        verify(batchRepository, never()).save(any());
    }

    @Test
    void updateBatch_cannotChangeBatchCodeAfterQrIssued() {
        BatchRequest req = new BatchRequest();
        req.setProductId(4L);
        req.setBatchCode("LOT-KHAC");
        when(batchRepository.findById(37L)).thenReturn(Optional.of(batch));

        assertThrows(IllegalArgumentException.class, () -> service.updateBatch(37L, req));
        verify(batchRepository, never()).save(any());
    }

    @Test
    void linkProductCertifications_rejectsCertificateOfAnotherVendor() {
        Vendor other = Vendor.builder().id(8L).name("Vườn khác").build();
        VendorCertification foreign = VendorCertification.builder().id(55L).vendor(other)
                .certificationType(Certification.OCOP).certificateCode("OCOP-1").build();
        when(productRepository.findByIdAndDeletedFalse(4L)).thenReturn(Optional.of(product));
        when(vendorCertificationRepository.findAllById(List.of(55L))).thenReturn(List.of(foreign));

        assertThrows(IllegalArgumentException.class, () -> service.linkProductCertifications(4L, List.of(55L)));
    }

    @Test
    void linkProductCertifications_unknownCertificateIsNotFound() {
        when(productRepository.findByIdAndDeletedFalse(4L)).thenReturn(Optional.of(product));
        when(vendorCertificationRepository.findAllById(List.of(1L, 2L))).thenReturn(List.of());

        assertThrows(ResourceNotFoundException.class, () -> service.linkProductCertifications(4L, List.of(1L, 2L)));
    }
}
