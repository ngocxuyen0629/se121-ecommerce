package com.example.backend.service;

import com.example.backend.dto.vendor.VendorRevenueDtos.GroupBy;
import com.example.backend.dto.vendor.VendorRevenueDtos.RevenuePoint;
import com.example.backend.dto.vendor.VendorRevenueDtos.RevenueSummary;
import com.example.backend.dto.vendor.VendorRevenueDtos.TopProduct;
import com.example.backend.entity.Vendor;
import com.example.backend.enums.VendorStatus;
import com.example.backend.repository.OrderItemRepository;
import com.example.backend.repository.VendorOrderRepository;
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
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class VendorRevenueServiceTest {

    @Mock
    private VendorService vendorService;
    @Mock
    private VendorOrderRepository vendorOrderRepository;
    @Mock
    private OrderItemRepository orderItemRepository;

    @InjectMocks
    private VendorRevenueService service;

    private final Vendor me = Vendor.builder().id(5L).status(VendorStatus.APPROVED).build();

    @BeforeEach
    void fixedToday() {
        service.setClock(Clock.fixed(LocalDate.of(2026, 11, 12).atStartOfDay(ZoneId.of("Asia/Ho_Chi_Minh")).toInstant(),
                ZoneId.of("Asia/Ho_Chi_Minh")));
    }

    private static LocalDateTime at(int y, int m, int d) {
        return LocalDate.of(y, m, d).atStartOfDay();
    }

    private static List<Object[]> rows(Object[]... r) {
        return List.of(r);
    }

    @Test
    void seriesByDayIsZeroFilledAndBucketedByDeliveredDate() {
        when(vendorService.getApprovedVendor(5L)).thenReturn(me);
        when(vendorOrderRepository.findDeliveredRevenueRows(5L, at(2026, 11, 1), at(2026, 11, 6))).thenReturn(rows(
                new Object[] { at(2026, 11, 2).plusHours(9), new BigDecimal("100000") },
                new Object[] { at(2026, 11, 2).plusHours(20), new BigDecimal("50000") },
                new Object[] { at(2026, 11, 5).plusHours(23).plusMinutes(59), new BigDecimal("30000") }));

        List<RevenuePoint> points = service.series(5L, LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 5), GroupBy.DAY);

        assertEquals(List.of("2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05"),
                points.stream().map(RevenuePoint::getPeriod).toList());
        assertEquals(0, points.get(0).getRevenue().signum());
        assertEquals(0, points.get(0).getOrders());
        assertEquals(0, new BigDecimal("150000").compareTo(points.get(1).getRevenue()));
        assertEquals(2, points.get(1).getOrders());
        assertEquals(0, points.get(2).getOrders());
        assertEquals(1, points.get(4).getOrders());
    }

    @Test
    void seriesByMonthIsZeroFilled() {
        when(vendorService.getApprovedVendor(5L)).thenReturn(me);
        when(vendorOrderRepository.findDeliveredRevenueRows(eq(5L), any(), any())).thenReturn(rows(
                new Object[] { at(2026, 3, 15), new BigDecimal("200000") }));

        List<RevenuePoint> points = service.series(5L, LocalDate.of(2026, 1, 10), LocalDate.of(2026, 4, 2), GroupBy.MONTH);

        assertEquals(List.of("2026-01", "2026-02", "2026-03", "2026-04"),
                points.stream().map(RevenuePoint::getPeriod).toList());
        assertEquals(0, new BigDecimal("200000").compareTo(points.get(2).getRevenue()));
        assertEquals(0, points.get(3).getRevenue().signum());
    }

    @Test
    void seriesDefaultsToLast30DaysByDay() {
        when(vendorService.getApprovedVendor(5L)).thenReturn(me);
        when(vendorOrderRepository.findDeliveredRevenueRows(5L, at(2026, 10, 14), at(2026, 11, 13))).thenReturn(List.of());

        List<RevenuePoint> points = service.series(5L, null, null, null);

        assertEquals(30, points.size());
        assertEquals("2026-10-14", points.get(0).getPeriod());
        assertEquals("2026-11-12", points.get(29).getPeriod());
    }

    @Test
    void summaryComparesWithPreviousPeriodOfEqualLength() {
        when(vendorService.getApprovedVendor(5L)).thenReturn(me);
        // Kỳ hiện tại 2026-11-01..2026-11-10 (10 ngày) → kỳ trước 2026-10-22..2026-10-31
        LocalDateTime curStart = at(2026, 11, 1), curEnd = at(2026, 11, 11);
        LocalDateTime prevStart = at(2026, 10, 22), prevEnd = at(2026, 11, 1);
        when(vendorOrderRepository.sumDelivered(5L, curStart, curEnd)).thenReturn(rows(
                new Object[] { 4L, new BigDecimal("1300000"), new BigDecimal("100000") }));
        when(vendorOrderRepository.sumDelivered(5L, prevStart, prevEnd)).thenReturn(rows(
                new Object[] { 2L, new BigDecimal("800000"), BigDecimal.ZERO }));
        when(vendorOrderRepository.countCreatedAndCancelled(5L, curStart, curEnd)).thenReturn(rows(
                new Object[] { 5L, 1L }));
        when(vendorOrderRepository.countCreatedAndCancelled(5L, prevStart, prevEnd)).thenReturn(rows(
                new Object[] { 4L, 2L }));
        when(orderItemRepository.sumDeliveredQuantity(5L, curStart, curEnd)).thenReturn(new BigDecimal("12.5"));
        when(orderItemRepository.sumDeliveredQuantity(5L, prevStart, prevEnd)).thenReturn(new BigDecimal("10"));

        RevenueSummary s = service.summary(5L, LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 10));

        assertEquals(LocalDate.of(2026, 10, 22), s.getPreviousFrom());
        assertEquals(LocalDate.of(2026, 10, 31), s.getPreviousTo());
        // Doanh thu = tiền hàng − voucher: 1.300.000 − 100.000
        assertEquals(0, new BigDecimal("1200000").compareTo(s.getCurrent().getRevenue()));
        assertEquals(0, new BigDecimal("300000").compareTo(s.getCurrent().getAverageOrderValue()));
        assertEquals(4, s.getCurrent().getDeliveredOrders());
        assertEquals(20.0, s.getCurrent().getCancellationRate());
        assertEquals(50.0, s.getPrevious().getCancellationRate());
        // 1.200.000 so với 800.000 → +50%; 4 đơn so với 2 → +100%; TB 300.000 so với 400.000 → -25%
        assertEquals(50.0, s.getChange().getRevenue());
        assertEquals(100.0, s.getChange().getDeliveredOrders());
        assertEquals(-25.0, s.getChange().getAverageOrderValue());
        assertEquals(25.0, s.getChange().getItemsSold());
        // Tỉ lệ hủy: chênh lệch điểm phần trăm 20 − 50
        assertEquals(-30.0, s.getChange().getCancellationRate());
    }

    @Test
    void changeIsNullWhenPreviousPeriodIsZero() {
        when(vendorService.getApprovedVendor(5L)).thenReturn(me);
        when(vendorOrderRepository.sumDelivered(eq(5L), any(), any())).thenAnswer(inv -> {
            LocalDateTime start = inv.getArgument(1);
            return start.equals(at(2026, 11, 1))
                    ? rows(new Object[] { 1L, new BigDecimal("90000"), BigDecimal.ZERO })
                    : rows(new Object[] { 0L, null, null });
        });
        when(vendorOrderRepository.countCreatedAndCancelled(eq(5L), any(), any())).thenAnswer(inv -> {
            LocalDateTime start = inv.getArgument(1);
            return start.equals(at(2026, 11, 1)) ? rows(new Object[] { 1L, 0L }) : rows(new Object[] { 0L, null });
        });
        when(orderItemRepository.sumDeliveredQuantity(eq(5L), any(), any())).thenReturn(BigDecimal.ZERO);

        RevenueSummary s = service.summary(5L, LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 7));

        assertEquals(0, new BigDecimal("90000").compareTo(s.getCurrent().getRevenue()));
        assertEquals(0, s.getPrevious().getRevenue().signum());
        assertNull(s.getChange().getRevenue());
        assertNull(s.getChange().getDeliveredOrders());
        assertNull(s.getChange().getAverageOrderValue());
        assertNull(s.getChange().getItemsSold());
        // Kỳ trước không có đơn nào → không có tỉ lệ hủy để so
        assertNull(s.getPrevious().getCancellationRate());
        assertNull(s.getChange().getCancellationRate());
        assertEquals(0.0, s.getCurrent().getCancellationRate());
    }

    @Test
    void percentChangeHandlesZeroAndRounding() {
        assertNull(VendorRevenueService.percentChange(BigDecimal.TEN, BigDecimal.ZERO));
        assertEquals(-100.0, VendorRevenueService.percentChange(BigDecimal.ZERO, BigDecimal.TEN));
        assertEquals(33.3, VendorRevenueService.percentChange(new BigDecimal("4"), new BigDecimal("3")));
    }

    @Test
    void rejectsInvalidRanges() {
        when(vendorService.getApprovedVendor(5L)).thenReturn(me);

        // from > to
        assertThrows(IllegalArgumentException.class,
                () -> service.series(5L, LocalDate.of(2026, 11, 10), LocalDate.of(2026, 11, 1), GroupBy.DAY));
        // Theo ngày quá 366 ngày
        assertThrows(IllegalArgumentException.class,
                () -> service.series(5L, LocalDate.of(2025, 1, 1), LocalDate.of(2026, 1, 2), GroupBy.DAY));
        // Theo tháng quá 5 năm
        assertThrows(IllegalArgumentException.class,
                () -> service.series(5L, LocalDate.of(2020, 1, 1), LocalDate.of(2025, 1, 1), GroupBy.MONTH));
        assertThrows(IllegalArgumentException.class,
                () -> service.summary(5L, LocalDate.of(2020, 1, 1), LocalDate.of(2026, 1, 1)));
        verify(vendorOrderRepository, never()).findDeliveredRevenueRows(any(), any(), any());
        verify(vendorOrderRepository, never()).sumDelivered(any(), any(), any());
    }

    @Test
    void acceptsBoundaryRanges() {
        when(vendorService.getApprovedVendor(5L)).thenReturn(me);
        when(vendorOrderRepository.findDeliveredRevenueRows(eq(5L), any(), any())).thenReturn(List.of());

        // Đúng 366 ngày theo ngày, gần 5 năm theo tháng
        assertEquals(366, service.series(5L, LocalDate.of(2024, 1, 1), LocalDate.of(2024, 12, 31), GroupBy.DAY).size());
        assertEquals(60, service.series(5L, LocalDate.of(2021, 1, 1), LocalDate.of(2025, 12, 31), GroupBy.MONTH).size());
    }

    @Test
    void topProductsMapsRowsAndClampsLimit() {
        when(vendorService.getApprovedVendor(5L)).thenReturn(me);
        when(orderItemRepository.findTopProducts(eq(5L), any(), any(), any(Pageable.class))).thenReturn(rows(
                new Object[] { 7L, "Xoài cát Hòa Lộc", "https://img/x.jpg", new BigDecimal("12.00"), new BigDecimal("960000") }));

        List<TopProduct> top = service.topProducts(5L, LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 10), 999);

        assertEquals(1, top.size());
        assertEquals(7L, top.get(0).getProductId());
        assertEquals("Xoài cát Hòa Lộc", top.get(0).getProductName());
        assertEquals(0, new BigDecimal("960000").compareTo(top.get(0).getRevenue()));
        verify(orderItemRepository).findTopProducts(eq(5L), eq(at(2026, 11, 1)), eq(at(2026, 11, 11)),
                eq(org.springframework.data.domain.PageRequest.of(0, 20)));
    }

    @Test
    void unapprovedVendorIsRejected() {
        when(vendorService.getApprovedVendor(5L)).thenThrow(new IllegalStateException("Gian hàng chưa được duyệt"));
        assertThrows(IllegalStateException.class, () -> service.summary(5L, null, null));
    }
}
