package com.example.backend.service;

import com.example.backend.repository.OrderRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

// Job chỉ tìm đơn ứng viên rồi giao từng đơn cho OrderService (mỗi đơn một transaction riêng)
@ExtendWith(MockitoExtension.class)
class UnpaidOrderCancellationJobTest {

    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final LocalDateTime NOW = LocalDateTime.of(2026, 11, 14, 10, 30);

    @Mock
    private OrderRepository orderRepository;
    @Mock
    private OrderService orderService;

    private UnpaidOrderCancellationJob job;

    @BeforeEach
    void setUp() {
        Clock clock = Clock.fixed(NOW.atZone(ZONE).toInstant(), ZONE);
        job = new UnpaidOrderCancellationJob(orderRepository, orderService, 30, clock);
    }

    @Test
    void queriesCancellableOrdersOlderThanTimeout() {
        when(orderRepository.findUnpaidBankTransferIdsCreatedBefore(any(), any())).thenReturn(List.of());

        assertEquals(0, job.cancelOverdueOrders());

        verify(orderRepository).findUnpaidBankTransferIdsCreatedBefore(UnpaidOrderCancellationJob.CANCELLABLE,
                NOW.minusMinutes(30));
        verifyNoInteractions(orderService);
    }

    @Test
    void eachOrderIsCancelledSeparatelyAndOneFailureDoesNotStopOthers() {
        LocalDateTime cutoff = NOW.minusMinutes(30);
        when(orderRepository.findUnpaidBankTransferIdsCreatedBefore(any(), any())).thenReturn(List.of(1L, 2L, 3L, 4L));
        when(orderService.cancelIfUnpaidOverdue(1L, cutoff)).thenReturn(true);
        when(orderService.cancelIfUnpaidOverdue(2L, cutoff)).thenThrow(new IllegalStateException("boom"));
        when(orderService.cancelIfUnpaidOverdue(3L, cutoff)).thenReturn(false); // vừa thanh toán xong
        when(orderService.cancelIfUnpaidOverdue(4L, cutoff)).thenReturn(true);

        assertEquals(2, job.cancelOverdueOrders());

        verify(orderService, times(4)).cancelIfUnpaidOverdue(anyLong(), eq(cutoff));
    }

    @Test
    void cancellableStatusesMatchCustomerCancellation() {
        assertEquals(OrderService.CUSTOMER_CANCELLABLE, Set.copyOf(UnpaidOrderCancellationJob.CANCELLABLE));
    }
}
