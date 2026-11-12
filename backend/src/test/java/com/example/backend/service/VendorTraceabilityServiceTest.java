package com.example.backend.service;

import com.example.backend.dto.traceability.TraceabilityDtos.FarmingLogRequest;
import com.example.backend.dto.traceability.TraceabilityDtos.LogInfo;
import com.example.backend.dto.traceability.TraceabilityDtos.VendorBatchRequest;
import com.example.backend.dto.traceability.TraceabilityDtos.VendorBatchResponse;
import com.example.backend.entity.*;
import com.example.backend.enums.*;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.FarmingLogRepository;
import com.example.backend.repository.ProductBatchRepository;
import com.example.backend.repository.ProductRepository;
import com.example.backend.repository.TraceabilityRecordRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class VendorTraceabilityServiceTest {

    @Mock
    private ProductBatchRepository batchRepository;
    @Mock
    private TraceabilityRecordRepository recordRepository;
    @Mock
    private FarmingLogRepository farmingLogRepository;
    @Mock
    private ProductRepository productRepository;
    @Mock
    private VendorService vendorService;
    @Mock
    private TraceabilityService traceabilityService;

    @InjectMocks
    private VendorTraceabilityService service;

    private Vendor vendor;
    private Product product;
    private ProductBatch batch;
    private ProductBatch otherBatch;

    @BeforeEach
    void setUp() {
        vendor = Vendor.builder().id(3L).name("HTX Rau sạch").status(VendorStatus.APPROVED).build();
        Vendor other = Vendor.builder().id(9L).name("Vườn khác").status(VendorStatus.APPROVED).build();
        product = Product.builder().id(4L).name("Cà chua bi").vendor(vendor).unit(ProductUnit.KG).build();
        Product otherProduct = Product.builder().id(5L).name("Xoài").vendor(other).build();
        batch = ProductBatch.builder().id(20L).product(product).batchCode("LO3-A1")
                .quantity(new BigDecimal("100")).remainingQuantity(new BigDecimal("100"))
                .status(BatchStatus.GROWING).build();
        product.getBatches().add(batch);
        otherBatch = ProductBatch.builder().id(21L).product(otherProduct).batchCode("LO9-B1").build();

        when(vendorService.getApprovedVendor(3L)).thenReturn(vendor);
        when(productRepository.findByIdAndDeletedFalse(4L)).thenReturn(Optional.of(product));
        when(productRepository.findByIdAndDeletedFalse(5L)).thenReturn(Optional.of(otherProduct));
        when(batchRepository.findById(20L)).thenReturn(Optional.of(batch));
        when(batchRepository.findById(21L)).thenReturn(Optional.of(otherBatch));
        when(batchRepository.save(any(ProductBatch.class))).thenAnswer(inv -> {
            ProductBatch b = inv.getArgument(0);
            if (b.getId() == null) b.setId(99L);
            return b;
        });
        when(batchRepository.existsByBatchCode(anyString())).thenReturn(false);
        when(recordRepository.findByBatchId(any())).thenReturn(Optional.empty());
        when(farmingLogRepository.save(any(FarmingLog.class))).thenAnswer(inv -> inv.getArgument(0));
        when(traceabilityService.scanUrl(anyString())).thenAnswer(inv -> "http://localhost:5173/trace/" + inv.getArgument(0));
    }

    private VendorBatchRequest request(Long productId, String code) {
        VendorBatchRequest req = new VendorBatchRequest();
        req.setProductId(productId);
        req.setBatchCode(code);
        return req;
    }

    private FarmingLogRequest logRequest(LocalDate date) {
        FarmingLogRequest req = new FarmingLogRequest();
        req.setActivityDate(date);
        req.setActivityType(FarmingActivityType.WATERING);
        req.setDescription("  Tưới sáng  ");
        return req;
    }

    // ===== Tạo lô =====

    @Test
    void createBatch_blankCode_generatesCodeAndQrRecord_withDefaults() {
        VendorBatchRequest req = request(4L, "  ");
        req.setQuantity(new BigDecimal("50"));

        VendorBatchResponse res = service.createBatch(3L, req);

        String expectedPrefix = "LO3-" + LocalDate.now().format(DateTimeFormatter.ofPattern("yyMMdd")) + "-";
        assertTrue(res.getBatchCode().startsWith(expectedPrefix));
        assertTrue(res.getBatchCode().matches("LO3-\\d{6}-[A-Z0-9]{4}"));
        assertEquals("TRACE-" + res.getBatchCode(), res.getQrCode());
        assertEquals("http://localhost:5173/trace/TRACE-" + res.getBatchCode(), res.getScanUrl());
        assertEquals(BatchStatus.PLANTED, res.getStatus());
        assertEquals(new BigDecimal("50"), res.getRemainingQuantity());
        assertEquals("KG", res.getUnit());
        assertEquals(0L, res.getFarmingLogCount());

        ArgumentCaptor<TraceabilityRecord> record = ArgumentCaptor.forClass(TraceabilityRecord.class);
        verify(recordRepository).save(record.capture());
        assertEquals("TRACE-" + res.getBatchCode(), record.getValue().getQrCode());
    }

    @Test
    void createBatch_normalisesGivenCode() {
        VendorBatchResponse res = service.createBatch(3L, request(4L, " lo-abc-01 "));
        assertEquals("LO-ABC-01", res.getBatchCode());
    }

    @Test
    void createBatch_duplicateCode_rejected() {
        when(batchRepository.existsByBatchCode("LO-DUP")).thenReturn(true);

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> service.createBatch(3L, request(4L, "lo-dup")));
        assertEquals("Mã lô đã tồn tại", ex.getMessage());
        verify(batchRepository, never()).save(any());
    }

    @Test
    void createBatch_invalidCodeFormat_rejected() {
        assertThrows(IllegalArgumentException.class, () -> service.createBatch(3L, request(4L, "lô 1")));
    }

    @Test
    void createBatch_otherVendorsProduct_notFound() {
        assertThrows(ResourceNotFoundException.class, () -> service.createBatch(3L, request(5L, null)));
        verify(batchRepository, never()).save(any());
    }

    @Test
    void createBatch_dateOrderInvalid_rejected() {
        VendorBatchRequest req = request(4L, null);
        req.setProductionDate(LocalDate.of(2026, 5, 10));
        req.setHarvestDate(LocalDate.of(2026, 5, 1));
        assertThrows(IllegalArgumentException.class, () -> service.createBatch(3L, req));

        VendorBatchRequest req2 = request(4L, null);
        req2.setHarvestDate(LocalDate.of(2026, 5, 10));
        req2.setExpiryDate(LocalDate.of(2026, 5, 9));
        assertThrows(IllegalArgumentException.class, () -> service.createBatch(3L, req2));

        verify(batchRepository, never()).save(any());
    }

    @Test
    void createBatch_remainingGreaterThanQuantity_rejected() {
        VendorBatchRequest req = request(4L, null);
        req.setQuantity(new BigDecimal("10"));
        req.setRemainingQuantity(new BigDecimal("10.5"));
        assertThrows(IllegalArgumentException.class, () -> service.createBatch(3L, req));
    }

    // ===== Quyền sở hữu =====

    @Test
    void otherVendorsBatch_isNotFound_forAllOperations() {
        assertThrows(ResourceNotFoundException.class, () -> service.getBatch(3L, 21L));
        assertThrows(ResourceNotFoundException.class, () -> service.updateBatch(3L, 21L, request(5L, "LO9-B1")));
        assertThrows(ResourceNotFoundException.class, () -> service.deleteBatch(3L, 21L));
        assertThrows(ResourceNotFoundException.class, () -> service.listLogs(3L, 21L));
        assertThrows(ResourceNotFoundException.class,
                () -> service.addLog(3L, 21L, logRequest(LocalDate.now())));
    }

    @Test
    void batchOfDeletedProduct_isNotFound() {
        product.setDeleted(true);
        assertThrows(ResourceNotFoundException.class, () -> service.getBatch(3L, 20L));
    }

    @Test
    void otherVendorsLog_isNotFound() {
        FarmingLog log = FarmingLog.builder().id(50L).batch(otherBatch)
                .activityDate(LocalDate.now()).activityType(FarmingActivityType.SOWING).build();
        when(farmingLogRepository.findById(50L)).thenReturn(Optional.of(log));

        assertThrows(ResourceNotFoundException.class,
                () -> service.updateLog(3L, 50L, logRequest(LocalDate.now())));
        assertThrows(ResourceNotFoundException.class, () -> service.deleteLog(3L, 50L));
        verify(farmingLogRepository, never()).delete(any());
    }

    // ===== Cập nhật lô =====

    @Test
    void updateBatch_changeBatchCode_rejected() {
        assertThrows(IllegalArgumentException.class, () -> service.updateBatch(3L, 20L, request(4L, "LO3-NEW")));
        verify(batchRepository, never()).save(any());
    }

    @Test
    void updateBatch_changeProduct_rejected() {
        assertThrows(IllegalArgumentException.class, () -> service.updateBatch(3L, 20L, request(6L, "LO3-A1")));
        verify(batchRepository, never()).save(any());
    }

    @Test
    void updateBatch_sameCodeDifferentCase_updatesFields() {
        VendorBatchRequest req = request(4L, "lo3-a1");
        req.setQuantity(new BigDecimal("80"));
        req.setRemainingQuantity(new BigDecimal("30"));
        req.setStatus(BatchStatus.HARVESTED);
        req.setHarvestDate(LocalDate.of(2026, 10, 1));
        when(farmingLogRepository.countByBatchId(20L)).thenReturn(2L);

        VendorBatchResponse res = service.updateBatch(3L, 20L, req);

        assertEquals(new BigDecimal("30"), res.getRemainingQuantity());
        assertEquals(BatchStatus.HARVESTED, res.getStatus());
        assertEquals(2L, res.getFarmingLogCount());
    }

    @Test
    void updateBatch_remainingGreaterThanQuantity_rejected() {
        VendorBatchRequest req = request(4L, "LO3-A1");
        req.setQuantity(new BigDecimal("5"));
        req.setRemainingQuantity(new BigDecimal("6"));
        assertThrows(IllegalArgumentException.class, () -> service.updateBatch(3L, 20L, req));
    }

    // ===== Xóa lô =====

    @Test
    void deleteBatch_withLogs_rejected() {
        when(farmingLogRepository.countByBatchId(20L)).thenReturn(1L);

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> service.deleteBatch(3L, 20L));
        assertEquals("Lô đã có nhật ký canh tác, không thể xóa", ex.getMessage());
        verify(batchRepository, never()).delete(any());
        verify(recordRepository, never()).deleteByBatchId(any());
    }

    @Test
    void deleteBatch_withoutLogs_deletesRecordAndBatch() {
        when(farmingLogRepository.countByBatchId(20L)).thenReturn(0L);

        service.deleteBatch(3L, 20L);

        verify(recordRepository).deleteByBatchId(20L);
        verify(batchRepository).delete(batch);
        assertFalse(product.getBatches().contains(batch));
    }

    // ===== Nhật ký canh tác =====

    @Test
    void addLog_futureDate_rejected() {
        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> service.addLog(3L, 20L, logRequest(LocalDate.now().plusDays(1))));
        assertEquals("Ngày thực hiện không được ở tương lai", ex.getMessage());
        verify(farmingLogRepository, never()).save(any());
    }

    @Test
    void updateLog_futureDate_rejected() {
        FarmingLog log = FarmingLog.builder().id(51L).batch(batch)
                .activityDate(LocalDate.now()).activityType(FarmingActivityType.SOWING).build();
        when(farmingLogRepository.findById(51L)).thenReturn(Optional.of(log));

        assertThrows(IllegalArgumentException.class,
                () -> service.updateLog(3L, 51L, logRequest(LocalDate.now().plusDays(2))));
        verify(farmingLogRepository, never()).save(any());
    }

    @Test
    void addLog_today_ok() {
        LogInfo info = service.addLog(3L, 20L, logRequest(LocalDate.now()));
        assertEquals(FarmingActivityType.WATERING, info.getActivityType());
        assertEquals("Tưới nước", info.getActivityLabel());
        assertEquals("Tưới sáng", info.getDescription());
    }
}
