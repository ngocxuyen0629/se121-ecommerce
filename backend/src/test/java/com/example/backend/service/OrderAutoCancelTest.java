package com.example.backend.service;

import com.example.backend.entity.Customer;
import com.example.backend.entity.Order;
import com.example.backend.entity.OrderItem;
import com.example.backend.entity.Payment;
import com.example.backend.entity.VendorOrder;
import com.example.backend.entity.Voucher;
import com.example.backend.enums.PaymentMethod;
import com.example.backend.enums.PaymentStatus;
import com.example.backend.repository.AddressRepository;
import com.example.backend.repository.OrderRepository;
import com.example.backend.repository.PaymentRepository;
import com.example.backend.repository.VoucherRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;

import static com.example.backend.enums.OrderStatus.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

// Tự hủy đơn chuyển khoản quá hạn: đi qua đúng luồng hủy chung (OrderFulfillmentService thật, StockService mock)
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class OrderAutoCancelTest {

    private static final long ORDER_ID = 1L;
    private static final LocalDateTime CUTOFF = LocalDateTime.of(2026, 11, 14, 10, 0);

    @Mock
    private OrderRepository orderRepository;
    @Mock
    private AddressRepository addressRepository;
    @Mock
    private VoucherRepository voucherRepository;
    @Mock
    private CartService cartService;
    @Mock
    private VoucherService voucherService;
    @Mock
    private PaymentRepository paymentRepository;
    @Mock
    private PaymentService paymentService;
    @Mock
    private RefundService refundService;
    @Mock
    private StockService stockService;

    private OrderService service;
    private Order order;
    private Payment payment;
    private VendorOrder a;
    private VendorOrder b;

    @BeforeEach
    void setUp() {
        OrderFulfillmentService fulfillment = new OrderFulfillmentService(refundService, orderRepository, paymentRepository,
                stockService, voucherRepository);
        service = new OrderService(orderRepository, addressRepository, voucherRepository, cartService, voucherService,
                paymentRepository, paymentService, refundService, fulfillment, stockService);

        order = Order.builder().id(ORDER_ID).orderCode("ORD26111400001").paymentMethod(PaymentMethod.BANK_TRANSFER)
                .customer(Customer.builder().id(7L).build()).status(PENDING)
                .createdAt(CUTOFF.minusMinutes(5))
                .totalAmount(new BigDecimal("210000")).build();
        a = VendorOrder.builder().id(10L).code("ORD26111400001-1").status(CONFIRMED)
                .totalAmount(new BigDecimal("130000")).build();
        b = VendorOrder.builder().id(11L).code("ORD26111400001-2").status(PENDING)
                .totalAmount(new BigDecimal("80000")).build();
        a.addItem(OrderItem.builder().id(100L).quantity(new BigDecimal("2")).build());
        b.addItem(OrderItem.builder().id(101L).quantity(BigDecimal.ONE).build());
        order.addVendorOrder(a);
        order.addVendorOrder(b);
        payment = Payment.builder().order(order).paymentMethod(PaymentMethod.BANK_TRANSFER).status(PaymentStatus.PENDING)
                .amount(new BigDecimal("210000")).build();
        order.setPayment(payment);

        when(orderRepository.findByIdForUpdate(ORDER_ID)).thenReturn(Optional.of(order));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void overdueUnpaidTransferIsCancelledThroughSharedPath() {
        order.setVoucherCode("WELCOME10");
        Voucher v = Voucher.builder().code("WELCOME10").usedCount(3).build();
        when(voucherRepository.findByCodeForUpdate("WELCOME10")).thenReturn(Optional.of(v));

        assertTrue(service.cancelIfUnpaidOverdue(ORDER_ID, CUTOFF));

        // Khóa đơn (thanh toán trước rồi tới đơn) trước khi kiểm tra lại
        verify(paymentRepository).findByOrderIdForUpdate(ORDER_ID);
        assertEquals(CANCELLED, order.getStatus());
        for (VendorOrder vo : order.getVendorOrders()) {
            assertEquals(CANCELLED, vo.getStatus());
            assertEquals("ADMIN", vo.getCancelledBy());
            assertEquals(OrderService.AUTO_CANCEL_REASON, vo.getCancelReason());
            assertNotNull(vo.getCancelledAt());
        }
        // Tồn kho được hoàn qua đúng luồng hủy đơn con
        verify(stockService).restore(a.getItems());
        verify(stockService).restore(b.getItems());
        // Trả lại lượt voucher
        assertEquals(2, v.getUsedCount());
        verify(voucherRepository).save(v);
        // Chưa thu tiền: không hoàn tiền, thanh toán giữ PENDING như khi hủy thủ công
        verifyNoInteractions(refundService);
        assertEquals(PaymentStatus.PENDING, payment.getStatus());
        verify(orderRepository).save(order);
    }

    @Test
    void legacyOrderWithoutVendorOrdersIsCancelledAtOrderLevel() {
        order.getVendorOrders().clear();
        order.setStatus(PENDING);
        order.addItem(OrderItem.builder().id(200L).quantity(BigDecimal.ONE).build());

        assertTrue(service.cancelIfUnpaidOverdue(ORDER_ID, CUTOFF));

        assertEquals(CANCELLED, order.getStatus());
        verify(stockService).restore(order.getItems());
    }

    @Test
    void orderPaidMeanwhileIsSkipped() {
        payment.setStatus(PaymentStatus.SUCCESS);

        assertFalse(service.cancelIfUnpaidOverdue(ORDER_ID, CUTOFF));

        assertUntouched();
    }

    @Test
    void codOrderIsNotTouched() {
        order.setPaymentMethod(PaymentMethod.COD);
        payment.setPaymentMethod(PaymentMethod.COD);

        assertFalse(service.cancelIfUnpaidOverdue(ORDER_ID, CUTOFF));

        assertUntouched();
    }

    @Test
    void orderNotYetOverdueIsNotTouched() {
        order.setCreatedAt(CUTOFF.plusMinutes(1));

        assertFalse(service.cancelIfUnpaidOverdue(ORDER_ID, CUTOFF));

        assertUntouched();
    }

    @Test
    void nonPendingPaymentIsNotTouched() {
        payment.setStatus(PaymentStatus.FAILED);
        assertFalse(service.cancelIfUnpaidOverdue(ORDER_ID, CUTOFF));
        payment.setStatus(PaymentStatus.REFUNDED);
        assertFalse(service.cancelIfUnpaidOverdue(ORDER_ID, CUTOFF));

        assertUntouched();
    }

    @Test
    void alreadyCancelledOrderIsNotTouched() {
        a.setStatus(CANCELLED);
        b.setStatus(CANCELLED);
        order.syncStatusFromVendorOrders();

        assertFalse(service.cancelIfUnpaidOverdue(ORDER_ID, CUTOFF));

        verify(orderRepository, never()).save(any());
        verifyNoInteractions(stockService, voucherRepository, refundService);
    }

    @Test
    void partAlreadyBeingPreparedIsNotTouched() {
        b.setStatus(PROCESSING);
        order.syncStatusFromVendorOrders();

        assertFalse(service.cancelIfUnpaidOverdue(ORDER_ID, CUTOFF));

        assertEquals(CONFIRMED, a.getStatus());
        assertEquals(PROCESSING, b.getStatus());
        verify(orderRepository, never()).save(any());
        verifyNoInteractions(stockService, voucherRepository, refundService);
    }

    private void assertUntouched() {
        assertEquals(CONFIRMED, a.getStatus());
        assertEquals(PENDING, b.getStatus());
        assertNull(a.getCancelledBy());
        verify(orderRepository, never()).save(any());
        verifyNoInteractions(stockService, voucherRepository, refundService);
    }
}
