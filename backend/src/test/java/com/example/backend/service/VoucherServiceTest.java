package com.example.backend.service;

import com.example.backend.dto.voucher.VoucherDtos.VoucherRequest;
import com.example.backend.dto.voucher.VoucherDtos.VoucherResponse;
import com.example.backend.entity.Voucher;
import com.example.backend.enums.DiscountType;
import com.example.backend.repository.OrderRepository;
import com.example.backend.repository.VoucherRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class VoucherServiceTest {

    @Mock
    private VoucherRepository voucherRepository;
    @Mock
    private OrderRepository orderRepository;

    @InjectMocks
    private VoucherService service;

    private Voucher voucher(int usedCount) {
        Voucher v = Voucher.builder().id(1L).code("SALE10")
                .discountType(DiscountType.PERCENT).discountValue(BigDecimal.TEN).build();
        v.setUsedCount(usedCount);
        return v;
    }

    private VoucherRequest request(String code) {
        VoucherRequest r = new VoucherRequest();
        r.setCode(code);
        r.setDiscountType(DiscountType.PERCENT);
        r.setDiscountValue(BigDecimal.TEN);
        return r;
    }

    @Test
    void delete_usedVoucher_throwsAndDoesNotDelete() {
        Voucher v = voucher(3);
        when(voucherRepository.findById(1L)).thenReturn(Optional.of(v));

        IllegalStateException ex = assertThrows(IllegalStateException.class, () -> service.delete(1L));
        assertTrue(ex.getMessage().contains("không thể xóa"));
        verify(voucherRepository, never()).delete(any(Voucher.class));
        verify(voucherRepository, never()).deleteById(any());
    }

    @Test
    void delete_voucherReferencedByOrder_throws() {
        Voucher v = voucher(0);
        when(voucherRepository.findById(1L)).thenReturn(Optional.of(v));
        when(orderRepository.existsByVoucherCodeIgnoreCase("SALE10")).thenReturn(true);

        assertThrows(IllegalStateException.class, () -> service.delete(1L));
        verify(voucherRepository, never()).delete(any(Voucher.class));
    }

    @Test
    void delete_unusedVoucher_deletes() {
        Voucher v = voucher(0);
        when(voucherRepository.findById(1L)).thenReturn(Optional.of(v));
        when(orderRepository.existsByVoucherCodeIgnoreCase(anyString())).thenReturn(false);

        service.delete(1L);

        verify(voucherRepository).delete(v);
    }

    @Test
    void update_changeCodeOfUsedVoucher_throws() {
        Voucher v = voucher(2);
        when(voucherRepository.findById(1L)).thenReturn(Optional.of(v));
        when(voucherRepository.existsByCodeIgnoreCase("NEWCODE")).thenReturn(false);

        assertThrows(IllegalStateException.class, () -> service.update(1L, request("newcode")));
        verify(voucherRepository, never()).save(any());
        assertEquals("SALE10", v.getCode());
    }

    @Test
    void update_usedVoucherKeepingSameCode_succeeds() {
        Voucher v = voucher(2);
        when(voucherRepository.findById(1L)).thenReturn(Optional.of(v));
        when(voucherRepository.save(any(Voucher.class))).thenAnswer(inv -> inv.getArgument(0));

        assertEquals("SALE10", service.update(1L, request("sale10")).getCode());
    }

    @Test
    void update_changeCodeOfUnusedVoucher_succeeds() {
        Voucher v = voucher(0);
        when(voucherRepository.findById(1L)).thenReturn(Optional.of(v));
        when(voucherRepository.existsByCodeIgnoreCase("NEWCODE")).thenReturn(false);
        when(orderRepository.existsByVoucherCodeIgnoreCase(anyString())).thenReturn(false);
        when(voucherRepository.save(any(Voucher.class))).thenAnswer(inv -> inv.getArgument(0));

        assertEquals("NEWCODE", service.update(1L, request("newcode")).getCode());
    }

    @Test
    void update_changeCodeToExistingOne_throws() {
        Voucher v = voucher(0);
        when(voucherRepository.findById(1L)).thenReturn(Optional.of(v));
        when(voucherRepository.existsByCodeIgnoreCase("OTHER")).thenReturn(true);

        assertThrows(IllegalArgumentException.class, () -> service.update(1L, request("other")));
    }

    private Voucher fixedVoucher(String value) {
        return Voucher.builder().id(1L).code("GIAM50K")
                .discountType(DiscountType.FIXED).discountValue(new BigDecimal(value)).build();
    }

    private static void assertAmount(String expected, BigDecimal actual) {
        assertEquals(0, new BigDecimal(expected).compareTo(actual), "actual: " + actual);
    }

    @Test
    void calculateDiscount_zeroMaxDiscountMeansUnlimited() {
        Voucher fixed = fixedVoucher("50000");
        fixed.setMaxDiscountAmount(new BigDecimal("0.00"));
        assertAmount("50000", service.calculateDiscount(fixed, new BigDecimal("200000")));

        Voucher percent = voucher(0);
        percent.setMaxDiscountAmount(BigDecimal.ZERO);
        assertAmount("20000", service.calculateDiscount(percent, new BigDecimal("200000")));
    }

    @Test
    void calculateDiscount_positiveMaxDiscountStillCaps() {
        Voucher percent = voucher(0);
        percent.setMaxDiscountAmount(new BigDecimal("15000"));
        assertAmount("15000", service.calculateDiscount(percent, new BigDecimal("200000")));
    }

    @Test
    void calculateDiscount_zeroOrNullUsageLimitMeansUnlimited() {
        Voucher v = voucher(5);
        v.setUsageLimit(0);
        assertAmount("20000", service.calculateDiscount(v, new BigDecimal("200000")));
        v.setUsageLimit(null);
        assertAmount("20000", service.calculateDiscount(v, new BigDecimal("200000")));
    }

    @Test
    void calculateDiscount_usageLimitReached_throws() {
        Voucher v = voucher(5);
        v.setUsageLimit(5);
        assertThrows(IllegalArgumentException.class,
                () -> service.calculateDiscount(v, new BigDecimal("200000")));
    }

    @Test
    void create_normalisesNonPositiveLimitsToNull() {
        when(voucherRepository.save(any(Voucher.class))).thenAnswer(inv -> inv.getArgument(0));
        VoucherRequest r = request("moi");
        r.setMaxDiscountAmount(BigDecimal.ZERO);
        r.setUsageLimit(0);

        VoucherResponse res = service.create(r);

        assertNull(res.getMaxDiscountAmount());
        assertNull(res.getUsageLimit());
    }

    @Test
    void update_keepsPositiveLimits() {
        Voucher v = voucher(0);
        when(voucherRepository.findById(1L)).thenReturn(Optional.of(v));
        when(voucherRepository.save(any(Voucher.class))).thenAnswer(inv -> inv.getArgument(0));
        VoucherRequest r = request("SALE10");
        r.setMaxDiscountAmount(new BigDecimal("30000"));
        r.setUsageLimit(100);

        VoucherResponse res = service.update(1L, r);

        assertAmount("30000", res.getMaxDiscountAmount());
        assertEquals(100, res.getUsageLimit());
    }
}
