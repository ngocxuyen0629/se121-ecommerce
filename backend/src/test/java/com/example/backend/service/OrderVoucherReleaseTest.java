package com.example.backend.service;

import com.example.backend.entity.Customer;
import com.example.backend.entity.Order;
import com.example.backend.entity.Payment;
import com.example.backend.entity.Vendor;
import com.example.backend.entity.VendorOrder;
import com.example.backend.entity.Voucher;
import com.example.backend.enums.OrderStatus;
import com.example.backend.enums.PaymentMethod;
import com.example.backend.enums.PaymentStatus;
import com.example.backend.repository.AddressRepository;
import com.example.backend.repository.OrderRepository;
import com.example.backend.repository.PaymentRepository;
import com.example.backend.repository.VendorOrderRepository;
import com.example.backend.repository.VoucherRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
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

// Lượt voucher được trả lại đúng một lần khi cả đơn bị hủy, dù nhà vườn, admin hay khách hủy (OrderFulfillmentService thật)
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class OrderVoucherReleaseTest {

    private static final long CUSTOMER_ID = 7L;
    private static final long ORDER_ID = 1L;

    @Mock private OrderRepository orderRepository;
    @Mock private AddressRepository addressRepository;
    @Mock private VoucherRepository voucherRepository;
    @Mock private CartService cartService;
    @Mock private VoucherService voucherService;
    @Mock private PaymentRepository paymentRepository;
    @Mock private PaymentService paymentService;
    @Mock private RefundService refundService;
    @Mock private StockService stockService;
    @Mock private VendorOrderRepository vendorOrderRepository;
    @Mock private VendorService vendorService;

    private OrderService service;
    private VendorOrderService vendorOrderService;
    private Order order;
    private VendorOrder a;
    private VendorOrder b;
    private Voucher voucher;

    @BeforeEach
    void setUp() {
        OrderFulfillmentService fulfillment = new OrderFulfillmentService(refundService, orderRepository, paymentRepository,
                stockService, voucherRepository);
        service = new OrderService(orderRepository, addressRepository, voucherRepository, cartService, voucherService,
                paymentRepository, paymentService, refundService, fulfillment, stockService);
        vendorOrderService = new VendorOrderService(vendorOrderRepository, vendorService, fulfillment);

        order = Order.builder().id(ORDER_ID).orderCode("ORD26111400001").paymentMethod(PaymentMethod.COD)
                .customer(Customer.builder().id(CUSTOMER_ID).build()).status(PENDING).voucherCode("WELCOME10")
                .totalAmount(new BigDecimal("210000")).build();
        a = VendorOrder.builder().id(10L).code("ORD26111400001-1").status(PENDING)
                .totalAmount(new BigDecimal("130000")).build();
        b = VendorOrder.builder().id(11L).code("ORD26111400001-2").status(PENDING)
                .totalAmount(new BigDecimal("80000")).build();
        order.addVendorOrder(a);
        order.addVendorOrder(b);
        order.setPayment(Payment.builder().order(order).paymentMethod(PaymentMethod.COD).status(PaymentStatus.PENDING)
                .amount(new BigDecimal("210000")).build());
        voucher = Voucher.builder().code("WELCOME10").usedCount(3).build();

        when(orderRepository.findByIdForUpdate(ORDER_ID)).thenReturn(Optional.of(order));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));
        when(voucherRepository.findByCodeForUpdate("WELCOME10")).thenReturn(Optional.of(voucher));
        when(vendorOrderRepository.save(any(VendorOrder.class))).thenAnswer(inv -> inv.getArgument(0));
        for (long vendorId : new long[] { 100L, 200L }) {
            when(vendorService.getApprovedVendor(vendorId)).thenReturn(Vendor.builder().id(vendorId).build());
        }
        when(vendorOrderRepository.findOrderIdByIdAndVendorId(10L, 100L)).thenReturn(Optional.of(ORDER_ID));
        when(vendorOrderRepository.findOrderIdByIdAndVendorId(11L, 200L)).thenReturn(Optional.of(ORDER_ID));
    }

    private void assertReleasedOnce() {
        assertEquals(CANCELLED, order.getStatus());
        assertEquals(2, voucher.getUsedCount());
        verify(voucherRepository, times(1)).save(voucher);
    }

    @Test
    void vendorCancelReleasesOnlyWhenTheLastPartIsCancelled() {
        vendorOrderService.updateStatus(100L, 10L, CANCELLED, "Hết hàng");
        assertEquals(PENDING, order.getStatus());
        assertEquals(3, voucher.getUsedCount(), "đơn mới hủy một phần thì chưa trả lượt voucher");
        verifyNoInteractions(voucherRepository);

        vendorOrderService.updateStatus(200L, 11L, CANCELLED, "Hết hàng");
        assertReleasedOnce();
    }

    @Test
    void adminCancellingWholeOrderReleasesOnceAfterStockIsRestored() {
        service.updateOrderStatusForAdmin(ORDER_ID, CANCELLED, null);

        assertReleasedOnce();
        // Thứ tự khóa: tồn kho của mọi phần trước, voucher sau cùng (giống lúc đặt hàng)
        InOrder locks = inOrder(stockService, voucherRepository);
        locks.verify(stockService, times(2)).restore(any());
        locks.verify(voucherRepository).findByCodeForUpdate("WELCOME10");
    }

    @Test
    void adminCancellingPartsOneByOneReleasesOnce() {
        service.updateVendorOrderStatusForAdmin(ORDER_ID, 10L, CANCELLED, null);
        verifyNoInteractions(voucherRepository);

        service.updateVendorOrderStatusForAdmin(ORDER_ID, 11L, CANCELLED, null);
        assertReleasedOnce();

        // Hủy lại đơn đã hủy bị từ chối nên không trả thêm lượt
        assertThrows(IllegalArgumentException.class,
                () -> service.updateVendorOrderStatusForAdmin(ORDER_ID, 11L, CANCELLED, null));
        assertThrows(IllegalArgumentException.class, () -> service.updateOrderStatusForAdmin(ORDER_ID, CANCELLED, null));
        assertReleasedOnce();
    }

    @Test
    void partialCancelThenDeliveryKeepsVoucherUsed() {
        service.updateVendorOrderStatusForAdmin(ORDER_ID, 10L, CANCELLED, null);
        for (OrderStatus next : new OrderStatus[] { CONFIRMED, PROCESSING, SHIPPING, DELIVERED }) {
            service.updateVendorOrderStatusForAdmin(ORDER_ID, 11L, next, null);
        }

        assertEquals(DELIVERED, order.getStatus());
        assertEquals(3, voucher.getUsedCount());
        verifyNoInteractions(voucherRepository);
    }

    @Test
    void customerCancelReleasesOnce() {
        service.cancelByCustomer(CUSTOMER_ID, ORDER_ID, "Tôi không còn nhu cầu");

        assertReleasedOnce();
    }

    @Test
    void customerCancellingTheRestAfterVendorCancelReleasesOnce() {
        vendorOrderService.updateStatus(100L, 10L, CANCELLED, "Hết hàng");
        service.cancelByCustomer(CUSTOMER_ID, ORDER_ID, "Tôi không còn nhu cầu");

        assertReleasedOnce();
    }

    @Test
    void legacyOrderWithoutPartsReleasesOnceForAdminAndCustomer() {
        order.getVendorOrders().clear();
        service.updateOrderStatusForAdmin(ORDER_ID, CANCELLED, null);
        assertReleasedOnce();

        order.setStatus(PENDING);
        service.cancelByCustomer(CUSTOMER_ID, ORDER_ID, "Tôi không còn nhu cầu");
        assertEquals(1, voucher.getUsedCount());
        verify(voucherRepository, times(2)).save(voucher);
    }
}
