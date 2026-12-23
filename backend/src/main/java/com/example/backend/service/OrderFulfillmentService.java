package com.example.backend.service;

import com.example.backend.entity.Order;
import com.example.backend.entity.Payment;
import com.example.backend.entity.VendorOrder;
import com.example.backend.enums.OrderStatus;
import com.example.backend.enums.PaymentMethod;
import com.example.backend.enums.PaymentStatus;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.OrderRepository;
import com.example.backend.repository.PaymentRepository;
import com.example.backend.repository.VoucherRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Set;

/**
 * Đổi trạng thái một đơn con (phần của một nhà vườn) kèm các hệ quả: ghi mốc thời gian, hoàn tiền / giảm số tiền
 * cần thanh toán khi hủy, cập nhật trạng thái đơn cha, trả lại lượt voucher khi cả đơn bị hủy và ghi nhận đã thu tiền COD
 * khi mọi phần đã giao.
 * Dùng chung cho nhà vườn (kênh người bán), admin và khách hàng (tự hủy đơn). Người gọi chịu trách nhiệm kiểm tra quyền và lưu.
 * Mọi hệ quả khi hủy một đơn con (hoàn tiền, giảm số tiền cần thanh toán...) đặt trong {@link #cancel} để áp dụng như nhau
 * cho mọi người hủy.
 */
@Service
@RequiredArgsConstructor
public class OrderFulfillmentService {

    public enum Actor {
        VENDOR, ADMIN, CUSTOMER
    }

    private static final Set<OrderStatus> NEEDS_PAYMENT = Set.of(OrderStatus.PROCESSING, OrderStatus.SHIPPING,
            OrderStatus.DELIVERED);

    private final RefundService refundService;
    private final OrderRepository orderRepository;
    private final PaymentRepository paymentRepository;
    private final StockService stockService;
    private final VoucherRepository voucherRepository;

