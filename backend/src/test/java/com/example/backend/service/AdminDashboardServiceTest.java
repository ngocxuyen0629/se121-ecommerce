package com.example.backend.service;

import com.example.backend.dto.admin.AdminDashboardDtos.AdminDashboardResponse;
import com.example.backend.dto.admin.AdminDashboardDtos.SeriesPoint;
import com.example.backend.dto.vendor.VendorRevenueDtos.GroupBy;
import com.example.backend.enums.CertificationStatus;
import com.example.backend.enums.OrderStatus;
import com.example.backend.enums.ProductCertificationStatus;
import com.example.backend.enums.ProductStatus;
import com.example.backend.enums.Role;
import com.example.backend.enums.VendorStatus;
import com.example.backend.repository.OrderItemRepository;
import com.example.backend.repository.OrderRepository;
import com.example.backend.repository.ProductCertificationRepository;
import com.example.backend.repository.ProductRepository;
import com.example.backend.repository.UserRepository;
import com.example.backend.repository.VendorCertificationRepository;
import com.example.backend.repository.VendorOrderRepository;
import com.example.backend.repository.VendorRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminDashboardServiceTest {

    @Mock
    private VendorOrderRepository vendorOrderRepository;
    @Mock
    private OrderRepository orderRepository;
    @Mock
    private OrderItemRepository orderItemRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private VendorRepository vendorRepository;
    @Mock
    private VendorCertificationRepository certificationRepository;
    @Mock
    private ProductCertificationRepository productCertificationRepository;
    @Mock
    private ProductRepository productRepository;

    @InjectMocks
    private AdminDashboardService service;

    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    @BeforeEach
    void setUp() {
        service.setClock(Clock.fixed(LocalDate.of(2026, 11, 13).atStartOfDay(ZONE).toInstant(), ZONE));
        // Mặc định mọi truy vấn rỗng; từng test ghi đè phần cần kiểm tra
        lenient().when(vendorOrderRepository.sumDeliveredAll(any(), any())).thenReturn(List.of());
        lenient().when(vendorOrderRepository.findDeliveredRevenueRowsAll(any(), any())).thenReturn(List.of());
        lenient().when(vendorOrderRepository.findTopVendors(any(), any(), any(Pageable.class))).thenReturn(List.of());
        lenient().when(orderRepository.countCreatedAndCancelled(any(), any())).thenReturn(List.of());
        lenient().when(orderRepository.findCreatedAtBetween(any(), any())).thenReturn(List.of());
        lenient().when(orderRepository.countGroupByStatus()).thenReturn(List.of());
        lenient().when(orderItemRepository.sumRevenueByCategory(any(), any())).thenReturn(List.of());
        lenient().when(orderItemRepository.findTopProductsAll(any(), any(), any(Pageable.class))).thenReturn(List.of());
        lenient().when(productRepository.countGroupByStatus()).thenReturn(List.of());
    }

    private static LocalDateTime at(int y, int m, int d) {
        return LocalDate.of(y, m, d).atStartOfDay();
    }

    private static List<Object[]> rows(Object[]... r) {
        return List.of(r);
    }

    @Test
    void defaultRangeIsLastSevenDaysWithZeroFilledDailySeries() {
        when(vendorOrderRepository.findDeliveredRevenueRowsAll(at(2026, 11, 7), at(2026, 11, 14))).thenReturn(rows(
                new Object[] { at(2026, 11, 8).plusHours(10), new BigDecimal("150000") },
                new Object[] { at(2026, 11, 8).plusHours(15), new BigDecimal("50000") },
                new Object[] { at(2026, 11, 13).plusHours(23), new BigDecimal("80000") }));
        when(orderRepository.findCreatedAtBetween(at(2026, 11, 7), at(2026, 11, 14))).thenReturn(List.of(
                at(2026, 11, 7).plusHours(1), at(2026, 11, 13).plusHours(2), at(2026, 11, 13).plusHours(3)));

        AdminDashboardResponse r = service.getDashboard(null, null);

        assertEquals(LocalDate.of(2026, 11, 7), r.getFrom());
        assertEquals(LocalDate.of(2026, 11, 13), r.getTo());
        assertEquals(LocalDate.of(2026, 10, 31), r.getPreviousFrom());
        assertEquals(LocalDate.of(2026, 11, 6), r.getPreviousTo());
        assertEquals(GroupBy.DAY, r.getGroupBy());

        List<SeriesPoint> s = r.getSeries();
        assertEquals(7, s.size());
        assertEquals("2026-11-07", s.get(0).getPeriod());
        assertEquals(1, s.get(0).getNewOrders());
        assertEquals(0, s.get(0).getRevenue().signum());
        assertEquals(0, new BigDecimal("200000").compareTo(s.get(1).getRevenue()));
        assertEquals(2, s.get(1).getDeliveredOrders());
        assertEquals(0, new BigDecimal("80000").compareTo(s.get(6).getRevenue()));
        assertEquals(2, s.get(6).getNewOrders());
    }

    @Test
    void kpisCompareWithPreviousPeriod() {
        LocalDate from = LocalDate.of(2026, 11, 1);
        LocalDate to = LocalDate.of(2026, 11, 10);
        // Kỳ này: 4 đơn giao, tiền hàng 1.300.000, voucher 100.000; kỳ trước (22/10–31/10): 2 đơn, 800.000
        when(vendorOrderRepository.sumDeliveredAll(at(2026, 11, 1), at(2026, 11, 11))).thenReturn(rows(
                new Object[] { 4L, new BigDecimal("1300000"), new BigDecimal("100000") }));
        when(vendorOrderRepository.sumDeliveredAll(at(2026, 10, 22), at(2026, 11, 1))).thenReturn(rows(
                new Object[] { 2L, new BigDecimal("800000"), BigDecimal.ZERO }));
        when(orderRepository.countCreatedAndCancelled(at(2026, 11, 1), at(2026, 11, 11))).thenReturn(rows(
                new Object[] { 8L, 2L }));
        when(orderRepository.countCreatedAndCancelled(at(2026, 10, 22), at(2026, 11, 1))).thenReturn(rows(
                new Object[] { 4L, 0L }));
        when(userRepository.countByRoleCreatedBetween(Role.CUSTOMER, at(2026, 11, 1), at(2026, 11, 11))).thenReturn(3L);
        when(userRepository.countByRoleCreatedBetween(Role.CUSTOMER, at(2026, 10, 22), at(2026, 11, 1))).thenReturn(0L);

        var k = service.getDashboard(from, to).getKpis();

        assertEquals(0, new BigDecimal("1200000").compareTo(k.getRevenue()));
        assertEquals(50.0, k.getRevenueChange());
        assertEquals(4, k.getDeliveredOrders());
        assertEquals(0, new BigDecimal("300000").compareTo(k.getAverageOrderValue()));
        assertEquals(-25.0, k.getAverageOrderValueChange());
        assertEquals(8, k.getNewOrders());
        assertEquals(100.0, k.getNewOrdersChange());
        assertEquals(25.0, k.getCancellationRate());
        assertEquals(3, k.getNewCustomers());
        // Kỳ trước bằng 0 thì không so sánh được
        assertNull(k.getNewCustomersChange());
    }

    @Test
    void emptyPeriodHasZeroValuesAndNoCancellationRate() {
        var k = service.getDashboard(LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 7)).getKpis();

        assertEquals(0, k.getRevenue().signum());
        assertEquals(0, k.getAverageOrderValue().signum());
        assertNull(k.getRevenueChange());
        assertNull(k.getCancellationRate());
    }

    @Test
    void longRangesAreGroupedByMonth() {
        AdminDashboardResponse r = service.getDashboard(LocalDate.of(2026, 1, 15), LocalDate.of(2026, 6, 2));

        assertEquals(GroupBy.MONTH, r.getGroupBy());
        assertEquals(List.of("2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06"),
                r.getSeries().stream().map(SeriesPoint::getPeriod).toList());
    }

    @Test
    void sixtyTwoDaysStillGroupedByDay() {
        AdminDashboardResponse r = service.getDashboard(LocalDate.of(2026, 9, 13), LocalDate.of(2026, 11, 13));
        assertEquals(GroupBy.DAY, r.getGroupBy());
        assertEquals(62, r.getSeries().size());
    }

    @Test
    void categorySharesAndTopListsAreMapped() {
        when(orderItemRepository.sumRevenueByCategory(any(), any())).thenReturn(rows(
                new Object[] { 1L, "Rau củ", new BigDecimal("300000") },
                new Object[] { 2L, "Trái cây", new BigDecimal("100000") }));
        when(vendorOrderRepository.findTopVendors(any(), any(), any(Pageable.class))).thenReturn(rows(
                new Object[] { 9L, "HTX Ka Đô", 3L, new BigDecimal("500000") },
                new Object[] { null, null, 1L, new BigDecimal("20000") }));
        when(orderItemRepository.findTopProductsAll(any(), any(), any(Pageable.class))).thenReturn(rows(
                new Object[] { 7L, "Xoài cát", "https://img/x.jpg", "HTX Ka Đô", new BigDecimal("12.00"),
                        new BigDecimal("960000") }));

        AdminDashboardResponse r = service.getDashboard(LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 7));

        assertEquals(75.0, r.getCategories().get(0).getPercent());
        assertEquals(25.0, r.getCategories().get(1).getPercent());
        assertEquals("HTX Ka Đô", r.getTopVendors().get(0).getVendorName());
        assertNull(r.getTopVendors().get(1).getVendorId());
        assertEquals("Sàn tự bán", r.getTopVendors().get(1).getVendorName());
        assertEquals("HTX Ka Đô", r.getTopProducts().get(0).getVendorName());
        assertEquals(0, new BigDecimal("960000").compareTo(r.getTopProducts().get(0).getRevenue()));
    }

    @Test
    void snapshotCountsActionableItems() {
        when(orderRepository.countGroupByStatus()).thenReturn(rows(
                new Object[] { OrderStatus.PENDING, 3L },
                new Object[] { OrderStatus.CONFIRMED, 2L },
                new Object[] { OrderStatus.PROCESSING, 1L },
                new Object[] { OrderStatus.DELIVERED, 10L }));
        when(productRepository.countGroupByStatus()).thenReturn(rows(
                new Object[] { ProductStatus.AVAILABLE, 20L },
                new Object[] { ProductStatus.HIDDEN, 5L }));
        when(vendorRepository.countByStatus(any())).thenAnswer(inv ->
                inv.getArgument(0) == VendorStatus.PENDING_APPROVAL ? 4L
                        : inv.getArgument(0) == VendorStatus.APPROVED ? 12L : 1L);
        when(certificationRepository.countByStatus(CertificationStatus.PENDING)).thenReturn(6L);
        when(productCertificationRepository.countByProductDeletedFalseAndStatus(ProductCertificationStatus.PENDING))
                .thenReturn(2L);

        var s = service.getDashboard(null, null).getSnapshot();

        assertEquals(6, s.getOrdersNeedingAction());
        assertEquals(0L, s.getOrdersByStatus().get(OrderStatus.SHIPPING));
        assertEquals(20, s.getActiveProducts());
        assertEquals(25, s.getTotalProducts());
        assertEquals(4, s.getPendingVendors());
        assertEquals(12, s.getApprovedVendors());
        assertEquals(1, s.getLockedVendors());
        assertEquals(6, s.getPendingCertifications());
        assertEquals(2, s.getPendingProductCertifications());
    }

    @Test
    void rejectsInvalidRanges() {
        assertThrows(IllegalArgumentException.class,
                () -> service.getDashboard(LocalDate.of(2026, 11, 10), LocalDate.of(2026, 11, 1)));
        assertThrows(IllegalArgumentException.class,
                () -> service.getDashboard(LocalDate.of(2020, 1, 1), LocalDate.of(2025, 1, 1)));
        verify(vendorOrderRepository, never()).sumDeliveredAll(eq(at(2020, 1, 1)), any());
    }
}
