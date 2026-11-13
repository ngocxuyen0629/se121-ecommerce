package com.example.backend.service;

import com.example.backend.dto.voucher.VoucherDtos.VoucherRequest;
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
}
