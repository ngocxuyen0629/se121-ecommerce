package com.example.backend.service;

import com.example.backend.enums.OrderStatus;
import com.example.backend.repository.OrderRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Định kỳ tự hủy đơn chuyển khoản quá hạn chưa thanh toán để trả lại tồn kho (đã trừ lúc đặt) và lượt voucher.
 * Mỗi đơn được hủy trong transaction riêng qua {@link OrderService#cancelIfUnpaidOverdue} (gọi sang bean khác nên
 * proxy @Transactional có hiệu lực): một đơn lỗi không làm hỏng các đơn còn lại, và điều kiện được kiểm tra lại
 * sau khi khóa đơn vì tiền có thể vừa về.
 */
@Slf4j
@Component
public class UnpaidOrderCancellationJob {

    static final List<OrderStatus> CANCELLABLE = List.copyOf(OrderService.CUSTOMER_CANCELLABLE);

    private final OrderRepository orderRepository;
    private final OrderService orderService;
    private final long timeoutMinutes;
    private final Clock clock;

    @Autowired
    public UnpaidOrderCancellationJob(OrderRepository orderRepository, OrderService orderService,
            @Value("${app.orders.unpaid-timeout-minutes:30}") long timeoutMinutes) {
        this(orderRepository, orderService, timeoutMinutes, Clock.systemDefaultZone());
    }

    UnpaidOrderCancellationJob(OrderRepository orderRepository, OrderService orderService, long timeoutMinutes,
            Clock clock) {
        this.orderRepository = orderRepository;
        this.orderService = orderService;
        this.timeoutMinutes = timeoutMinutes;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${app.orders.unpaid-check-interval-ms:60000}",
            initialDelayString = "${app.orders.unpaid-check-interval-ms:60000}")
    public void run() {
        cancelOverdueOrders();
    }

    /** @return số đơn đã hủy */
    int cancelOverdueOrders() {
        LocalDateTime cutoff = LocalDateTime.now(clock).minusMinutes(timeoutMinutes);
        List<Long> ids = orderRepository.findUnpaidBankTransferIdsCreatedBefore(CANCELLABLE, cutoff);
        if (ids.isEmpty()) {
            return 0;
        }
        int cancelled = 0;
        int skipped = 0;
        int failed = 0;
        for (Long id : ids) {
            try {
                if (orderService.cancelIfUnpaidOverdue(id, cutoff)) {
                    cancelled++;
                } else {
                    skipped++;
                }
            } catch (RuntimeException e) {
                failed++;
                log.error("Tự hủy đơn quá hạn thanh toán thất bại (order id {})", id, e);
            }
        }
        log.info("Tự hủy đơn chuyển khoản quá hạn {} phút: {} đơn đã hủy, {} bỏ qua, {} lỗi (tổng {})",
                timeoutMinutes, cancelled, skipped, failed, ids.size());
        return cancelled;
    }
}
