package com.example.backend.service;

import com.example.backend.enums.OrderStatus;
import org.junit.jupiter.api.Test;

import static com.example.backend.enums.OrderStatus.*;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class OrderStatusTransitionTest {

    @Test
    void happyPathMovesForwardOneStepAtATime() {
        assertDoesNotThrow(() -> OrderService.validateTransition(PENDING, CONFIRMED));
        assertDoesNotThrow(() -> OrderService.validateTransition(CONFIRMED, PROCESSING));
        assertDoesNotThrow(() -> OrderService.validateTransition(PROCESSING, SHIPPING));
        assertDoesNotThrow(() -> OrderService.validateTransition(SHIPPING, DELIVERED));
    }

    @Test
    void canCancelBeforeShipping() {
        for (OrderStatus from : new OrderStatus[] { PENDING, CONFIRMED, PROCESSING }) {
            assertDoesNotThrow(() -> OrderService.validateTransition(from, CANCELLED));
        }
        assertThrows(IllegalArgumentException.class, () -> OrderService.validateTransition(SHIPPING, CANCELLED));
    }

    @Test
    void terminalStatesCannotChangeAndStepsCannotBeSkippedOrReversed() {
        for (OrderStatus to : OrderStatus.values()) {
            assertThrows(IllegalArgumentException.class, () -> OrderService.validateTransition(DELIVERED, to));
            assertThrows(IllegalArgumentException.class, () -> OrderService.validateTransition(CANCELLED, to));
        }
        assertThrows(IllegalArgumentException.class, () -> OrderService.validateTransition(PENDING, DELIVERED));
        assertThrows(IllegalArgumentException.class, () -> OrderService.validateTransition(SHIPPING, PENDING));
        assertThrows(IllegalArgumentException.class, () -> OrderService.validateTransition(PENDING, PENDING));
    }
}
