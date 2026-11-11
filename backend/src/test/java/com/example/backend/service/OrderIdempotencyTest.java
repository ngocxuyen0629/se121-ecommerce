package com.example.backend.service;

import com.example.backend.dto.order.OrderDtos.CreateRequest;
import com.example.backend.enums.PaymentMethod;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class OrderIdempotencyTest {

    private static CreateRequest request(long address, PaymentMethod method, String voucher, String note) {
        return new CreateRequest(address, method, voucher, note);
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
