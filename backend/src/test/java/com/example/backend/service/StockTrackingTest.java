package com.example.backend.service;

import com.example.backend.dto.cart.CartDtos.AddItemRequest;
import com.example.backend.dto.cart.CartDtos.UpdateItemRequest;
import com.example.backend.entity.*;
import com.example.backend.enums.PaymentMethod;
import com.example.backend.enums.PaymentStatus;
import com.example.backend.enums.ProductStatus;
import com.example.backend.enums.ProductUnit;
import com.example.backend.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.cache.CacheManager;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static com.example.backend.enums.OrderStatus.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.*;

// Tồn kho không bắt buộc: trừ khi đặt (có khóa dòng), hoàn khi hủy, tự chuyển hết hàng / bán lại
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class StockTrackingTest {

    @Mock private ProductRepository productRepository;
    @Mock private ProductVariantRepository variantRepository;
    @Mock private CacheManager cacheManager;
    @Mock private RefundService refundService;
    @Mock private OrderRepository orderRepository;
    @Mock private PaymentRepository paymentRepository;
    @Mock private AddressRepository addressRepository;
    @Mock private VoucherRepository voucherRepository;
    @Mock private CartService mockCartService;
    @Mock private VoucherService voucherService;
    @Mock private PaymentService paymentService;
    @Mock private CartRepository cartRepository;
    @Mock private CustomerRepository customerRepository;

    private StockService stock;
    private OrderFulfillmentService fulfillment;

    @BeforeEach
    void setUp() {
        stock = new StockService(productRepository, variantRepository, cacheManager);
        fulfillment = new OrderFulfillmentService(refundService, orderRepository, paymentRepository, stock, voucherRepository);
        // Mặc định DB trả về đúng tồn kho đang có trên entity (test riêng sẽ đổi để mô phỏng dữ liệu mới hơn)
        when(productRepository.findStockByIdForUpdate(anyLong())).thenAnswer(inv -> products.stream()
                .filter(p -> p.getId().equals(inv.getArgument(0))).findFirst()
                .map(Product::getStockQuantity).orElse(null));
        when(variantRepository.findStockByIdForUpdate(anyLong())).thenAnswer(inv -> products.stream()
                .flatMap(p -> p.getVariants().stream())
                .filter(v -> v.getId().equals(inv.getArgument(0))).findFirst()
                .map(ProductVariant::getStockQuantity).orElse(null));
        when(variantRepository.findActiveStocks(anyLong())).thenAnswer(inv -> products.stream()
                .filter(p -> p.getId().equals(inv.getArgument(0)))
                .flatMap(p -> p.getActiveVariants().stream()).map(ProductVariant::getStockQuantity)
                .collect(ArrayList::new, ArrayList::add, ArrayList::addAll));
        when(productRepository.updateStatusIfCurrent(anyLong(), any(), any())).thenAnswer(inv -> products.stream()
                .anyMatch(p -> p.getId().equals(inv.getArgument(0)) && p.getStatus() == inv.getArgument(1)) ? 1 : 0);
    }

    private final List<Product> products = new ArrayList<>();

    private Product product(long id, String name, String stockQty) {
        Product p = Product.builder().id(id).name(name).price(new BigDecimal("50000")).unit(ProductUnit.KG)
                .status(ProductStatus.AVAILABLE).stockQuantity(stockQty == null ? null : new BigDecimal(stockQty))
                .build();
        products.add(p);
        return p;
    }

    private static ProductVariant variant(Product p, long id, String name, String stockQty) {
        ProductVariant v = ProductVariant.builder().id(id).product(p).name(name).price(new BigDecimal("30000"))
                .stockQuantity(stockQty == null ? null : new BigDecimal(stockQty)).build();
        p.getVariants().add(v);
        return v;
    }

    private static CartItem line(Product p, ProductVariant v, String qty) {
        return CartItem.builder().product(p).variant(v).quantity(new BigDecimal(qty)).build();
    }

    private static OrderItem item(Product p, ProductVariant v, String qty) {
        return OrderItem.builder().product(p).variant(v).productName(p.getName()).unitPrice(BigDecimal.ONE)
                .quantity(new BigDecimal(qty)).lineTotal(BigDecimal.ONE).build();
    }

    private static void assertQty(String expected, BigDecimal actual) {
        assertNotNull(actual);
        assertEquals(0, new BigDecimal(expected).compareTo(actual), "expected " + expected + " but was " + actual);
    }

    // ===== Đặt hàng =====

    @Test
    void reserveDecrementsTrackedStock() {
        Product tomato = product(1L, "Cà chua", "10");

        stock.reserve(List.of(line(tomato, null, "2.5")));

        assertQty("7.5", tomato.getStockQuantity());
        assertEquals(ProductStatus.AVAILABLE, tomato.getStatus());
        verify(productRepository).findStockByIdForUpdate(1L);
    }

    @Test
    void reserveUsesLatestValueReadUnderLock() {
        Product tomato = product(1L, "Cà chua", "10");
        // Đơn khác vừa trừ và commit: entity trong bộ nhớ vẫn là 10 nhưng DB còn 4
        when(productRepository.findStockByIdForUpdate(1L)).thenReturn(new BigDecimal("4"));

        stock.reserve(List.of(line(tomato, null, "3")));

        assertQty("1", tomato.getStockQuantity());
    }

    @Test
    void insufficientStockIsRejectedWithRemainingQuantity() {
        Product tomato = product(1L, "Cà chua", "2");

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> stock.reserve(List.of(line(tomato, null, "3"))));

        assertEquals("Sản phẩm \"Cà chua\" chỉ còn 2 kg", ex.getMessage());
        assertQty("2", tomato.getStockQuantity());
        assertEquals(ProductStatus.AVAILABLE, tomato.getStatus());
    }

    @Test
    void nullStockMeansUnlimited() {
        Product tomato = product(1L, "Cà chua", null);

        stock.reserve(List.of(line(tomato, null, "999")));
        assertDoesNotThrow(() -> StockService.checkAvailable(tomato, null, new BigDecimal("1000")));

        assertNull(tomato.getStockQuantity());
        assertEquals(ProductStatus.AVAILABLE, tomato.getStatus());
        verifyNoInteractions(productRepository, variantRepository);
    }

    @Test
    void sellingTheLastUnitMarksProductOutOfStock() {
        Product tomato = product(1L, "Cà chua", "3");
        Product melon = product(2L, "Dưa hấu", "5");
        melon.setStatus(ProductStatus.SEASONAL);

        stock.reserve(List.of(line(tomato, null, "3"), line(melon, null, "5")));

        assertQty("0", tomato.getStockQuantity());
        assertEquals(ProductStatus.OUT_OF_STOCK, tomato.getStatus());
        // Hàng theo mùa giữ nguyên trạng thái (vẫn bị chặn bởi tồn kho = 0)
        assertEquals(ProductStatus.SEASONAL, melon.getStatus());
    }

    @Test
    void locksRowsInIdOrderProductsBeforeVariants() {
        Product b = product(5L, "Bơ", "10");
        Product a = product(2L, "Ổi", null);
        ProductVariant a2 = variant(a, 22L, "Thùng", "4");
        ProductVariant a1 = variant(a, 21L, "Hộp", "4");

        stock.reserve(List.of(line(b, null, "1"), line(a, a2, "1"), line(a, a1, "1")));

        InOrder order = inOrder(productRepository, variantRepository);
        order.verify(productRepository).findStockByIdForUpdate(2L);
        order.verify(productRepository).findStockByIdForUpdate(5L);
        order.verify(variantRepository).findStockByIdForUpdate(21L);
        order.verify(variantRepository).findStockByIdForUpdate(22L);
    }

    // ===== Tồn kho theo phân loại =====

    @Test
    void variantStockIsUsedInsteadOfProductStock() {
        Product strawberry = product(4L, "Dâu tây", "100");
        strawberry.setUnit(ProductUnit.BOX);
        ProductVariant small = variant(strawberry, 11L, "Hộp 500g", "2");
        ProductVariant large = variant(strawberry, 12L, "Hộp 1kg", null);

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> stock.reserve(List.of(line(strawberry, small, "3"))));
        assertEquals("Sản phẩm \"Dâu tây - Hộp 500g\" chỉ còn 2 hộp", ex.getMessage());

        stock.reserve(List.of(line(strawberry, small, "2"), line(strawberry, large, "50")));
        assertQty("0", small.getStockQuantity());
        assertNull(large.getStockQuantity());
        assertQty("100", strawberry.getStockQuantity());
        // Còn phân loại không giới hạn nên sản phẩm vẫn bán
        assertEquals(ProductStatus.AVAILABLE, strawberry.getStatus());
    }

    @Test
    void allTrackedVariantsAtZeroMarksProductOutOfStock() {
        Product strawberry = product(4L, "Dâu tây", null);
        ProductVariant small = variant(strawberry, 11L, "Hộp 500g", "2");
        variant(strawberry, 12L, "Hộp 1kg", "0");
        ProductVariant removed = variant(strawberry, 13L, "Thùng", null);
        removed.setDeleted(true);

        stock.reserve(List.of(line(strawberry, small, "2")));

        assertEquals(ProductStatus.OUT_OF_STOCK, strawberry.getStatus());
    }

    // ===== Entity nạp trước khi khóa nên giữ số cũ =====

    /**
     * DB tách khỏi entity, mô phỏng Hibernate: chỉ ghi trường khác với lúc nạp (dirty checking), và tự flush trước mỗi
     * câu truy vấn. Tạo sau khi khai báo sản phẩm; sửa các map để giả lập giao dịch khác vừa commit.
     */
    private class FakeDb {
        final Map<Long, BigDecimal> stock = new HashMap<>();
        final Map<Long, BigDecimal> variantStock = new HashMap<>();
        final Map<Long, ProductStatus> status = new HashMap<>();
        private final Map<Object, Object> loaded = new HashMap<>();

        FakeDb() {
            for (Product p : products) {
                stock.put(p.getId(), p.getStockQuantity());
                status.put(p.getId(), p.getStatus());
                p.getVariants().forEach(v -> variantStock.put(v.getId(), v.getStockQuantity()));
            }
            flush();
            when(productRepository.findStockByIdForUpdate(anyLong())).thenAnswer(inv -> {
                flush();
                return stock.get(inv.<Long>getArgument(0));
            });
            when(variantRepository.findStockByIdForUpdate(anyLong())).thenAnswer(inv -> {
                flush();
                return variantStock.get(inv.<Long>getArgument(0));
            });
            when(productRepository.updateStock(anyLong(), any())).thenAnswer(inv -> {
                flush();
                stock.put(inv.getArgument(0), inv.getArgument(1));
                return 1;
            });
            when(variantRepository.updateStock(anyLong(), any())).thenAnswer(inv -> {
                flush();
                variantStock.put(inv.getArgument(0), inv.getArgument(1));
                return 1;
            });
            when(productRepository.updateStatusIfCurrent(anyLong(), any(), any())).thenAnswer(inv -> {
                flush();
                return status.replace(inv.<Long>getArgument(0), inv.getArgument(1), inv.getArgument(2)) ? 1 : 0;
            });
            when(variantRepository.findActiveStocks(anyLong())).thenAnswer(inv -> {
                flush();
                List<BigDecimal> res = new ArrayList<>();
                products.stream().filter(p -> p.getId().equals(inv.getArgument(0)))
                        .flatMap(p -> p.getActiveVariants().stream())
                        .forEach(v -> res.add(variantStock.get(v.getId())));
                return res;
            });
        }

        void flush() {
            for (Product p : products) {
                write("stock" + p.getId(), p.getId(), p.getStockQuantity(), stock);
                write("status" + p.getId(), p.getId(), p.getStatus(), status);
                p.getVariants().forEach(v -> write("variant" + v.getId(), v.getId(), v.getStockQuantity(), variantStock));
            }
        }

        private <T> void write(String field, Long id, T value, Map<Long, T> column) {
            if (loaded.containsKey(field) && !java.util.Objects.equals(loaded.get(field), value)) {
                column.put(id, value);
            }
            loaded.put(field, value);
        }
    }

    @Test
    void restoredStockEqualToStaleValueIsStillWritten() {
        Product tomato = product(1L, "Cà chua", "10");
        Product strawberry = product(4L, "Dâu tây", null);
        ProductVariant small = variant(strawberry, 11L, "Hộp 500g", "10");
        FakeDb db = new FakeDb();
        // Sau khi nạp entity (10), đơn khác mua 3 và commit; hoàn 3 thì ra đúng 10 như số cũ
        db.stock.put(1L, new BigDecimal("7"));
        db.variantStock.put(11L, new BigDecimal("7"));

        stock.restore(List.of(item(tomato, null, "3"), item(strawberry, small, "3")));
        db.flush();

        assertQty("10", db.stock.get(1L));
        assertQty("10", db.variantStock.get(11L));
        assertQty("10", tomato.getStockQuantity());
    }

    @Test
    void repeatedRestoresInOneTransactionAccumulate() {
        Product tomato = product(1L, "Cà chua", "10");
        Product melon = product(2L, "Dưa hấu", "5");
        FakeDb db = new FakeDb();
        db.stock.put(1L, new BigDecimal("0"));
        db.status.put(1L, ProductStatus.OUT_OF_STOCK);

        // Hủy đơn nhiều nhà vườn: mỗi đơn con gọi hoàn kho một lần trong cùng transaction
        stock.restore(List.of(item(tomato, null, "10")));
        stock.restore(List.of(item(melon, null, "1")));
        stock.restore(List.of(item(tomato, null, "2")));
        db.flush();

        assertQty("12", db.stock.get(1L));
        assertQty("6", db.stock.get(2L));
        assertEquals(ProductStatus.AVAILABLE, db.status.get(1L));
    }

    @Test
    void restoreReopensProductSoldOutAfterEntityWasLoaded() {
        Product tomato = product(1L, "Cà chua", "3");
        FakeDb db = new FakeDb();
        db.stock.put(1L, new BigDecimal("0"));
        db.status.put(1L, ProductStatus.OUT_OF_STOCK);

        stock.restore(List.of(item(tomato, null, "3")));
        db.flush();

        assertQty("3", db.stock.get(1L));
        assertEquals(ProductStatus.AVAILABLE, db.status.get(1L));
    }

    @Test
    void statusSetByVendorMeanwhileIsNotOverwritten() {
        Product tomato = product(1L, "Cà chua", "3");
        Product melon = product(2L, "Dưa hấu", "0");
        melon.setStatus(ProductStatus.OUT_OF_STOCK);
        FakeDb db = new FakeDb();
        db.status.put(1L, ProductStatus.HIDDEN);
        db.status.put(2L, ProductStatus.SEASONAL);

        stock.reserve(List.of(line(tomato, null, "3")));
        stock.restore(List.of(item(melon, null, "2")));
        db.flush();

        assertEquals(ProductStatus.HIDDEN, db.status.get(1L));
        assertEquals(ProductStatus.SEASONAL, db.status.get(2L));
    }

    @Test
    void soldOutDecisionUsesFreshStockOfOtherVariants() {
        Product strawberry = product(4L, "Dâu tây", null);
        ProductVariant small = variant(strawberry, 11L, "Hộp 500g", "2");
        variant(strawberry, 12L, "Hộp 1kg", "5");
        Product mango = product(5L, "Xoài", null);
        ProductVariant bag = variant(mango, 21L, "Túi", "2");
        variant(mango, 22L, "Thùng", "0");
        FakeDb db = new FakeDb();
        // Hộp 1kg vừa bán hết; Thùng vừa được chuyển sang không giới hạn
        db.variantStock.put(12L, new BigDecimal("0"));
        db.variantStock.put(22L, null);

        stock.reserve(List.of(line(strawberry, small, "2"), line(mango, bag, "2")));
        db.flush();

        assertEquals(ProductStatus.OUT_OF_STOCK, db.status.get(4L));
        assertEquals(ProductStatus.AVAILABLE, db.status.get(5L));
    }

    @Test
    void stockSwitchedToUnlimitedMeanwhileStaysUnlimited() {
        Product tomato = product(1L, "Cà chua", "10");
        FakeDb db = new FakeDb();
        db.stock.put(1L, null);

        stock.reserve(List.of(line(tomato, null, "50")));
        stock.restore(List.of(item(tomato, null, "50")));
        db.flush();

        assertNull(db.stock.get(1L));
        assertEquals(ProductStatus.AVAILABLE, db.status.get(1L));
        verify(productRepository, never()).updateStock(anyLong(), any());
    }

    // ===== Giỏ hàng / xem trước: chặn sớm, không khóa =====

    @Test
    void cartRejectsQuantityAboveStock() {
        Product tomato = product(1L, "Cà chua", "5");
        Cart cart = Cart.builder().id(1L).items(new ArrayList<>()).build();
        when(cartRepository.findByCustomerId(7L)).thenReturn(Optional.of(cart));
        when(cartRepository.save(any(Cart.class))).thenAnswer(inv -> inv.getArgument(0));
        when(productRepository.findByIdAndDeletedFalse(1L)).thenReturn(Optional.of(tomato));
        CartService cartService = new CartService(cartRepository, customerRepository, productRepository);

        AddItemRequest add = new AddItemRequest(1L, null, new BigDecimal("4"));
        var res = cartService.addItem(7L, add);
        assertQty("5", res.getItems().get(0).getStockQuantity());

        // Cộng dồn vượt tồn kho
        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> cartService.addItem(7L, new AddItemRequest(1L, null, new BigDecimal("2"))));
        assertEquals("Sản phẩm \"Cà chua\" chỉ còn 5 kg", ex.getMessage());

        cart.getItems().get(0).setId(99L);
        assertThrows(IllegalArgumentException.class,
                () -> cartService.updateQuantity(7L, 99L, new UpdateItemRequest(new BigDecimal("6"))));
        assertQty("4", cart.getItems().get(0).getQuantity());
        verify(productRepository, never()).findStockByIdForUpdate(anyLong());
    }

    @Test
    void checkoutPreviewRejectsQuantityAboveStock() {
        Product tomato = product(1L, "Cà chua", "1");
        Cart cart = Cart.builder().id(1L).items(new ArrayList<>(List.of(line(tomato, null, "2")))).build();
        when(mockCartService.getOrCreateCart(7L)).thenReturn(cart);
        when(mockCartService.isPurchasable(any(CartItem.class))).thenReturn(true);
        OrderService orders = orderService(mockCartService);

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> orders.preview(7L, null, null));
        assertEquals("Sản phẩm \"Cà chua\" chỉ còn 1 kg", ex.getMessage());
    }

    // ===== Hủy đơn: hoàn tồn kho =====

    private Order orderWith(Product p, ProductVariant v, String qty, VendorOrder... parts) {
        Order order = Order.builder().id(1L).orderCode("ORD26111400001").paymentMethod(PaymentMethod.COD)
                .customer(Customer.builder().id(7L).build()).status(PENDING).build();
        for (VendorOrder vo : parts) {
            order.addVendorOrder(vo);
        }
        OrderItem it = item(p, v, qty);
        order.addItem(it);
        if (parts.length > 0) {
            parts[0].addItem(it);
        }
        order.setPayment(Payment.builder().order(order).paymentMethod(PaymentMethod.COD)
                .status(PaymentStatus.PENDING).amount(new BigDecimal("100000")).build());
        when(orderRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(order));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));
        return order;
    }

    private static VendorOrder part(long id) {
        return VendorOrder.builder().id(id).code("ORD26111400001-" + id).status(PENDING)
                .totalAmount(new BigDecimal("100000")).build();
    }

    private OrderService orderService(CartService cartService) {
        return new OrderService(orderRepository, addressRepository, voucherRepository, cartService, voucherService,
                paymentRepository, paymentService, refundService, fulfillment, stock);
    }

    @Test
    void vendorCancelRestoresStockAndPutsProductBackOnSaleOnlyOnce() {
        Product tomato = product(1L, "Cà chua", "0");
        tomato.setStatus(ProductStatus.OUT_OF_STOCK);
        VendorOrder vo = part(10L);
        orderWith(tomato, null, "3", vo);

        fulfillment.changeStatus(vo, CANCELLED, "Không giao kịp", OrderFulfillmentService.Actor.VENDOR);

        assertQty("3", tomato.getStockQuantity());
        assertEquals(ProductStatus.AVAILABLE, tomato.getStatus());
        // Hủy lại lần nữa bị chặn bởi luồng trạng thái nên không cộng thêm
        assertThrows(IllegalArgumentException.class,
                () -> fulfillment.changeStatus(vo, CANCELLED, "Lần nữa", OrderFulfillmentService.Actor.VENDOR));
        assertQty("3", tomato.getStockQuantity());
    }

    @Test
    void restoreLeavesHiddenProductHidden() {
        Product tomato = product(1L, "Cà chua", "0");
        tomato.setStatus(ProductStatus.HIDDEN);
        VendorOrder vo = part(10L);
        orderWith(tomato, null, "2", vo);

        fulfillment.changeStatus(vo, CANCELLED, null, OrderFulfillmentService.Actor.ADMIN);

        assertQty("2", tomato.getStockQuantity());
        assertEquals(ProductStatus.HIDDEN, tomato.getStatus());
    }

    @Test
    void customerCancelRestoresVariantStock() {
        Product strawberry = product(4L, "Dâu tây", null);
        strawberry.setStatus(ProductStatus.OUT_OF_STOCK);
        ProductVariant small = variant(strawberry, 11L, "Hộp 500g", "0");
        VendorOrder vo = part(10L);
        orderWith(strawberry, small, "2", vo);

        orderService(mockCartService).cancelByCustomer(7L, 1L, "Tôi đặt nhầm");

        assertEquals(CANCELLED, vo.getStatus());
        assertQty("2", small.getStockQuantity());
        assertEquals(ProductStatus.AVAILABLE, strawberry.getStatus());
        verify(variantRepository).findStockByIdForUpdate(11L);
    }

    @Test
    void legacyOrderCancelRestoresStock() {
        Product tomato = product(1L, "Cà chua", "1");
        orderWith(tomato, null, "4");

        orderService(mockCartService).cancelByCustomer(7L, 1L, "Tôi đặt nhầm");

        assertQty("5", tomato.getStockQuantity());
    }

    @Test
    void untrackedItemsAreIgnoredOnCancel() {
        Product tomato = product(1L, "Cà chua", null);
        VendorOrder vo = part(10L);
        orderWith(tomato, null, "4", vo);

        fulfillment.changeStatus(vo, CANCELLED, null, OrderFulfillmentService.Actor.ADMIN);

        assertNull(tomato.getStockQuantity());
        verifyNoInteractions(productRepository, variantRepository);
    }
}
