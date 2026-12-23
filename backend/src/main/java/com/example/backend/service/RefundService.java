package com.example.backend.service;

import com.example.backend.dto.payment.RefundDtos.RefundResponse;
import com.example.backend.entity.Payment;
import com.example.backend.entity.Refund;
import com.example.backend.entity.VendorOrder;
import com.example.backend.enums.PaymentStatus;
import com.example.backend.enums.RefundReason;
import com.example.backend.enums.RefundStatus;
import com.example.backend.exception.ConflictException;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.PaymentRepository;
import com.example.backend.repository.RefundRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Set;

// Hoàn tiền cho khách. Hệ thống ghi nhận mọi khoản tiền cần trả lại (đơn đã thanh toán bị hủy, tiền về cho đơn đã hủy, chuyển trùng/thừa/thiếu)
// thành yêu cầu hoàn tiền idempotent; admin chuyển tiền thật rồi đánh dấu hoàn tất kèm mã giao dịch.
@Service
@RequiredArgsConstructor
public class RefundService {

    private static final Logger log = LoggerFactory.getLogger(RefundService.class);
    private static final Set<RefundReason> PAYMENT_REASONS = Set.of(RefundReason.ORDER_CANCELLED, RefundReason.MANUAL);

    private final RefundRepository refundRepository;
    private final PaymentRepository paymentRepository;

    // Ghi nhận một khoản cần hoàn. Idempotent theo (lý do + giao dịch gốc): gọi lại cùng khóa trả về yêu cầu đã có.
    @Transactional
    public Refund record(Payment payment, RefundReason reason, BigDecimal amount, String sourceTransactionCode,
            String senderName, String senderAccount) {
        String key = reason.name() + ":" + sourceTransactionCode;
        Refund existing = refundRepository.findByIdempotencyKey(key).orElse(null);
        if (existing != null) {
            return existing;
        }
        if (amount == null || amount.signum() <= 0) {
            throw new IllegalArgumentException("Số tiền hoàn phải lớn hơn 0");
        }
        if (reason.appliesToPayment()) {
            checkWithinPaid(payment, amount);
        }
        Refund saved = refundRepository.save(Refund.builder()
                .payment(payment).order(payment.getOrder()).amount(amount).reason(reason)
                .idempotencyKey(key).sourceTransactionCode(sourceTransactionCode)
                .senderName(trim(senderName, 255)).senderAccount(trim(senderAccount, 50))
                .build());
        log.info("Tạo yêu cầu hoàn tiền {} đồng cho đơn {} ({}), giao dịch gốc {}", amount, payment.getOrder().getOrderCode(),
                reason, sourceTransactionCode);
        return saved;
    }

    // Đơn đã thanh toán bị hủy: hoàn toàn bộ số tiền đã trả. Đơn chưa thanh toán thì không có gì để hoàn.
    @Transactional
    public Refund requestForCancelledOrder(Payment payment) {
        if (payment == null || payment.getStatus() != PaymentStatus.SUCCESS || payment.getTransactionCode() == null) {
            return null;
        }
        Refund existing = findCancellationRefund(payment, "");
        if (existing != null) {
            return existing;
        }
        return record(payment, RefundReason.ORDER_CANCELLED, payment.getAmount(), payment.getTransactionCode(), null, null);
    }

    // Một đơn con (phần của một nhà vườn) bị hủy sau khi khách đã thanh toán: hoàn đúng số tiền của đơn con đó.
    // Idempotent theo mã đơn con.
    @Transactional
    public Refund requestForCancelledVendorOrder(Payment payment, VendorOrder vendorOrder) {
        if (payment == null || payment.getStatus() != PaymentStatus.SUCCESS || payment.getTransactionCode() == null
                || vendorOrder.getTotalAmount() == null || vendorOrder.getTotalAmount().signum() <= 0) {
            return null;
        }
        String suffix = ":" + vendorOrder.getCode();
        String key = RefundReason.ORDER_CANCELLED + ":" + payment.getTransactionCode() + suffix;
        Refund existing = findCancellationRefund(payment, suffix);
        if (existing != null) {
            return existing;
        }
        checkWithinPaid(payment, vendorOrder.getTotalAmount());
        Refund saved = refundRepository.save(Refund.builder()
                .payment(payment).order(payment.getOrder()).amount(vendorOrder.getTotalAmount())
                .reason(RefundReason.ORDER_CANCELLED).idempotencyKey(key)
                .sourceTransactionCode(payment.getTransactionCode())
                .note(trim("Hủy đơn " + vendorOrder.getCode()
                        + (vendorOrder.getVendorName() != null ? " (" + vendorOrder.getVendorName() + ")" : ""), 500))
                .build());
        log.info("Tạo yêu cầu hoàn tiền {} đồng cho đơn con {} đã hủy", vendorOrder.getTotalAmount(), vendorOrder.getCode());
        return saved;
    }

    // Yêu cầu hoàn tiền do hủy đơn đã ghi nhận cho khoản thanh toán này. So khóa theo giao dịch gốc lưu trên từng yêu cầu thay vì
    // mã giao dịch hiện tại, vì mã tạm "MANUAL-..." có thể đã được thay bằng mã ngân hàng sau khi yêu cầu được tạo.
    private Refund findCancellationRefund(Payment payment, String keySuffix) {
        return refundRepository.findByPaymentIdOrderByCreatedAtAsc(payment.getId()).stream()
                .filter(r -> (RefundReason.ORDER_CANCELLED + ":" + r.getSourceTransactionCode() + keySuffix)
                        .equals(r.getIdempotencyKey()))
                .findFirst().orElse(null);
    }

