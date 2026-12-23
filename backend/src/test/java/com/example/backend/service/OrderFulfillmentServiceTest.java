package com.example.backend.service;

import com.example.backend.entity.Order;
import com.example.backend.entity.Payment;
import com.example.backend.entity.Refund;
import com.example.backend.entity.VendorOrder;
import com.example.backend.enums.OrderStatus;
import com.example.backend.enums.PaymentMethod;
import com.example.backend.enums.PaymentStatus;
import com.example.backend.repository.OrderRepository;
import com.example.backend.repository.PaymentRepository;
import com.example.backend.repository.VoucherRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;

import static com.example.backend.enums.OrderStatus.*;
import static com.example.backend.service.OrderFulfillmentService.Actor.ADMIN;
import static com.example.backend.service.OrderFulfillmentService.Actor.VENDOR;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OrderFulfillmentServiceTest {

    @Mock
    private RefundService refundService;
    @Mock
    private OrderRepository orderRepository;
    @Mock
    private PaymentRepository paymentRepository;
    @Mock
    private StockService stockService;
    @Mock
    private VoucherRepository voucherRepository;

    @InjectMocks
    private OrderFulfillmentService service;

    private Order order;
    private Payment payment;
    private VendorOrder a;
    private VendorOrder b;

    @BeforeEach
    void setUp() {
        order = Order.builder().id(1L).orderCode("ORD26111200001").paymentMethod(PaymentMethod.COD)
                .status(PENDING).build();
        a = VendorOrder.builder().id(10L).code("ORD26111200001-1").status(PENDING)
                .totalAmount(new BigDecimal("130000")).build();
        b = VendorOrder.builder().id(11L).code("ORD26111200001-2").status(PENDING)
                .totalAmount(new BigDecimal("80000")).build();
        order.addVendorOrder(a);
        order.addVendorOrder(b);
        payment = Payment.builder().order(order).paymentMethod(PaymentMethod.COD).status(PaymentStatus.PENDING)
                .amount(new BigDecimal("210000")).build();
        order.setPayment(payment);
    }

    @Test
    void parentStatusIsTheSlowestActivePart() {
        service.changeStatus(a, CONFIRMED, null, VENDOR);
        assertEquals(PENDING, order.getStatus());
        assertNotNull(a.getConfirmedAt());

        service.changeStatus(b, CONFIRMED, null, VENDOR);
        assertEquals(CONFIRMED, order.getStatus());
    }

    @Test
    void vendorMustGiveReasonToCancelButAdminNeedNot() {
        assertThrows(IllegalArgumentException.class, () -> service.changeStatus(a, CANCELLED, "  ", VENDOR));
        assertEquals(PENDING, a.getStatus());
        assertDoesNotThrow(() -> service.changeStatus(b, CANCELLED, null, ADMIN));
        assertEquals("ADMIN", b.getCancelledBy());
    }

    @Test
    void cancellingUnpaidPartReducesAmountDueAndOtherPartsKeepGoing() {
        service.changeStatus(b, CANCELLED, " Hết hàng ", VENDOR);

        assertEquals(CANCELLED, b.getStatus());
        assertEquals("Hết hàng", b.getCancelReason());
        assertEquals("VENDOR", b.getCancelledBy());
        assertNotNull(b.getCancelledAt());
        assertEquals(0, payment.getAmount().compareTo(new BigDecimal("130000")));
        assertEquals(PENDING, order.getStatus());
        verify(refundService, never()).requestForCancelledVendorOrder(any(), any());
    }

    @Test
    void cancellingLastPartCancelsOrderAndKeepsAmountForReconciliation() {
        service.changeStatus(a, CANCELLED, "Hết hàng", VENDOR);
        service.changeStatus(b, CANCELLED, "Hết hàng", VENDOR);

        assertEquals(CANCELLED, order.getStatus());
        assertEquals(0, payment.getAmount().compareTo(new BigDecimal("80000")));
    }

    @Test
    void cancellingPaidPartRequestsRefundOfThatPart() {
        payment.setStatus(PaymentStatus.SUCCESS);
        payment.setTransactionCode("BANK-1");
        when(refundService.requestForCancelledVendorOrder(payment, b)).thenReturn(new Refund());

        service.changeStatus(b, CANCELLED, "Hết hàng", VENDOR);

        verify(refundService).requestForCancelledVendorOrder(payment, b);
        assertEquals(0, payment.getAmount().compareTo(new BigDecimal("210000")));
    }

    @Test
    void unpaidBankTransferCannotBePreparedOrShipped() {
        order.setPaymentMethod(PaymentMethod.BANK_TRANSFER);
        a.setStatus(CONFIRMED);

        assertThrows(IllegalArgumentException.class, () -> service.changeStatus(a, PROCESSING, null, VENDOR));

        payment.setStatus(PaymentStatus.SUCCESS);
        assertDoesNotThrow(() -> service.changeStatus(a, PROCESSING, null, VENDOR));
    }

    @Test
    void codIsMarkedPaidOnlyWhenEveryRemainingPartIsDelivered() {
        a.setStatus(SHIPPING);
        b.setStatus(SHIPPING);

        service.changeStatus(a, DELIVERED, null, VENDOR);
        assertEquals(SHIPPING, order.getStatus());
        assertEquals(PaymentStatus.PENDING, payment.getStatus());

        service.changeStatus(b, DELIVERED, null, VENDOR);
        assertEquals(DELIVERED, order.getStatus());
        assertEquals(PaymentStatus.SUCCESS, payment.getStatus());
        assertNotNull(payment.getPaidAt());
    }

    @Test
    void cancelledPartDoesNotHoldBackDelivery() {
        service.changeStatus(b, CANCELLED, "Hết hàng", VENDOR);
        a.setStatus(SHIPPING);

        service.changeStatus(a, DELIVERED, null, VENDOR);

        assertEquals(DELIVERED, order.getStatus());
        assertEquals(PaymentStatus.SUCCESS, payment.getStatus());
    }

    @Test
    void invalidStepIsRejected() {
        assertThrows(IllegalArgumentException.class, () -> service.changeStatus(a, SHIPPING, null, VENDOR));
        a.setStatus(SHIPPING);
        assertThrows(IllegalArgumentException.class, () -> service.changeStatus(a, CANCELLED, "x", VENDOR));
    }

    @Test
    void orderWithoutPartsKeepsItsOwnStatus() {
        Order legacy = Order.builder().status(OrderStatus.SHIPPING).build();
        legacy.syncStatusFromVendorOrders();
        assertEquals(SHIPPING, legacy.getStatus());
    }
}
