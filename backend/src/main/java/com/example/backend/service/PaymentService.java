package com.example.backend.service;

import com.example.backend.config.BankProperties;
import com.example.backend.dto.payment.PaymentDtos.BankInfo;
import com.example.backend.dto.payment.PaymentDtos.PaymentInfo;
import com.example.backend.dto.payment.PaymentDtos.WebhookRequest;
import com.example.backend.dto.payment.PaymentDtos.WebhookResult;
import com.example.backend.entity.Order;
import com.example.backend.entity.Payment;
import com.example.backend.enums.OrderStatus;
import com.example.backend.enums.PaymentMethod;
import com.example.backend.enums.PaymentStatus;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.dto.payment.RefundDtos.RefundSummary;
import com.example.backend.entity.Refund;
import com.example.backend.enums.RefundReason;
import com.example.backend.repository.PaymentRepository;
import com.example.backend.repository.RefundRepository;
import com.example.backend.util.QrCodeUtil;
import com.example.backend.util.VietQrPayload;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

// Thanh toán chuyển khoản ngân hàng: sinh nội dung chuyển khoản + mã VietQR cho từng đơn và xác nhận tiền về (idempotent).
@Service
@RequiredArgsConstructor
public class PaymentService {

    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);
    private static final String MEMO_PREFIX = "NSV";
    // Mã tạm khi admin xác nhận thủ công mà chưa có mã giao dịch của ngân hàng
    private static final String MANUAL_PREFIX = "MANUAL-";
    // Mã đơn có dạng ORD + yyMMdd + 5 số; ngân hàng có thể chèn thêm chữ khác quanh nội dung nên tìm theo mẫu thay vì so khớp cả chuỗi
    private static final Pattern MEMO_PATTERN = Pattern.compile("NSVORD\\d{11}");

    private final PaymentRepository paymentRepository;
    private final BankProperties bank;
    private final RefundService refundService;
    private final RefundRepository refundRepository;

    // Cùng cấu hình với UnpaidOrderCancellationJob, dùng để báo hạn thanh toán cho khách
    @Value("${app.orders.unpaid-timeout-minutes:30}")
    private long unpaidTimeoutMinutes = 30;

    public boolean isBankTransferAvailable() {
        return bank.isConfigured();
    }

    // Gọi khi tạo đơn BANK_TRANSFER: gán nội dung chuyển khoản duy nhất cho khoản thanh toán
    public void prepareBankTransfer(Order order, Payment payment) {
        if (!bank.isConfigured()) {
            throw new IllegalArgumentException("Thanh toán chuyển khoản hiện chưa khả dụng. Vui lòng chọn phương thức khác.");
        }
        payment.setTransferContent(memoFor(order.getOrderCode()));
    }

    static String memoFor(String orderCode) {
        return MEMO_PREFIX + orderCode.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", "");
    }

    // Thông tin thanh toán hiển thị cho khách; chuyển khoản chưa thanh toán thì kèm mã QR và hạn thanh toán.
    // Đơn đã hủy (kể cả tự hủy do quá hạn) vẫn giữ thanh toán PENDING nhưng không được trả QR để khách khỏi chuyển nhầm
    public PaymentInfo buildInfo(Payment payment, boolean includeQr) {
        PaymentInfo.PaymentInfoBuilder b = PaymentInfo.builder()
                .method(payment.getPaymentMethod())
                .status(payment.getStatus())
                .amount(payment.getAmount())
                .paidAt(payment.getPaidAt())
                .transactionCode(payment.getTransactionCode());
        if (payment.getPaymentMethod() == PaymentMethod.BANK_TRANSFER && payment.getTransferContent() != null) {
            b.bank(BankInfo.builder().bankName(bank.getBankName()).bin(bank.getBin())
                    .accountNumber(bank.getAccountNumber()).accountName(bank.getAccountName()).build())
                    .transferContent(payment.getTransferContent());
            Order order = payment.getOrder();
            boolean payable = payment.getStatus() == PaymentStatus.PENDING && order.getStatus() != OrderStatus.CANCELLED;
            if (payable && order.getCreatedAt() != null) {
                b.expiresAt(order.getCreatedAt().plusMinutes(unpaidTimeoutMinutes));
            }
            if (includeQr && payable && bank.isConfigured()) {
                String payload = VietQrPayload.build(bank.getBin(), bank.getAccountNumber(), payment.getAmount(),
                        payment.getTransferContent());
                b.qrPayload(payload).qrImage(QrCodeUtil.toDataUri(payload, 320));
            }
        }
        if (includeQr && payment.getId() != null) {
            b.refunds(refundRepository.findByPaymentIdOrderByCreatedAtAsc(payment.getId()).stream()
                    .map(r -> RefundSummary.builder().amount(r.getAmount()).reason(r.getReason()).status(r.getStatus())
                            .createdAt(r.getCreatedAt()).completedAt(r.getCompletedAt()).build())
                    .toList());
        }
        return b.build();
    }

    // Webhook từ ngân hàng/cổng thanh toán khi có tiền vào. Luôn trả 200 kèm kết quả để phía gửi không retry vô hạn.
    // Idempotent: cùng transactionId gửi lại bao nhiêu lần cũng chỉ ghi nhận đúng một lần.
    @Transactional
    public WebhookResult handleWebhook(String secretHeader, WebhookRequest req) {
        if (!bank.isWebhookEnabled()) {
            throw new AccessDeniedException("Webhook thanh toán chưa được cấu hình");
        }
        if (!constantTimeEquals(bank.getWebhookSecret(), secretHeader)) {
            throw new AccessDeniedException("Sai khóa xác thực webhook");
        }
        if (req.getAccountNumber() != null && !req.getAccountNumber().isBlank() && bank.isConfigured()
                && !req.getAccountNumber().trim().equals(bank.getAccountNumber())) {
            return result("WRONG_ACCOUNT", "Giao dịch vào tài khoản khác", null);
        }
        String memo = extractMemo(req.getContent());
        if (memo == null) {
            return result("IGNORED", "Nội dung chuyển khoản không chứa mã đơn hàng", null);
        }
        // Khóa dòng thanh toán: các webhook trùng gửi đồng thời sẽ xếp hàng thay vì cùng ghi nhận
        Payment payment = paymentRepository.findByTransferContentForUpdate(memo).orElse(null);
        if (payment == null) {
            return result("UNKNOWN_ORDER", "Không tìm thấy đơn hàng cho nội dung " + memo, null);
        }
        Order order = payment.getOrder();
        String txn = req.getTransactionId().trim();

        // Giao dịch đã xử lý trước đó (đã ghi nhận thanh toán hoặc đã tạo yêu cầu hoàn tiền): trả nguyên trạng, không làm gì thêm
        if (txn.equals(payment.getTransactionCode()) || refundRepository.existsBySourceTransactionCode(txn)) {
            return result("DUPLICATE", "Giao dịch đã được ghi nhận trước đó", order.getOrderCode());
        }
        // Admin đã xác nhận thủ công (chưa có mã của ngân hàng) và webhook của chính khoản tiền đó về sau: nhận mã thật thay cho
        // mã tạm, không coi là chuyển trùng. Sau đó mã không còn là mã tạm nên giao dịch khác tới tiếp vẫn được ghi nhận hoàn lại.
        // Áp dụng cả khi đơn đã hủy và hoàn tiền xong (REFUNDED): khách chỉ chuyển một lần, không được hoàn lần hai.
        if ((payment.getStatus() == PaymentStatus.SUCCESS || payment.getStatus() == PaymentStatus.REFUNDED)
                && payment.getTransactionCode() != null
                && payment.getTransactionCode().startsWith(MANUAL_PREFIX)
                && req.getAmount().compareTo(payment.getAmount()) == 0) {
            if (paymentRepository.existsByTransactionCode(txn)) {
                return result("DUPLICATE", "Mã giao dịch đã được dùng cho đơn khác", order.getOrderCode());
            }
            payment.setTransactionCode(txn);
            paymentRepository.save(payment);
            return result("DUPLICATE", "Đơn hàng đã được xác nhận thủ công trước đó, đã cập nhật mã giao dịch", order.getOrderCode());
        }
        if (payment.getStatus() == PaymentStatus.SUCCESS || payment.getStatus() == PaymentStatus.REFUNDED) {
            // Đơn đã thanh toán bằng giao dịch khác: không ghi đè, khoản chuyển thêm được ghi nhận để hoàn lại
            log.warn("Đơn {} đã thanh toán nhưng nhận thêm giao dịch {} ({} VND)", order.getOrderCode(), txn, req.getAmount());
            return withRefund(result("ALREADY_PAID", "Đơn hàng đã được thanh toán bằng giao dịch khác, đã tạo yêu cầu hoàn tiền", order.getOrderCode()),
                    refundService.record(payment, RefundReason.DUPLICATE_PAYMENT, req.getAmount(), txn, req.getSenderName(), req.getSenderAccount()));
        }
        if (order.getStatus() == OrderStatus.CANCELLED) {
            log.warn("Nhận tiền cho đơn đã hủy {}: giao dịch {} ({} VND)", order.getOrderCode(), txn, req.getAmount());
            return withRefund(result("ORDER_CANCELLED", "Đơn hàng đã hủy, đã tạo yêu cầu hoàn tiền", order.getOrderCode()),
                    refundService.record(payment, RefundReason.LATE_PAYMENT, req.getAmount(), txn, req.getSenderName(), req.getSenderAccount()));
        }
        if (req.getAmount().compareTo(payment.getAmount()) < 0) {
            log.warn("Đơn {} chuyển thiếu: nhận {} / cần {}", order.getOrderCode(), req.getAmount(), payment.getAmount());
            return withRefund(result("AMOUNT_MISMATCH", "Số tiền chuyển chưa đủ, đã tạo yêu cầu hoàn tiền", order.getOrderCode()),
                    refundService.record(payment, RefundReason.UNDERPAYMENT, req.getAmount(), txn, req.getSenderName(), req.getSenderAccount()));
        }
        if (paymentRepository.existsByTransactionCode(txn)) {
            return result("DUPLICATE", "Mã giao dịch đã được dùng cho đơn khác", order.getOrderCode());
        }
        markPaid(payment, txn);
        WebhookResult paid = result("PAID", "Đã ghi nhận thanh toán", order.getOrderCode());
        // Chuyển dư so với số tiền đơn: phần dư được ghi nhận để hoàn lại
        BigDecimal excess = req.getAmount().subtract(payment.getAmount());
        if (excess.signum() > 0) {
            paid.setMessage("Đã ghi nhận thanh toán, phần chuyển dư đã tạo yêu cầu hoàn tiền");
            return withRefund(paid, refundService.record(payment, RefundReason.OVERPAYMENT, excess, txn, req.getSenderName(), req.getSenderAccount()));
        }
        return paid;
    }

    private static WebhookResult withRefund(WebhookResult r, Refund refund) {
        r.setRefundId(refund != null ? refund.getId() : null);
        return r;
    }

    // Admin xác nhận đã nhận tiền thủ công (khi chưa nối webhook). Idempotent: đã thanh toán hoặc đã hoàn tiền thì trả nguyên trạng.
    @Transactional
    public PaymentInfo confirmManually(Long orderId, String transactionCode) {
        Payment payment = paymentRepository.findByOrderIdForUpdate(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thanh toán của đơn hàng " + orderId));
        if (payment.getPaymentMethod() != PaymentMethod.BANK_TRANSFER) {
            throw new IllegalArgumentException("Chỉ xác nhận thủ công cho đơn chuyển khoản");
        }
        if (payment.getStatus() == PaymentStatus.SUCCESS || payment.getStatus() == PaymentStatus.REFUNDED) {
            return buildInfo(payment, false);
        }
        if (payment.getOrder().getStatus() == OrderStatus.CANCELLED) {
            throw new IllegalArgumentException("Đơn hàng đã hủy");
        }
        String txn = transactionCode != null && !transactionCode.isBlank()
                ? transactionCode.trim()
                : MANUAL_PREFIX + payment.getOrder().getOrderCode();
        if (paymentRepository.existsByTransactionCode(txn)) {
            throw new IllegalArgumentException("Mã giao dịch đã được dùng cho đơn khác");
        }
        markPaid(payment, txn);
        return buildInfo(payment, false);
    }

    private void markPaid(Payment payment, String transactionCode) {
        payment.setStatus(PaymentStatus.SUCCESS);
        payment.setTransactionCode(transactionCode);
        // Postgres lưu micro-giây: làm tròn sẵn để giá trị trả về và giá trị đọc lại từ DB giống nhau
        payment.setPaidAt(LocalDateTime.now().truncatedTo(ChronoUnit.MICROS));
        // Tiền đã về thì tự xác nhận đơn (với đơn đã tách: xác nhận các đơn con đang chờ của từng nhà vườn)
        Order order = payment.getOrder();
        if (order.getVendorOrders().isEmpty()) {
            if (order.getStatus() == OrderStatus.PENDING) {
                order.setStatus(OrderStatus.CONFIRMED);
            }
        } else {
            for (com.example.backend.entity.VendorOrder vo : order.getVendorOrders()) {
                if (vo.getStatus() == OrderStatus.PENDING) {
                    vo.setStatus(OrderStatus.CONFIRMED);
                    vo.setConfirmedAt(payment.getPaidAt());
                }
            }
            order.syncStatusFromVendorOrders();
        }
        paymentRepository.save(payment);
    }

    static String extractMemo(String content) {
        if (content == null) {
            return null;
        }
        Matcher m = MEMO_PATTERN.matcher(content.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]+", " "));
        return m.find() ? m.group() : null;
    }

    private static boolean constantTimeEquals(String expected, String actual) {
        if (actual == null) {
            return false;
        }
        return MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), actual.getBytes(StandardCharsets.UTF_8));
    }

    private static WebhookResult result(String result, String message, String orderCode) {
        return WebhookResult.builder().result(result).message(message).orderCode(orderCode).build();
    }
}
