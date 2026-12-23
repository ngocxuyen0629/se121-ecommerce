package com.example.backend.service;

import com.example.backend.config.BankProperties;
import com.example.backend.dto.payment.PaymentDtos.PaymentInfo;
import com.example.backend.dto.payment.PaymentDtos.WebhookRequest;
import com.example.backend.dto.payment.PaymentDtos.WebhookResult;
import com.example.backend.entity.Order;
import com.example.backend.entity.Payment;
import com.example.backend.enums.OrderStatus;
import com.example.backend.enums.PaymentMethod;
import com.example.backend.enums.PaymentStatus;
import com.example.backend.enums.RefundReason;
import com.example.backend.repository.PaymentRepository;
import com.example.backend.repository.RefundRepository;
import com.example.backend.util.VietQrPayload;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PaymentServiceTest {

    private static final String SECRET = "s3cret";
    private static final String MEMO = "NSVORD26102900123";

    @Mock
    private PaymentRepository paymentRepository;
    @Mock
    private RefundService refundService;
    @Mock
    private RefundRepository refundRepository;

    private PaymentService service;
    private Order order;
    private Payment payment;

    @BeforeEach
    void setUp() {
        BankProperties bank = new BankProperties("970436", "0123456789", "CUA HANG NONG SAN", "Vietcombank", SECRET);
        service = new PaymentService(paymentRepository, bank, refundService, refundRepository);
        order = Order.builder().id(1L).orderCode("ORD26102900123").status(OrderStatus.PENDING)
                .paymentMethod(PaymentMethod.BANK_TRANSFER).totalAmount(new BigDecimal("245000.00")).build();
        payment = Payment.builder().id(1L).order(order).paymentMethod(PaymentMethod.BANK_TRANSFER)
                .amount(new BigDecimal("245000.00")).status(PaymentStatus.PENDING).transferContent(MEMO).build();
    }

    private static WebhookRequest hook(String txn, String amount, String content) {
        return new WebhookRequest(txn, new BigDecimal(amount), content, null, null, null);
    }

    private WebhookResult call(WebhookRequest r) {
        return service.handleWebhook(SECRET, r);
    }

    private void paymentExists() {
        when(paymentRepository.findByTransferContentForUpdate(MEMO)).thenReturn(Optional.of(payment));
    }

    @Test
    void memoIsDerivedFromOrderCodeAndFitsQrLimit() {
        assertEquals(MEMO, PaymentService.memoFor("ORD26102900123"));
        assertTrue(MEMO.length() <= 25);
    }

    @Test
    void extractsMemoFromNoisyBankContent() {
        assertEquals(MEMO, PaymentService.extractMemo("MBVCB.123.NSVORD26102900123.CT tu NGUYEN VAN A"));
        assertEquals(MEMO, PaymentService.extractMemo("nsvord26102900123 chuyen tien"));
        assertEquals(MEMO, PaymentService.extractMemo("FT2610 NSV ORD 26102900123".replace(" ORD ", "ORD").replace("NSV ", "NSV")));
        assertNull(PaymentService.extractMemo("chuyen tien an trua"));
        assertNull(PaymentService.extractMemo(null));
    }

    @Test
    void rejectsWrongOrMissingSecret() {
        assertThrows(AccessDeniedException.class, () -> service.handleWebhook("sai", hook("T1", "245000", MEMO)));
        assertThrows(AccessDeniedException.class, () -> service.handleWebhook(null, hook("T1", "245000", MEMO)));
        verify(paymentRepository, never()).findByTransferContentForUpdate(any());
    }

    @Test
    void webhookIsDisabledWhenNoSecretConfigured() {
        PaymentService noSecret = new PaymentService(paymentRepository, new BankProperties("970436", "0123", "A", "B", ""), refundService, refundRepository);
        assertThrows(AccessDeniedException.class, () -> noSecret.handleWebhook("", hook("T1", "245000", MEMO)));
    }

    @Test
    void fullPaymentMarksPaidAndConfirmsOrder() {
        paymentExists();
        WebhookResult r = call(hook("BANK-TXN-1", "245000", "NSVORD26102900123"));

        assertEquals("PAID", r.getResult());
        assertEquals(PaymentStatus.SUCCESS, payment.getStatus());
        assertEquals("BANK-TXN-1", payment.getTransactionCode());
        assertNotNull(payment.getPaidAt());
        assertEquals(OrderStatus.CONFIRMED, order.getStatus(), "tiền về thì tự xác nhận đơn");
        verify(paymentRepository).save(payment);
    }

    @Test
    void overpaymentIsAcceptedAndExcessIsQueuedForRefund() {
        paymentExists();
        assertEquals("PAID", call(hook("T2", "300000", MEMO)).getResult());
        verify(refundService).record(eq(payment), eq(RefundReason.OVERPAYMENT), eq(new BigDecimal("55000.00")), eq("T2"), any(), any());
    }

    @Test
    void exactPaymentCreatesNoRefund() {
        paymentExists();
        call(hook("T2", "245000", MEMO));
        verify(refundService, never()).record(any(), any(), any(), any(), any(), any());
    }

    @Test
    void sameTransactionSentAgainIsDuplicateAndChangesNothing() {
        paymentExists();
        call(hook("BANK-TXN-1", "245000", MEMO));
        var paidAt = payment.getPaidAt();

        WebhookResult again = call(hook("BANK-TXN-1", "245000", MEMO));

        assertEquals("DUPLICATE", again.getResult());
        assertEquals(paidAt, payment.getPaidAt(), "không ghi nhận lại");
        verify(paymentRepository, org.mockito.Mockito.times(1)).save(any());
    }

    @Test
    void secondDifferentTransactionForPaidOrderIsFlaggedNotApplied() {
        paymentExists();
        call(hook("BANK-TXN-1", "245000", MEMO));

        WebhookResult extra = call(hook("BANK-TXN-2", "245000", MEMO));

        assertEquals("ALREADY_PAID", extra.getResult());
        assertEquals("BANK-TXN-1", payment.getTransactionCode(), "giao dịch đầu không bị ghi đè");
        verify(refundService).record(eq(payment), eq(RefundReason.DUPLICATE_PAYMENT), eq(new BigDecimal("245000")), eq("BANK-TXN-2"), any(), any());
    }

    @Test
    void underpaymentIsNotRecorded() {
        paymentExists();
        WebhookResult r = call(hook("T3", "100000", MEMO));
        assertEquals("AMOUNT_MISMATCH", r.getResult());
        assertEquals(PaymentStatus.PENDING, payment.getStatus());
        assertNull(payment.getTransactionCode());
        assertEquals(OrderStatus.PENDING, order.getStatus());
        verify(refundService).record(eq(payment), eq(RefundReason.UNDERPAYMENT), eq(new BigDecimal("100000")), eq("T3"), any(), any());
    }

    @Test
    void cancelledOrderIsNotMarkedPaid() {
        order.setStatus(OrderStatus.CANCELLED);
        paymentExists();
        WebhookResult r = call(hook("T4", "245000", MEMO));
        assertEquals("ORDER_CANCELLED", r.getResult());
        assertEquals(PaymentStatus.PENDING, payment.getStatus());
        verify(refundService).record(eq(payment), eq(RefundReason.LATE_PAYMENT), eq(new BigDecimal("245000")), eq("T4"), any(), any());
    }

    @Test
    void transactionThatAlreadyBecameARefundIsDuplicate() {
        paymentExists();
        when(refundRepository.existsBySourceTransactionCode("RT")).thenReturn(true);
        assertEquals("DUPLICATE", call(hook("RT", "245000", MEMO)).getResult());
        verify(refundService, never()).record(any(), any(), any(), any(), any(), any());
    }

    @Test
    void transactionAlreadyUsedByAnotherOrderIsRejected() {
        paymentExists();
        when(paymentRepository.existsByTransactionCode("USED")).thenReturn(true);
        assertEquals("DUPLICATE", call(hook("USED", "245000", MEMO)).getResult());
        assertEquals(PaymentStatus.PENDING, payment.getStatus());
    }

    @Test
    void unknownIgnoredAndWrongAccountResults() {
        when(paymentRepository.findByTransferContentForUpdate(MEMO)).thenReturn(Optional.empty());
        assertEquals("UNKNOWN_ORDER", call(hook("T5", "1000", MEMO)).getResult());
        assertEquals("IGNORED", call(hook("T6", "1000", "chuyen tien")).getResult());
        WebhookResult wrong = call(new WebhookRequest("T7", new BigDecimal("1000"), MEMO, "999999", null, null));
        assertEquals("WRONG_ACCOUNT", wrong.getResult());
    }

    @Test
    void manualConfirmIsIdempotent() {
        when(paymentRepository.findByOrderIdForUpdate(1L)).thenReturn(Optional.of(payment));

        PaymentInfo first = service.confirmManually(1L, "MANUAL-1");
        var paidAt = payment.getPaidAt();
        PaymentInfo second = service.confirmManually(1L, "KHAC");

        assertEquals(PaymentStatus.SUCCESS, first.getStatus());
        assertEquals(PaymentStatus.SUCCESS, second.getStatus());
        assertEquals("MANUAL-1", payment.getTransactionCode(), "lần gọi lại không đổi mã giao dịch");
        assertEquals(paidAt, payment.getPaidAt());
        verify(paymentRepository, org.mockito.Mockito.times(1)).save(any());
    }

    // Admin xác nhận tay không kèm mã giao dịch: khoản thanh toán mang mã tạm MANUAL-<mã đơn>
    private void confirmedManuallyWithoutCode() {
        when(paymentRepository.findByOrderIdForUpdate(1L)).thenReturn(Optional.of(payment));
        service.confirmManually(1L, null);
        assertEquals("MANUAL-ORD26102900123", payment.getTransactionCode());
        paymentExists();
    }

    @Test
    void lateWebhookOfManuallyConfirmedPaymentAdoptsBankCodeWithoutRefund() {
        confirmedManuallyWithoutCode();
        var paidAt = payment.getPaidAt();

        assertEquals("DUPLICATE", call(hook("BANK-TXN-1", "245000", MEMO)).getResult());
        assertEquals("BANK-TXN-1", payment.getTransactionCode());
        assertEquals(PaymentStatus.SUCCESS, payment.getStatus());
        assertEquals(paidAt, payment.getPaidAt());
        // Ngân hàng gửi lại cùng giao dịch: vẫn không tạo hoàn tiền
        assertEquals("DUPLICATE", call(hook("BANK-TXN-1", "245000", MEMO)).getResult());
        verify(refundService, never()).record(any(), any(), any(), any(), any(), any());
    }

    @Test
    void secondTransferAfterManualConfirmIsStillQueuedForRefund() {
        confirmedManuallyWithoutCode();
        call(hook("BANK-TXN-1", "245000", MEMO));

        assertEquals("ALREADY_PAID", call(hook("BANK-TXN-2", "245000", MEMO)).getResult());
        assertEquals("BANK-TXN-1", payment.getTransactionCode());
        verify(refundService).record(eq(payment), eq(RefundReason.DUPLICATE_PAYMENT), eq(new BigDecimal("245000")), eq("BANK-TXN-2"), any(), any());
    }

    @Test
    void lateWebhookAfterManualConfirmAndFullRefundDoesNotRefundAgain() {
        confirmedManuallyWithoutCode();
        payment.setStatus(PaymentStatus.REFUNDED);

        assertEquals("DUPLICATE", call(hook("BANK-TXN-1", "245000", MEMO)).getResult());
        assertEquals("BANK-TXN-1", payment.getTransactionCode());
        assertEquals(PaymentStatus.REFUNDED, payment.getStatus());
        verify(refundService, never()).record(any(), any(), any(), any(), any(), any());
    }

    @Test
    void differentAmountAfterManualConfirmIsNotAdopted() {
        confirmedManuallyWithoutCode();

        assertEquals("ALREADY_PAID", call(hook("BANK-TXN-1", "100000", MEMO)).getResult());
        assertEquals("MANUAL-ORD26102900123", payment.getTransactionCode());
        verify(refundService).record(eq(payment), eq(RefundReason.DUPLICATE_PAYMENT), eq(new BigDecimal("100000")), eq("BANK-TXN-1"), any(), any());
    }

    @Test
    void bankCodeUsedByAnotherOrderIsNotAdopted() {
        confirmedManuallyWithoutCode();
        when(paymentRepository.existsByTransactionCode("USED")).thenReturn(true);

        assertEquals("DUPLICATE", call(hook("USED", "245000", MEMO)).getResult());
        assertEquals("MANUAL-ORD26102900123", payment.getTransactionCode());
        verify(refundService, never()).record(any(), any(), any(), any(), any(), any());
    }

    @Test
    void manualConfirmLeavesRefundedPaymentUnchanged() {
        payment.setStatus(PaymentStatus.REFUNDED);
        payment.setTransactionCode("BANK-TXN-1");
        when(paymentRepository.findByOrderIdForUpdate(1L)).thenReturn(Optional.of(payment));

        assertEquals(PaymentStatus.REFUNDED, service.confirmManually(1L, "KHAC").getStatus());
        assertEquals("BANK-TXN-1", payment.getTransactionCode());
        verify(paymentRepository, never()).save(any());
    }

    @Test
    void manualConfirmRejectsNonBankTransferAndCancelledOrders() {
        payment.setPaymentMethod(PaymentMethod.COD);
        when(paymentRepository.findByOrderIdForUpdate(1L)).thenReturn(Optional.of(payment));
        assertThrows(IllegalArgumentException.class, () -> service.confirmManually(1L, null));

        payment.setPaymentMethod(PaymentMethod.BANK_TRANSFER);
        order.setStatus(OrderStatus.CANCELLED);
        assertThrows(IllegalArgumentException.class, () -> service.confirmManually(1L, null));
    }

    @Test
    void pendingBankTransferInfoCarriesValidQrWithAmountAndMemo() {
        PaymentInfo info = service.buildInfo(payment, true);

        assertEquals(MEMO, info.getTransferContent());
        assertEquals("0123456789", info.getBank().getAccountNumber());
        assertTrue(VietQrPayload.hasValidCrc(info.getQrPayload()));
        assertTrue(info.getQrPayload().contains(MEMO));
        assertTrue(info.getQrPayload().contains("245000"));
        assertTrue(info.getQrImage().startsWith("data:image/png;base64,"));
    }

    @Test
    void cancelledOrderHasNoQrAndNoDeadline() {
        order.setStatus(OrderStatus.CANCELLED);
        order.setCreatedAt(LocalDateTime.of(2026, 12, 23, 10, 0));

        PaymentInfo info = service.buildInfo(payment, true);

        assertEquals(PaymentStatus.PENDING, info.getStatus());
        assertNull(info.getQrPayload());
        assertNull(info.getQrImage());
        assertNull(info.getExpiresAt());
    }

    @Test
    void deadlineIsOrderCreationPlusConfiguredTimeoutWhileAwaitingTransfer() {
        order.setCreatedAt(LocalDateTime.of(2026, 12, 23, 10, 0));
        assertEquals(LocalDateTime.of(2026, 12, 23, 10, 30), service.buildInfo(payment, true).getExpiresAt());

        ReflectionTestUtils.setField(service, "unpaidTimeoutMinutes", 45L);
        assertEquals(LocalDateTime.of(2026, 12, 23, 10, 45), service.buildInfo(payment, true).getExpiresAt());

        payment.setStatus(PaymentStatus.SUCCESS);
        assertNull(service.buildInfo(payment, true).getExpiresAt());
    }

    @Test
    void paidOrCodPaymentHasNoQr() {
        payment.setStatus(PaymentStatus.SUCCESS);
        assertNull(service.buildInfo(payment, true).getQrPayload());
        Payment cod = Payment.builder().order(order).paymentMethod(PaymentMethod.COD).amount(BigDecimal.TEN).build();
        PaymentInfo info = service.buildInfo(cod, true);
        assertNull(info.getQrPayload());
        assertNull(info.getBank());
    }

    @Test
    void bankTransferUnavailableWithoutAccountConfig() {
        PaymentService unconfigured = new PaymentService(paymentRepository, new BankProperties("", "", "", "", SECRET), refundService, refundRepository);
        assertFalse(unconfigured.isBankTransferAvailable());
        assertThrows(IllegalArgumentException.class, () -> unconfigured.prepareBankTransfer(order, payment));
    }
}
