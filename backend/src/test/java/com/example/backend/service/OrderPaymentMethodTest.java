package com.example.backend.service;

import com.example.backend.dto.order.OrderDtos.CreateRequest;
import com.example.backend.enums.PaymentMethod;
import com.example.backend.repository.AddressRepository;
import com.example.backend.repository.OrderRepository;
import com.example.backend.repository.PaymentRepository;
import com.example.backend.repository.VoucherRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.verifyNoInteractions;

// VNPAY/MOMO chưa có cổng thanh toán: tạo đơn phải bị từ chối trước khi đụng tới giỏ, voucher hay đơn hàng
@ExtendWith(MockitoExtension.class)
class OrderPaymentMethodTest {

    @Mock private OrderRepository orderRepository;
    @Mock private AddressRepository addressRepository;
    @Mock private VoucherRepository voucherRepository;
    @Mock private CartService cartService;
    @Mock private VoucherService voucherService;
    @Mock private PaymentRepository paymentRepository;
    @Mock private PaymentService paymentService;
    @Mock private RefundService refundService;
    @Mock private OrderFulfillmentService fulfillmentService;
    @Mock private StockService stockService;

    private OrderService service;

    @BeforeEach
    void setUp() {
        service = new OrderService(orderRepository, addressRepository, voucherRepository, cartService, voucherService,
                paymentRepository, paymentService, refundService, fulfillmentService, stockService);
    }

    @ParameterizedTest
    @EnumSource(value = PaymentMethod.class, names = {"VNPAY", "MOMO"})
    void create_withUnsupportedGateway_isRejected_andNothingIsTouched(PaymentMethod method) {
        CreateRequest request = new CreateRequest(5L, method, "WELCOME10", null, null);

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> service.create(7L, request, null));

        assertEquals("Phương thức thanh toán này chưa được hỗ trợ. Vui lòng chọn COD hoặc chuyển khoản.",
                ex.getMessage());
        verifyNoInteractions(cartService, addressRepository, voucherRepository, orderRepository,
                paymentRepository, paymentService);
    }

    @ParameterizedTest
    @EnumSource(value = PaymentMethod.class, names = {"COD", "BANK_TRANSFER"})
    void supportedMethods_passTheCheck(PaymentMethod method) {
        assertDoesNotThrow(() -> OrderService.requireSupportedPaymentMethod(method));
    }
}