    // Admin chủ động hoàn một phần/toàn bộ tiền của đơn đã thanh toán (vd khách trả hàng). Idempotent theo khóa do client gửi.
    @Transactional
    public RefundResponse createManual(Long orderId, BigDecimal amount, String note, String idempotencyKey) {
        Payment payment = paymentRepository.findByOrderIdForUpdate(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thanh toán của đơn hàng " + orderId));
        if (payment.getStatus() != PaymentStatus.SUCCESS && payment.getStatus() != PaymentStatus.REFUNDED) {
            throw new IllegalArgumentException("Đơn hàng chưa thanh toán nên không có tiền để hoàn");
        }
        String clientKey = idempotencyKey != null && !idempotencyKey.isBlank() ? idempotencyKey.trim()
                : java.util.UUID.randomUUID().toString();
        String key = RefundReason.MANUAL + ":" + orderId + ":" + clientKey;
        Refund existing = refundRepository.findByIdempotencyKey(key).orElse(null);
        if (existing != null) {
            if (existing.getAmount().compareTo(amount) != 0) {
                throw new ConflictException("Idempotency-Key này đã được dùng cho một yêu cầu hoàn tiền khác");
            }
            return toResponse(existing);
        }
        checkWithinPaid(payment, amount);
        Refund saved = refundRepository.save(Refund.builder()
                .payment(payment).order(payment.getOrder()).amount(amount).reason(RefundReason.MANUAL)
                .idempotencyKey(key).sourceTransactionCode(payment.getTransactionCode())
                .note(trim(note, 500)).build());
        return toResponse(saved);
    }

    // Admin xác nhận đã chuyển tiền trả khách. Idempotent: gọi lại cùng mã giao dịch trả nguyên trạng, khác mã thì 409.
    @Transactional
    public RefundResponse complete(Long id, String refundTransactionCode, String note, String adminEmail) {
        Refund refund = refundRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy yêu cầu hoàn tiền " + id));
        String code = refundTransactionCode.trim();
        if (refund.getStatus() == RefundStatus.COMPLETED) {
            if (!code.equals(refund.getRefundTransactionCode())) {
                throw new ConflictException("Yêu cầu hoàn tiền này đã hoàn tất với mã giao dịch khác");
            }
            return toResponse(refund);
        }
        if (refundRepository.existsByRefundTransactionCode(code)) {
            throw new IllegalArgumentException("Mã giao dịch này đã được dùng cho một yêu cầu hoàn tiền khác");
        }
        refund.setStatus(RefundStatus.COMPLETED);
        refund.setRefundTransactionCode(code);
        refund.setCompletedBy(adminEmail);
        // Postgres lưu micro-giây: làm tròn sẵn để giá trị trả về và đọc lại giống nhau
        refund.setCompletedAt(LocalDateTime.now().truncatedTo(ChronoUnit.MICROS));
        if (note != null && !note.isBlank()) {
            refund.setNote(trim(note, 500));
        }
        refundRepository.save(refund);

        // Đã hoàn đủ phần tiền thanh toán của đơn thì đánh dấu khoản thanh toán là REFUNDED
        if (refund.getReason().appliesToPayment()) {
            Payment payment = refund.getPayment();
            BigDecimal completed = refundRepository.sumByPaymentReasonsAndStatus(payment.getId(), PAYMENT_REASONS, RefundStatus.COMPLETED);
            if (completed.compareTo(payment.getAmount()) >= 0) {
                payment.setStatus(PaymentStatus.REFUNDED);
                paymentRepository.save(payment);
            }
        }
        return toResponse(refund);
    }

    @Transactional(readOnly = true)
    public List<RefundResponse> list(RefundStatus status) {
        List<Refund> list = status == null ? refundRepository.findAllByOrderByCreatedAtDesc()
                : refundRepository.findByStatusOrderByCreatedAtDesc(status);
        return list.stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public RefundResponse get(Long id) {
        return refundRepository.findById(id).map(this::toResponse)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy yêu cầu hoàn tiền " + id));
    }

    // Không cho hoàn quá số tiền đơn đã trả (tính cả các yêu cầu đang chờ)
    private void checkWithinPaid(Payment payment, BigDecimal amount) {
        BigDecimal already = refundRepository.sumByPaymentAndReasons(payment.getId(), PAYMENT_REASONS);
        if (already.add(amount).compareTo(payment.getAmount()) > 0) {
            throw new IllegalArgumentException("Số tiền hoàn vượt quá số tiền đơn hàng đã thanh toán (đã/đang hoàn: "
                    + already.stripTrailingZeros().toPlainString() + ")");
        }
    }

    RefundResponse toResponse(Refund r) {
        return RefundResponse.builder().id(r.getId()).orderId(r.getOrder().getId()).orderCode(r.getOrder().getOrderCode())
                .amount(r.getAmount()).reason(r.getReason()).status(r.getStatus())
                .sourceTransactionCode(r.getSourceTransactionCode()).refundTransactionCode(r.getRefundTransactionCode())
                .senderName(r.getSenderName()).senderAccount(r.getSenderAccount()).note(r.getNote())
                .completedBy(r.getCompletedBy()).createdAt(r.getCreatedAt()).completedAt(r.getCompletedAt()).build();
    }

    private static String trim(String s, int max) {
        if (s == null) {
            return null;
        }
        String t = s.trim();
        return t.isEmpty() ? null : (t.length() > max ? t.substring(0, max) : t);
    }
}
