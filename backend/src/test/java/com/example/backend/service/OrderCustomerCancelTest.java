package com.example.backend.service;

import com.example.backend.dto.order.OrderDtos.OrderResponse;
import com.example.backend.entity.Customer;
import com.example.backend.entity.Order;
import com.example.backend.entity.Payment;
import com.example.backend.entity.Refund;
import com.example.backend.entity.VendorOrder;
import com.example.backend.entity.Voucher;
import com.example.backend.enums.PaymentMethod;
import com.example.backend.enums.PaymentStatus;
import com.example.backend.exception.ResourceNotFoundException;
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
import java.util.Optional;

import static com.example.backend.enums.OrderStatus.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

// Khách tự hủy đơn: đi qua đúng luồng hủy đơn con chung của OrderFulfillmentService (dùng bản thật, không mock)
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class OrderCustomerCancelTest {

    private static final long CUSTOMER_ID = 7L;
    private static final long ORDER_ID = 1L;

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

        order = Order.builder().id(ORDER_ID).orderCode("ORD26111400001").paymentMethod(PaymentMethod.COD)
                .customer(Customer.builder().id(CUSTOMER_ID).build()).status(PENDING)
                .totalAmount(new BigDecimal("210000")).build();
        a = VendorOrder.builder().id(10L).code("ORD26111400001-1").status(CONFIRMED)
                .totalAmount(new BigDecimal("130000")).build();
        b = VendorOrder.builder().id(11L).code("ORD26111400001-2").status(PENDING)
                .totalAmount(new BigDecimal("80000")).build();
        order.addVendorOrder(a);
        order.addVendorOrder(b);
        payment = Payment.builder().order(order).paymentMethod(PaymentMethod.COD).status(PaymentStatus.PENDING)
                .amount(new BigDecimal("210000")).build();
        order.setPayment(payment);

        when(orderRepository.findByIdForUpdate(ORDER_ID)).thenReturn(Optional.of(order));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void customerCancelsEveryActivePartThroughSharedPath() {
        OrderResponse res = service.cancelByCustomer(CUSTOMER_ID, ORDER_ID, "  Tôi không còn nhu cầu ");

        assertEquals(CANCELLED, res.getStatus());
        assertEquals(CANCELLED, order.getStatus());
        for (VendorOrder vo : order.getVendorOrders()) {
            assertEquals(CANCELLED, vo.getStatus());
            assertEquals("CUSTOMER", vo.getCancelledBy());
            assertEquals("Tôi không còn nhu cầu", vo.getCancelReason());
            assertNotNull(vo.getCancelledAt());
        }
        // Khóa đơn trước khi đổi trạng thái
        verify(paymentRepository).findByOrderIdForUpdate(ORDER_ID);
        verify(orderRepository).save(order);
        // Chưa thanh toán: không có gì để hoàn
        verifyNoInteractions(refundService);
    }

    @Test
    void paidOrderIsRefundedOncePerPartAndNotAgainAtOrderLevel() {
        payment.setStatus(PaymentStatus.SUCCESS);
        payment.setTransactionCode("BANK-1");
        when(refundService.requestForCancelledVendorOrder(eq(payment), any())).thenReturn(new Refund());

        service.cancelByCustomer(CUSTOMER_ID, ORDER_ID, "Tôi đặt nhầm sản phẩm");

        verify(refundService).requestForCancelledVendorOrder(payment, a);
        verify(refundService).requestForCancelledVendorOrder(payment, b);
        verify(refundService, never()).requestForCancelledOrder(any());
    }

    @Test
    void alreadyCancelledPartIsLeftUntouched() {
        b.setStatus(CANCELLED);
        b.setCancelledBy("VENDOR");
        b.setCancelReason("Hết hàng");
        order.syncStatusFromVendorOrders();

        service.cancelByCustomer(CUSTOMER_ID, ORDER_ID, "Lý do khác");

        assertEquals(CANCELLED, order.getStatus());
        assertEquals("CUSTOMER", a.getCancelledBy());
        assertEquals("VENDOR", b.getCancelledBy());
        assertEquals("Hết hàng", b.getCancelReason());
    }

    @Test
    void cannotCancelOnceAnyPartIsBeingPrepared() {
        b.setStatus(PROCESSING);
        order.syncStatusFromVendorOrders();

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> service.cancelByCustomer(CUSTOMER_ID, ORDER_ID, "Tôi không còn nhu cầu"));

        assertEquals(OrderService.NOT_CANCELLABLE_MESSAGE, ex.getMessage());
        assertEquals(CONFIRMED, a.getStatus());
        assertNull(a.getCancelledBy());
        verify(orderRepository, never()).save(any());
        verifyNoInteractions(voucherRepository, refundService);
    }

    @Test
    void cannotCancelTwice() {
        a.setStatus(CANCELLED);
        b.setStatus(CANCELLED);
        order.syncStatusFromVendorOrders();

        assertThrows(IllegalArgumentException.class,
                () -> service.cancelByCustomer(CUSTOMER_ID, ORDER_ID, "Tôi không còn nhu cầu"));
        verifyNoInteractions(voucherRepository);
    }

    @Test
    void cannotCancelAnotherCustomersOrder() {
        assertThrows(ResourceNotFoundException.class,
                () -> service.cancelByCustomer(99L, ORDER_ID, "Tôi không còn nhu cầu"));

        assertEquals(CONFIRMED, a.getStatus());
        assertEquals(PENDING, b.getStatus());
        verify(orderRepository, never()).save(any());
        verifyNoInteractions(voucherRepository, refundService);
    }

    @Test
    void reasonIsRequired() {
        assertThrows(IllegalArgumentException.class, () -> service.cancelByCustomer(CUSTOMER_ID, ORDER_ID, "   "));
        assertThrows(IllegalArgumentException.class,
                () -> service.cancelByCustomer(CUSTOMER_ID, ORDER_ID, "x".repeat(501)));
        assertEquals(PENDING, b.getStatus());
    }

    @Test
    void voucherUsageIsGivenBack() {
        order.setVoucherCode("WELCOME10");
        Voucher v = Voucher.builder().code("WELCOME10").usedCount(3).build();
        when(voucherRepository.findByCodeForUpdate("WELCOME10")).thenReturn(Optional.of(v));

        service.cancelByCustomer(CUSTOMER_ID, ORDER_ID, "Tôi không còn nhu cầu");

        assertEquals(2, v.getUsedCount());
        verify(voucherRepository).findByCodeForUpdate("WELCOME10");
        verify(voucherRepository).save(v);
    }

    @Test
    void voucherUsageNeverGoesBelowZero() {
        order.setVoucherCode("WELCOME10");
        Voucher v = Voucher.builder().code("WELCOME10").usedCount(0).build();
        when(voucherRepository.findByCodeForUpdate("WELCOME10")).thenReturn(Optional.of(v));

        service.cancelByCustomer(CUSTOMER_ID, ORDER_ID, "Tôi không còn nhu cầu");

        assertEquals(0, v.getUsedCount());
    }

    @Test
    void orderWithoutVoucherDoesNotTouchVouchers() {
        service.cancelByCustomer(CUSTOMER_ID, ORDER_ID, "Tôi không còn nhu cầu");

        verifyNoInteractions(voucherRepository);
    }
}