    /**
     * Khóa đơn cha trước khi đổi trạng thái đơn con: trạng thái đơn cha và số tiền cần thanh toán phụ thuộc mọi
     * đơn con, nên hai nhà vườn (hoặc nhà vườn và admin) thao tác cùng lúc phải xếp hàng.
     * Khóa thanh toán trước rồi mới tới đơn, cùng thứ tự với webhook thanh toán để không bị deadlock.
     * Đơn và đơn con được nạp mới sau khi khóa nên không đọc phải dữ liệu cũ.
     */
    public Order lockOrder(Long orderId) {
        paymentRepository.findByOrderIdForUpdate(orderId);
        return orderRepository.findByIdForUpdate(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));
    }

    public VendorOrder lockVendorOrder(Long orderId, Long vendorOrderId) {
        return lockOrder(orderId).getVendorOrders().stream()
                .filter(vo -> vo.getId().equals(vendorOrderId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));
    }

    public void changeStatus(VendorOrder vo, OrderStatus next, String reason, Actor actor) {
        OrderService.validateTransition(vo.getStatus(), next);
        Order order = vo.getOrder();
        Payment payment = order.getPayment();

        // Đơn chuyển khoản chỉ được chuẩn bị/giao khi tiền đã về
        if (order.getPaymentMethod() == PaymentMethod.BANK_TRANSFER && NEEDS_PAYMENT.contains(next)
                && (payment == null || payment.getStatus() != PaymentStatus.SUCCESS)) {
            throw new IllegalArgumentException("Đơn chuyển khoản chưa được thanh toán nên chưa thể xử lý tiếp");
        }

        // Postgres lưu micro-giây: làm tròn sẵn để giá trị trả về và đọc lại giống nhau
        LocalDateTime now = LocalDateTime.now().truncatedTo(ChronoUnit.MICROS);
        switch (next) {
            case CONFIRMED -> vo.setConfirmedAt(now);
            case SHIPPING -> vo.setShippedAt(now);
            case DELIVERED -> vo.setDeliveredAt(now);
            case CANCELLED -> cancel(vo, reason, actor, now);
            default -> {
            }
        }
        vo.setStatus(next);
        order.syncStatusFromVendorOrders();

        // Phần cuối cùng vừa bị hủy (đơn cha chuyển sang CANCELLED): trả lại lượt voucher. Chỉ xảy ra một lần vì sau đó
        // không còn đơn con nào đổi được trạng thái; đặt sau khi hoàn tồn kho để giữ thứ tự khóa tồn kho → voucher
        if (order.getStatus() == OrderStatus.CANCELLED) {
            releaseVoucher(order);
        }

        // COD: mọi phần còn lại đã giao xong thì xem như đã thu đủ tiền
        if (order.getStatus() == OrderStatus.DELIVERED && payment != null && payment.getStatus() == PaymentStatus.PENDING) {
            payment.setStatus(PaymentStatus.SUCCESS);
            if (payment.getPaidAt() == null) {
                payment.setPaidAt(now);
            }
        }
    }

    /**
     * Trả lại một lượt dùng voucher của đơn (khóa dòng như khi đặt hàng để usedCount chính xác khi chạy đồng thời).
     * Đơn đã tách được gọi tự động trong {@link #changeStatus}; người gọi chỉ tự gọi cho đơn cũ chưa tách, sau khi hoàn tồn kho.
     */
    void releaseVoucher(Order order) {
        String voucherCode = order.getVoucherCode();
        if (voucherCode == null || voucherCode.isBlank()) {
            return;
        }
        voucherRepository.findByCodeForUpdate(voucherCode).ifPresent(v -> {
            int used = v.getUsedCount() == null ? 0 : v.getUsedCount();
            v.setUsedCount(Math.max(0, used - 1));
            voucherRepository.save(v);
        });
    }

    private void cancel(VendorOrder vo, String reason, Actor actor, LocalDateTime now) {
        String trimmed = reason == null ? null : reason.trim();
        if (actor == Actor.VENDOR && (trimmed == null || trimmed.isEmpty())) {
            throw new IllegalArgumentException("Vui lòng nhập lý do hủy đơn để báo cho khách hàng");
        }
        if (actor == Actor.CUSTOMER && (trimmed == null || trimmed.isEmpty())) {
            throw new IllegalArgumentException("Vui lòng chọn hoặc nhập lý do hủy đơn");
        }
        vo.setCancelReason(trimmed == null || trimmed.isEmpty() ? null : trimmed);
        vo.setCancelledBy(actor.name());
        vo.setCancelledAt(now);

        // Trả lại tồn kho của các dòng trong đơn con. Chỉ chạy khi đơn con vừa chuyển sang CANCELLED
        // (validateTransition chặn CANCELLED → CANCELLED) nên không bị cộng hai lần.
        stockService.restore(vo.getItems());

        Order order = vo.getOrder();
        Payment payment = order.getPayment();
        if (payment == null) {
            return;
        }
        if (payment.getStatus() == PaymentStatus.SUCCESS) {
            // Đã thu tiền: hoàn phần của đơn con này
            refundService.requestForCancelledVendorOrder(payment, vo);
            return;
        }
        boolean othersActive = order.getVendorOrders().stream().anyMatch(o -> o != vo && o.isActive());
        if (payment.getStatus() == PaymentStatus.PENDING && othersActive) {
            // Chưa thu tiền: bớt phần này khỏi số tiền cần thanh toán (mã QR chuyển khoản tự cập nhật theo số mới).
            // Khách lỡ chuyển theo số cũ thì phần dư được ghi nhận hoàn lại như chuyển thừa.
            // Hủy phần cuối cùng thì đơn cha bị hủy, giữ nguyên số tiền để đối soát nếu tiền vẫn về.
            payment.setAmount(payment.getAmount().subtract(vo.getTotalAmount()).max(BigDecimal.ZERO));
        }
    }
}
