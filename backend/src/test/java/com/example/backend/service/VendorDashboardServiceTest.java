package com.example.backend.service;

import com.example.backend.dto.vendor.VendorDashboardDtos.VendorDashboardResponse;
import com.example.backend.entity.Vendor;
import com.example.backend.enums.*;
import com.example.backend.repository.ProductBatchRepository;
import com.example.backend.repository.ProductCertificationRepository;
import com.example.backend.repository.ProductRepository;
import com.example.backend.repository.VendorCertificationRepository;
import com.example.backend.repository.VendorOrderRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class VendorDashboardServiceTest {

    @Mock
    private VendorService vendorService;
    @Mock
    private VendorOrderRepository vendorOrderRepository;
    @Mock
    private ProductRepository productRepository;
    @Mock
    private VendorCertificationRepository certificationRepository;
    @Mock
    private ProductCertificationRepository productCertificationRepository;
    @Mock
    private ProductBatchRepository batchRepository;

    @InjectMocks
    private VendorDashboardService service;

    @BeforeEach
    void setUp() {
        Vendor vendor = Vendor.builder().id(3L).name("HTX Rau sạch").status(VendorStatus.APPROVED).build();
        when(vendorService.getApprovedVendor(7L)).thenReturn(vendor);
    }

    private static List<Object[]> rows(Object[]... rows) {
        return List.of(rows);
    }

    @Test
    void getDashboard_aggregatesCountsPerGroup() {
        when(vendorOrderRepository.countByStatus(3L)).thenReturn(rows(
                new Object[] { OrderStatus.PENDING, 3L },
                new Object[] { OrderStatus.CONFIRMED, 2L },
                new Object[] { OrderStatus.DELIVERED, 10L }));
        when(productRepository.countByVendorGroupByStatus(3L)).thenReturn(rows(
                new Object[] { ProductStatus.AVAILABLE, 5L },
                new Object[] { ProductStatus.OUT_OF_STOCK, 2L },
                new Object[] { ProductStatus.HIDDEN, 1L }));
        when(certificationRepository.countByVendorGroupByStatus(3L)).thenReturn(rows(
                new Object[] { CertificationStatus.APPROVED, 2L },
                new Object[] { CertificationStatus.PENDING, 1L }));
        when(certificationRepository.countByVendorIdAndStatusAndExpiryDateBetween(eq(3L),
                eq(CertificationStatus.APPROVED), any(), any())).thenReturn(1L);
        when(productCertificationRepository.countByProductVendorIdAndProductDeletedFalseAndStatus(3L,
                ProductCertificationStatus.PENDING)).thenReturn(4L);
        when(batchRepository.countByVendorGroupByStatus(3L)).thenReturn(rows(
                new Object[] { BatchStatus.PLANTED, 1L },
                new Object[] { BatchStatus.GROWING, 2L },
                new Object[] { BatchStatus.IN_STOCK, 6L }));
        when(batchRepository.countByProductVendorIdAndProductDeletedFalseAndStatusInAndExpiryDateBetween(eq(3L),
                any(), any(), any())).thenReturn(2L);

        VendorDashboardResponse res = service.getDashboard(7L);

        assertEquals(15, res.getOrders().getTotal());
        assertEquals(5, res.getOrders().getNeedsAction());
        assertEquals(10L, res.getOrders().getByStatus().get(OrderStatus.DELIVERED));

        assertEquals(8, res.getProducts().getTotal());
        assertEquals(5L, res.getProducts().getByStatus().get(ProductStatus.AVAILABLE));
        assertEquals(2L, res.getProducts().getByStatus().get(ProductStatus.OUT_OF_STOCK));

        assertEquals(3, res.getCertifications().getTotal());
        assertEquals(2L, res.getCertifications().getByStatus().get(CertificationStatus.APPROVED));
        assertEquals(1, res.getCertifications().getExpiringSoon());
        assertEquals(4, res.getCertifications().getPendingProductLinks());

        assertEquals(9, res.getBatches().getTotal());
        assertEquals(3, res.getBatches().getGrowing());
        assertEquals(2, res.getBatches().getExpiringSoon());
    }

    @Test
    void getDashboard_zeroFillsMissingStatuses() {
        when(vendorOrderRepository.countByStatus(3L)).thenReturn(rows(new Object[] { OrderStatus.SHIPPING, 1L }));
        when(productRepository.countByVendorGroupByStatus(3L)).thenReturn(List.of());
        when(certificationRepository.countByVendorGroupByStatus(3L)).thenReturn(List.of());
        when(batchRepository.countByVendorGroupByStatus(3L)).thenReturn(List.of());

        VendorDashboardResponse res = service.getDashboard(7L);

        // Map luôn đủ mọi trạng thái, giá trị 0 cho trạng thái không có dòng nào
        assertEquals(OrderStatus.values().length, res.getOrders().getByStatus().size());
        assertEquals(0L, res.getOrders().getByStatus().get(OrderStatus.PENDING));
        assertEquals(1L, res.getOrders().getByStatus().get(OrderStatus.SHIPPING));
        assertEquals(0, res.getOrders().getNeedsAction());

        assertEquals(ProductStatus.values().length, res.getProducts().getByStatus().size());
        assertTrue(res.getProducts().getByStatus().values().stream().allMatch(v -> v == 0L));
        assertEquals(0, res.getProducts().getTotal());

        assertEquals(CertificationStatus.values().length, res.getCertifications().getByStatus().size());
        assertEquals(0, res.getCertifications().getExpiringSoon());
        assertEquals(0, res.getCertifications().getPendingProductLinks());

        assertEquals(BatchStatus.values().length, res.getBatches().getByStatus().size());
        assertEquals(0, res.getBatches().getGrowing());
        assertEquals(0, res.getBatches().getExpiringSoon());
    }

    @SuppressWarnings("unchecked")
    @Test
    void getDashboard_usesExpiryWindowsAndInStockStatuses() {
        when(vendorOrderRepository.countByStatus(3L)).thenReturn(List.of());
        when(productRepository.countByVendorGroupByStatus(3L)).thenReturn(List.of());
        when(certificationRepository.countByVendorGroupByStatus(3L)).thenReturn(List.of());
        when(batchRepository.countByVendorGroupByStatus(3L)).thenReturn(List.of());
        LocalDate today = LocalDate.now();

        service.getDashboard(7L);

        verify(certificationRepository).countByVendorIdAndStatusAndExpiryDateBetween(3L,
                CertificationStatus.APPROVED, today, today.plusDays(30));
        org.mockito.ArgumentCaptor<Collection<BatchStatus>> statuses =
                org.mockito.ArgumentCaptor.forClass(Collection.class);
        verify(batchRepository).countByProductVendorIdAndProductDeletedFalseAndStatusInAndExpiryDateBetween(eq(3L),
                statuses.capture(), eq(today), eq(today.plusDays(7)));
        assertEquals(Set.of(BatchStatus.IN_STOCK, BatchStatus.HARVESTED), Set.copyOf(statuses.getValue()));
    }

    @Test
    void getDashboard_rejectsUnapprovedVendor() {
        when(vendorService.getApprovedVendor(9L))
                .thenThrow(new IllegalStateException("Gian hàng chưa được duyệt hoặc đã bị khóa"));

        assertThrows(IllegalStateException.class, () -> service.getDashboard(9L));
        verify(vendorOrderRepository, never()).countByStatus(anyLong());
    }
}
