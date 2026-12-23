package com.example.backend.service;

import com.example.backend.dto.payment.RefundDtos.RefundResponse;
import com.example.backend.entity.Order;
import com.example.backend.entity.Payment;
import com.example.backend.entity.Refund;
import com.example.backend.entity.VendorOrder;
import com.example.backend.enums.PaymentMethod;
import com.example.backend.enums.PaymentStatus;
import com.example.backend.enums.RefundReason;
import com.example.backend.enums.RefundStatus;
import com.example.backend.exception.ConflictException;
import com.example.backend.repository.PaymentRepository;
import com.example.backend.repository.RefundRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RefundServiceTest {

    @Mock
    private RefundRepository refundRepository;
    @Mock
    private PaymentRepository paymentRepository;

    @InjectMocks
    private RefundService service;

    private Order order;
    private Payment paid;

    @BeforeEach
    void setUp() {
        order = Order.builder().id(7L).orderCode("ORD26102900123").build();
        paid = Payment.builder().id(3L).order(order).paymentMethod(PaymentMethod.BANK_TRANSFER)
                .amount(new BigDecimal("245000.00")).status(PaymentStatus.SUCCESS).transactionCode("BANK-1").build();
        lenient().when(refundRepository.save(any(Refund.class))).thenAnswer(i -> {
            Refund r = i.getArgument(0);
            if (r.getId() == null) {
                r.setId(99L);
            }
            return r;
        });
    }

    private void noRefundsYet() {
        when(refundRepository.sumByPaymentAndReasons(anyLong(), anyCollection())).thenReturn(BigDecimal.ZERO);
    }

    @Test
    void cancellingPaidOrderQueuesFullRefundOfTheTransaction() {
        noRefundsYet();
        Refund r = service.requestForCancelledOrder(paid);

        assertEquals(RefundReason.ORDER_CANCELLED, r.getReason());
        assertEquals(RefundStatus.PENDING, r.getStatus());
        assertEquals(new BigDecimal("245000.00"), r.getAmount());
        assertEquals("ORDER_CANCELLED:BANK-1", r.getIdempotencyKey());
    }

    @Test
    void cancellationRefundIsNotRepeatedAfterManualCodeIsReplacedByBankCode() {
        noRefundsYet();
        paid.setTransactionCode("MANUAL-ORD26102900123");
        VendorOrder part = VendorOrder.builder().code("ORD26102900123-1").totalAmount(new BigDecimal("100000")).build();
        VendorOrder other = VendorOrder.builder().code("ORD26102900123-2").totalAmount(new BigDecimal("145000")).build();
        Refund ofPart = service.requestForCancelledVendorOrder(paid, part);
        when(refundRepository.findByPaymentIdOrderByCreatedAtAsc(3L)).thenReturn(List.of(ofPart));

        paid.setTransactionCode("BANK-1");
        assertSame(ofPart, service.requestForCancelledVendorOrder(paid, part));
        verify(refundRepository, times(1)).save(any());

        // Phần khác của đơn vẫn được hoàn bình thường
        assertEquals("ORDER_CANCELLED:BANK-1:ORD26102900123-2",
                service.requestForCancelledVendorOrder(paid, other).getIdempotencyKey());
    }

    @Test
    void legacyCancellationRefundIsNotRepeatedAfterManualCodeIsReplacedByBankCode() {
        noRefundsYet();
        paid.setTransactionCode("MANUAL-ORD26102900123");
        Refund full = service.requestForCancelledOrder(paid);
        when(refundRepository.findByPaymentIdOrderByCreatedAtAsc(3L)).thenReturn(List.of(full));

        paid.setTransactionCode("BANK-1");
        assertSame(full, service.requestForCancelledOrder(paid));
        verify(refundRepository, times(1)).save(any());
    }

    @Test
    void cancellingUnpaidOrderQueuesNothing() {
        paid.setStatus(PaymentStatus.PENDING);
        assertNull(service.requestForCancelledOrder(paid));
        assertNull(service.requestForCancelledOrder(null));
        verify(refundRepository, never()).save(any());
    }

    @Test
    void recordingTheSameRefundTwiceReturnsTheExistingOne() {
        Refund existing = Refund.builder().id(5L).payment(paid).order(order).amount(BigDecimal.TEN).reason(RefundReason.LATE_PAYMENT).build();
        when(refundRepository.findByIdempotencyKey("LATE_PAYMENT:T9")).thenReturn(Optional.of(existing));

        Refund again = service.record(paid, RefundReason.LATE_PAYMENT, new BigDecimal("245000"), "T9", null, null);

        assertSame(existing, again);
        verify(refundRepository, never()).save(any());
    }

    @Test
    void refundOfPaymentMoneyCannotExceedWhatWasPaid() {
        when(refundRepository.sumByPaymentAndReasons(anyLong(), anyCollection())).thenReturn(new BigDecimal("200000"));
        assertThrows(IllegalArgumentException.class,
                () -> service.record(paid, RefundReason.ORDER_CANCELLED, new BigDecimal("50000"), "BANK-1", null, null));
        verify(refundRepository, never()).save(any());
    }

    @Test
    void strayMoneyIsNotLimitedByTheOrderPayment() {
        // chuyển nhầm/dư/thiếu không thuộc khoản thanh toán của đơn nên không bị chặn bởi số tiền đơn
        Refund r = service.record(paid, RefundReason.DUPLICATE_PAYMENT, new BigDecimal("999999"), "T2", "NGUYEN VAN A", "0123");
        assertEquals("NGUYEN VAN A", r.getSenderName());
        assertEquals("0123", r.getSenderAccount());
    }

    @Test
    void completeRecordsTransferAndMarksPaymentRefunded() {
        Refund pending = Refund.builder().id(5L).payment(paid).order(order).amount(new BigDecimal("245000.00"))
                .reason(RefundReason.ORDER_CANCELLED).status(RefundStatus.PENDING).build();
        when(refundRepository.findByIdForUpdate(5L)).thenReturn(Optional.of(pending));
        when(refundRepository.sumByPaymentReasonsAndStatus(eq(3L), anyCollection(), eq(RefundStatus.COMPLETED)))
                .thenReturn(new BigDecimal("245000.00"));

        RefundResponse r = service.complete(5L, " REF-TXN-1 ", "đã chuyển", "admin@x.com");

        assertEquals(RefundStatus.COMPLETED, r.getStatus());
        assertEquals("REF-TXN-1", r.getRefundTransactionCode());
        assertEquals("admin@x.com", r.getCompletedBy());
        assertNotNull(r.getCompletedAt());
        assertEquals(PaymentStatus.REFUNDED, paid.getStatus());
    }

    @Test
    void partialRefundKeepsPaymentSuccessful() {
        Refund pending = Refund.builder().id(5L).payment(paid).order(order).amount(new BigDecimal("50000"))
                .reason(RefundReason.MANUAL).status(RefundStatus.PENDING).build();
        when(refundRepository.findByIdForUpdate(5L)).thenReturn(Optional.of(pending));
        when(refundRepository.sumByPaymentReasonsAndStatus(eq(3L), anyCollection(), eq(RefundStatus.COMPLETED)))
                .thenReturn(new BigDecimal("50000"));

        service.complete(5L, "REF-2", null, "admin@x.com");

        assertEquals(PaymentStatus.SUCCESS, paid.getStatus());
    }

    @Test
    void refundOfStrayMoneyNeverChangesThePaymentStatus() {
        Refund pending = Refund.builder().id(5L).payment(paid).order(order).amount(new BigDecimal("245000"))
                .reason(RefundReason.DUPLICATE_PAYMENT).status(RefundStatus.PENDING).build();
        when(refundRepository.findByIdForUpdate(5L)).thenReturn(Optional.of(pending));

        service.complete(5L, "REF-3", null, "admin@x.com");

        assertEquals(PaymentStatus.SUCCESS, paid.getStatus());
        verify(refundRepository, never()).sumByPaymentReasonsAndStatus(any(), any(), any());
    }

    @Test
    void completeIsIdempotentForSameCodeAndConflictForDifferentCode() {
        Refund done = Refund.builder().id(5L).payment(paid).order(order).amount(BigDecimal.TEN).reason(RefundReason.LATE_PAYMENT)
                .status(RefundStatus.COMPLETED).refundTransactionCode("REF-1").build();
        when(refundRepository.findByIdForUpdate(5L)).thenReturn(Optional.of(done));

        assertEquals("REF-1", service.complete(5L, "REF-1", null, "a").getRefundTransactionCode());
        assertThrows(ConflictException.class, () -> service.complete(5L, "REF-OTHER", null, "a"));
        verify(refundRepository, never()).save(any());
    }

    @Test
    void sameBankTransactionCannotCompleteTwoRefunds() {
        Refund pending = Refund.builder().id(5L).payment(paid).order(order).amount(BigDecimal.TEN)
                .reason(RefundReason.LATE_PAYMENT).status(RefundStatus.PENDING).build();
        when(refundRepository.findByIdForUpdate(5L)).thenReturn(Optional.of(pending));
        when(refundRepository.existsByRefundTransactionCode("USED")).thenReturn(true);

        assertThrows(IllegalArgumentException.class, () -> service.complete(5L, "USED", null, "a"));
        assertEquals(RefundStatus.PENDING, pending.getStatus());
    }

    @Test
    void manualRefundIsIdempotentPerKeyAndRespectsTheCap() {
        when(paymentRepository.findByOrderIdForUpdate(7L)).thenReturn(Optional.of(paid));
        when(refundRepository.findByIdempotencyKey(any())).thenReturn(Optional.empty());
        when(refundRepository.sumByPaymentAndReasons(anyLong(), anyCollection())).thenReturn(BigDecimal.ZERO);

        RefundResponse first = service.createManual(7L, new BigDecimal("100000"), "trả hàng", "key-12345678");
        assertEquals(RefundReason.MANUAL, first.getReason());

        // cùng khóa: trả về yêu cầu cũ; khác số tiền thì xung đột
        Refund saved = Refund.builder().id(99L).payment(paid).order(order).amount(new BigDecimal("100000"))
                .reason(RefundReason.MANUAL).idempotencyKey("MANUAL:7:key-12345678").build();
        when(refundRepository.findByIdempotencyKey("MANUAL:7:key-12345678")).thenReturn(Optional.of(saved));
        assertEquals(99L, service.createManual(7L, new BigDecimal("100000"), "trả hàng", "key-12345678").getId());
        assertThrows(ConflictException.class, () -> service.createManual(7L, new BigDecimal("1"), "x", "key-12345678"));
        verify(refundRepository, times(1)).save(any());

        // vượt số tiền đã thanh toán
        when(refundRepository.sumByPaymentAndReasons(anyLong(), anyCollection())).thenReturn(new BigDecimal("200000"));
        assertThrows(IllegalArgumentException.class, () -> service.createManual(7L, new BigDecimal("60000"), "x", "key-other-1234"));
    }

    @Test
    void manualRefundRequiresAPaidOrder() {
        paid.setStatus(PaymentStatus.PENDING);
        when(paymentRepository.findByOrderIdForUpdate(7L)).thenReturn(Optional.of(paid));
        assertThrows(IllegalArgumentException.class, () -> service.createManual(7L, BigDecimal.TEN, "x", null));
    }
}
