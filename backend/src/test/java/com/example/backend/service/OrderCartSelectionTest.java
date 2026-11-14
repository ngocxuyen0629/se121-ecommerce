package com.example.backend.service;

import com.example.backend.dto.cart.CartDtos.LineRequest;
import com.example.backend.dto.order.OrderDtos.CreateRequest;
import com.example.backend.dto.order.OrderDtos.OrderResponse;
import com.example.backend.dto.order.OrderDtos.PreviewResponse;
import com.example.backend.entity.*;
import com.example.backend.enums.PaymentMethod;
import com.example.backend.enums.ProductStatus;
import com.example.backend.enums.ProductUnit;
import com.example.backend.enums.VendorStatus;
import com.example.backend.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

// Đặt hàng theo các dòng giỏ được chọn: chỉ đặt và chỉ bỏ khỏi giỏ đúng các dòng đó
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class OrderCartSelectionTest {

    private static final long CUSTOMER_ID = 7L;

    @Mock private OrderRepository orderRepository;
    @Mock private AddressRepository addressRepository;
    @Mock private VoucherRepository voucherRepository;
    @Mock private VoucherService voucherService;
    @Mock private PaymentRepository paymentRepository;
    @Mock private PaymentService paymentService;
    @Mock private RefundService refundService;
    @Mock private OrderFulfillmentService fulfillmentService;
    @Mock private CartRepository cartRepository;
    @Mock private CustomerRepository customerRepository;
    @Mock private ProductRepository productRepository;

    private OrderService service;
    private Cart cart;
    private CartItem lineA;
    private CartItem lineB;
    private CartItem lineC;

    @BeforeEach
    void setUp() {
        // CartService thật trên repository giả để kiểm tra đúng các dòng bị bỏ khỏi giỏ
        CartService cartService = new CartService(cartRepository, customerRepository, productRepository);
        service = new OrderService(orderRepository, addressRepository, voucherRepository, cartService, voucherService,
                paymentRepository, paymentService, refundService, fulfillmentService);

        Customer customer = Customer.builder().id(CUSTOMER_ID).name("Khách").build();
        cart = Cart.builder().id(1L).customer(customer).items(new ArrayList<>()).build();
        Vendor garden1 = Vendor.builder().id(100L).name("Vườn 1").status(VendorStatus.APPROVED).build();
        Vendor garden2 = Vendor.builder().id(200L).name("Vườn 2").status(VendorStatus.APPROVED).build();
        lineA = line(11L, product(1L, "Cà chua", "50000", garden1), "2");
        lineB = line(12L, product(2L, "Dưa leo", "20000", garden1), "1");
        lineC = line(13L, product(3L, "Bơ sáp", "400000", garden2), "1");

        Address address = Address.builder().id(5L).customer(customer).receiverName("A").receiverPhone("0900000000")
                .detailAddress("HCM").build();
        when(cartRepository.findByCustomerId(CUSTOMER_ID)).thenReturn(Optional.of(cart));
        when(cartRepository.save(any(Cart.class))).thenAnswer(inv -> inv.getArgument(0));
        when(addressRepository.findById(5L)).thenReturn(Optional.of(address));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    private Product product(long id, String name, String price, Vendor vendor) {
        return Product.builder().id(id).name(name).price(new BigDecimal(price)).unit(ProductUnit.KG)
                .status(ProductStatus.AVAILABLE).vendor(vendor).build();
    }

    private CartItem line(long id, Product p, String qty) {
        CartItem i = CartItem.builder().id(id).cart(cart).product(p).quantity(new BigDecimal(qty)).build();
        cart.getItems().add(i);
        return i;
    }

    private CreateRequest request(List<Long> ids) {
        return new CreateRequest(5L, PaymentMethod.COD, null, null, ids);
    }

    @Test
    void create_withSubset_ordersOnlySelectedLines_andKeepsOthersInCart() {
        OrderResponse res = service.create(CUSTOMER_ID, request(List.of(13L)), null);

        assertEquals(1, res.getItems().size());
        assertEquals(3L, res.getItems().get(0).getProductId());
        assertEquals(0, new BigDecimal("400000").compareTo(res.getSubtotal()));
        // Một nhà vườn, từ 300.000đ nên miễn phí vận chuyển
        assertEquals(1, res.getVendorOrders().size());
        assertEquals(0, BigDecimal.ZERO.compareTo(res.getShippingFee()));
        assertEquals(List.of(lineA, lineB), cart.getItems());
    }

    @Test
    void create_withoutIds_ordersWholeCart_andEmptiesIt() {
        OrderResponse res = service.create(CUSTOMER_ID, request(null), null);

        assertEquals(3, res.getItems().size());
        assertEquals(2, res.getVendorOrders().size());
        assertEquals(0, new BigDecimal("520000").compareTo(res.getSubtotal()));
        assertTrue(cart.getItems().isEmpty());
    }

    @Test
    void create_withIdNotInCart_isRejected_andNothingChanges() {
        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> service.create(CUSTOMER_ID, request(List.of(11L, 999L)), null));

        assertEquals(OrderService.STALE_CART_MESSAGE, ex.getMessage());
        verify(orderRepository, never()).save(any());
        assertEquals(3, cart.getItems().size());
    }

    @Test
    void create_unavailableLineOutsideSelection_doesNotBlockOrder() {
        lineB.getProduct().setStatus(ProductStatus.HIDDEN);

        OrderResponse res = service.create(CUSTOMER_ID, request(List.of(11L)), null);

        assertEquals(1, res.getItems().size());
        assertEquals(List.of(lineB, lineC), cart.getItems());
        // Chọn chính dòng không còn bán thì vẫn bị chặn
        assertThrows(IllegalArgumentException.class, () -> service.create(CUSTOMER_ID, request(List.of(12L)), null));
    }

    @Test
    void preview_withSubset_usesSelectedLinesOnly() {
        PreviewResponse res = service.preview(CUSTOMER_ID, null, List.of(11L, 12L));

        // 100.000 + 20.000 của một nhà vườn, dưới ngưỡng nên tính phí vận chuyển
        assertEquals(0, new BigDecimal("120000").compareTo(res.getSubtotal()));
        assertEquals(1, res.getGroups().size());
        assertEquals(0, OrderService.SHIPPING_FEE.compareTo(res.getShippingFee()));
        assertEquals(3, cart.getItems().size());
    }

    @Test
    void preview_withForeignId_isRejected() {
        assertThrows(IllegalArgumentException.class, () -> service.preview(CUSTOMER_ID, null, List.of(42L)));
    }

    // ===== Đặt theo items (productId, variantId, quantity): FE cập nhật localStorage trước, gọi API ngầm =====

    private void stubProducts(Product... products) {
        for (Product p : products) {
            when(productRepository.findByIdAndDeletedFalse(p.getId())).thenReturn(Optional.of(p));
        }
    }

    private static LineRequest item(long productId, String qty) {
        return new LineRequest(productId, null, new BigDecimal(qty));
    }

    private CreateRequest itemsRequest(List<LineRequest> items) {
        return new CreateRequest(5L, PaymentMethod.COD, null, null, null, items);
    }

    @Test
    void create_withItems_usesClientLinesEvenIfServerCartLagsBehind() {
        // Giỏ server: A(2), B(1), C(1). Client đã đổi C thành 3 và thêm D, nhưng request ngầm chưa tới server
        Product d = product(4L, "Rau muống", "15000", lineA.getProduct().getVendor());
        stubProducts(lineA.getProduct(), lineB.getProduct(), lineC.getProduct(), d);

        OrderResponse res = service.create(CUSTOMER_ID, itemsRequest(List.of(item(3L, "3"), item(4L, "1"))), null);

        // Số lượng theo client, giá theo DB: 3 x 400.000 + 15.000
        assertEquals(2, res.getItems().size());
        assertEquals(0, new BigDecimal("1215000").compareTo(res.getSubtotal()));
        // Chỉ bỏ C khỏi giỏ (D chưa có trên server thì không có gì để bỏ), A và B giữ nguyên
        assertEquals(List.of(lineA, lineB), cart.getItems());
    }

    @Test
    void create_withItems_ignoresClientPrice_andRejectsUnavailableOrDuplicate() {
        stubProducts(lineA.getProduct(), lineB.getProduct());
        lineB.getProduct().setStatus(ProductStatus.HIDDEN);

        assertThrows(IllegalArgumentException.class,
                () -> service.create(CUSTOMER_ID, itemsRequest(List.of(item(2L, "1"))), null));
        assertThrows(IllegalArgumentException.class,
                () -> service.create(CUSTOMER_ID, itemsRequest(List.of(item(1L, "1"), item(1L, "2"))), null));
        // Danh sách rỗng là "không chọn gì", không phải "đặt cả giỏ"
        assertThrows(IllegalArgumentException.class, () -> service.create(CUSTOMER_ID, itemsRequest(List.of()), null));
        verify(orderRepository, never()).save(any());
        assertEquals(3, cart.getItems().size());
    }

    @Test
    void preview_withItems_takesPrecedenceOverCartItemIds() {
        stubProducts(lineC.getProduct());

        PreviewResponse res = service.preview(CUSTOMER_ID, null, List.of(11L), List.of(item(3L, "1")));

        assertEquals(0, new BigDecimal("400000").compareTo(res.getSubtotal()));
        assertEquals(3, cart.getItems().size());
    }

    // ===== API giỏ theo dòng =====

    @Test
    void setLine_isAbsoluteAndIdempotent_removeLineIgnoresMissing() {
        CartService cartService = new CartService(cartRepository, customerRepository, productRepository);
        Product d = product(4L, "Rau muống", "15000", null);
        stubProducts(lineA.getProduct(), d);

        cartService.setLine(CUSTOMER_ID, item(4L, "2"));
        cartService.setLine(CUSTOMER_ID, item(4L, "2"));
        cartService.setLine(CUSTOMER_ID, item(1L, "5"));

        assertEquals(4, cart.getItems().size());
        assertEquals(0, new BigDecimal("2").compareTo(cart.getItems().get(3).getQuantity()));
        assertEquals(0, new BigDecimal("5").compareTo(lineA.getQuantity()));

        cartService.removeLine(CUSTOMER_ID, 4L, null);
        cartService.removeLine(CUSTOMER_ID, 4L, null);
        assertEquals(List.of(lineA, lineB, lineC), cart.getItems());
    }

    @Test
    void replace_mirrorsClientCart_andSkipsInvalidLines() {
        CartService cartService = new CartService(cartRepository, customerRepository, productRepository);
        Product hidden = product(5L, "Hết mùa", "10000", null);
        hidden.setStatus(ProductStatus.HIDDEN);
        stubProducts(lineA.getProduct(), hidden);

        var res = cartService.replace(CUSTOMER_ID, List.of(item(1L, "7"), item(5L, "1"), item(999L, "1")));

        // B, C bị bỏ vì client không còn; sản phẩm ẩn và không tồn tại bị bỏ qua thay vì lỗi cả request
        assertEquals(List.of(lineA), cart.getItems());
        assertEquals(0, new BigDecimal("7").compareTo(lineA.getQuantity()));
        assertEquals(1, res.getItems().size());
    }
}
