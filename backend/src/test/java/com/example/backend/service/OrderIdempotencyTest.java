package com.example.backend.service;

import com.example.backend.dto.order.OrderDtos.CreateRequest;
import com.example.backend.enums.PaymentMethod;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class OrderIdempotencyTest {

    private static CreateRequest request(long address, PaymentMethod method, String voucher, String note) {
        return new CreateRequest(address, method, voucher, note, null);
    }

    @Test
    void selectedCartItemsArePartOfFingerprint() {
        CreateRequest all = request(1, PaymentMethod.COD, null, null);
        CreateRequest some = request(1, PaymentMethod.COD, null, null);
        some.setCartItemIds(java.util.List.of(5L, 3L));
        CreateRequest sameSome = request(1, PaymentMethod.COD, null, null);
        sameSome.setCartItemIds(java.util.List.of(3L, 5L, 3L));
        CreateRequest other = request(1, PaymentMethod.COD, null, null);
        other.setCartItemIds(java.util.List.of(3L));
        CreateRequest empty = request(1, PaymentMethod.COD, null, null);
        empty.setCartItemIds(java.util.List.of());

        assertNotEquals(OrderService.fingerprint(all), OrderService.fingerprint(some));
        assertEquals(OrderService.fingerprint(some), OrderService.fingerprint(sameSome));
        assertNotEquals(OrderService.fingerprint(some), OrderService.fingerprint(other));
        // Danh sách rỗng = cả giỏ, khớp với đơn cũ không gửi cartItemIds
        assertEquals(OrderService.fingerprint(all), OrderService.fingerprint(empty));
    }

    @Test
    void sameRequestHasSameFingerprintRegardlessOfCaseAndWhitespace() {
        String a = OrderService.fingerprint(request(1, PaymentMethod.COD, "WELCOME10", "giao sáng"));
        String b = OrderService.fingerprint(request(1, PaymentMethod.COD, " welcome10 ", " giao sáng "));
        assertEquals(a, b);
        assertEquals(64, a.length());
    }

    @Test
    void anyDifferentFieldChangesFingerprint() {
        String base = OrderService.fingerprint(request(1, PaymentMethod.COD, null, null));
        assertNotEquals(base, OrderService.fingerprint(request(2, PaymentMethod.COD, null, null)));
        assertNotEquals(base, OrderService.fingerprint(request(1, PaymentMethod.BANK_TRANSFER, null, null)));
        assertNotEquals(base, OrderService.fingerprint(request(1, PaymentMethod.COD, "FRESH20", null)));
        assertNotEquals(base, OrderService.fingerprint(request(1, PaymentMethod.COD, null, "ghi chú")));
    }

    @Test
    void expectedTotalIsNotPartOfFingerprint() {
        CreateRequest base = request(1, PaymentMethod.COD, "WELCOME10", "giao sáng");
        CreateRequest guarded = request(1, PaymentMethod.COD, "WELCOME10", "giao sáng");
        guarded.setExpectedTotal(new java.math.BigDecimal("520000"));
        CreateRequest otherTotal = request(1, PaymentMethod.COD, "WELCOME10", "giao sáng");
        otherTotal.setExpectedTotal(new java.math.BigDecimal("1"));

        // Gửi lại cùng Idempotency-Key vẫn khớp đơn cũ dù tổng dự kiến khác hoặc không gửi
        assertEquals(OrderService.fingerprint(base), OrderService.fingerprint(guarded));
        assertEquals(OrderService.fingerprint(base), OrderService.fingerprint(otherTotal));
        // Chuỗi vân tay của đơn đã lưu không đổi
        assertEquals("1b18bb2ed0ec88e1c3486506aa87280d4038f60ff2efede20e2e6a5333d60960", OrderService.fingerprint(guarded));
        assertEquals("44aabfd61c88c700d9fc2aef2aa38a440b62b80976ddbae5ec7bad39c21072e5",
                OrderService.fingerprint(request(1, PaymentMethod.COD, null, null)));
    }

    @Test
    void keyValidation() {
        assertNull(OrderService.validateIdempotencyKey(null));
        assertNull(OrderService.validateIdempotencyKey("  "));
        assertEquals("3f2c9a1e-7b40-4d1a", OrderService.validateIdempotencyKey(" 3f2c9a1e-7b40-4d1a "));
        assertThrows(IllegalArgumentException.class, () -> OrderService.validateIdempotencyKey("short"));
        assertThrows(IllegalArgumentException.class, () -> OrderService.validateIdempotencyKey("a".repeat(65)));
        assertThrows(IllegalArgumentException.class, () -> OrderService.validateIdempotencyKey("có dấu và khoảng trắng"));
        assertThrows(IllegalArgumentException.class, () -> OrderService.validateIdempotencyKey("abc'; DROP TABLE x;--"));
    }
}
