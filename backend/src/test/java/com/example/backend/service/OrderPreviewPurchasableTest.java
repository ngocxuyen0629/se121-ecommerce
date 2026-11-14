package com.example.backend.service;

import com.example.backend.entity.Cart;
import com.example.backend.entity.CartItem;
import com.example.backend.entity.Product;
import com.example.backend.repository.AddressRepository;
import com.example.backend.repository.OrderRepository;
import com.example.backend.repository.PaymentRepository;
import com.example.backend.repository.VoucherRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;
import java.util.ArrayList;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

// Xem trước đơn hàng cũng từ chối giỏ có sản phẩm không còn mua được (giống khi đặt hàng)
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class OrderPreviewPurchasableTest {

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

    @InjectMocks
    private OrderService service;

    @Test
    void previewRejectsCartWithUnpurchasableItem() {
        Product p = Product.builder().id(4L).name("Cải ngọt").price(new BigDecimal("20000")).build();
        CartItem item = CartItem.builder().id(1L).product(p).quantity(BigDecimal.ONE).build();
        Cart cart = Cart.builder().id(1L).items(new ArrayList<>()).build();
        cart.getItems().add(item);
        when(cartService.getOrCreateCart(7L)).thenReturn(cart);
        when(cartService.isPurchasable(item)).thenReturn(false);

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () -> service.preview(7L, null, null));
        assertTrue(ex.getMessage().contains("Cải ngọt"));
    }
}
