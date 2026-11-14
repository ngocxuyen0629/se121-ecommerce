package com.example.backend.service;

import com.example.backend.dto.cart.CartDtos.LineRequest;
import com.example.backend.dto.order.OrderDtos.*;
import com.example.backend.entity.*;
import com.example.backend.enums.OrderStatus;
import com.example.backend.enums.PaymentMethod;
import com.example.backend.enums.PaymentStatus;
import com.example.backend.exception.PriceChangedException;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.AddressRepository;
import com.example.backend.repository.OrderRepository;
import com.example.backend.repository.PaymentRepository;
import com.example.backend.repository.VoucherRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;

@Service
@RequiredArgsConstructor
public class OrderService {

    // Phí vận chuyển tính theo từng nhà vườn (mỗi nhà vườn giao một kiện riêng):
    // tiền hàng của nhà vườn từ 300.000đ thì miễn phí (khớp banner trên header), ngược lại phí cố định
    static final BigDecimal FREE_SHIPPING_THRESHOLD = BigDecimal.valueOf(300_000);
    static final BigDecimal SHIPPING_FEE = BigDecimal.valueOf(30_000);

    private final OrderRepository orderRepository;
    private final AddressRepository addressRepository;
    private final VoucherRepository voucherRepository;
    private final CartService cartService;
    private final VoucherService voucherService;
    private final PaymentRepository paymentRepository;
    private final PaymentService paymentService;
    private final RefundService refundService;
    private final OrderFulfillmentService fulfillmentService;
    private final StockService stockService;

    static final String PLATFORM_STORE_NAME = "Nông Sản Việt";

    @Transactional
    public PreviewResponse preview(Long customerId, String voucherCode, List<Long> cartItemIds) {
        return preview(customerId, voucherCode, cartItemIds, null);
    }

    @Transactional
    public PreviewResponse preview(Long customerId, String voucherCode, List<Long> cartItemIds,
            List<LineRequest> items) {
        Cart cart = cartService.getOrCreateCart(customerId);
        List<CartItem> lines = resolveLines(cart, items, cartItemIds);
        BigDecimal subtotal = requireSubtotal(lines);
        BigDecimal discount = BigDecimal.ZERO;
        String code = null;
        if (voucherCode != null && !voucherCode.isBlank()) {
            Voucher v = voucherRepository.findByCodeIgnoreCase(voucherCode.trim())
                    .orElseThrow(() -> new IllegalArgumentException("Mã giảm giá không tồn tại"));
            discount = voucherService.calculateDiscount(v, subtotal);
            code = v.getCode();
        }
        List<OrderSplit.Group> groups = split(lines, discount);
        BigDecimal shipping = totalShipping(groups);
        return buildPreview(subtotal, code, discount, shipping, groups);
    }

    private static PreviewResponse buildPreview(BigDecimal subtotal, String voucherCode, BigDecimal discount,
            BigDecimal shipping, List<OrderSplit.Group> groups) {
        return PreviewResponse.builder()
                .subtotal(subtotal).voucherCode(voucherCode).discountAmount(discount)
                .shippingFee(shipping).totalAmount(subtotal.subtract(discount).add(shipping))
                .groups(groups.stream().map(g -> PreviewGroup.builder()
                        .vendorId(g.vendorId()).vendorName(storeName(g))
                        .itemCount(g.items().size()).subtotal(g.subtotal()).discountAmount(g.discount())
                        .shippingFee(g.shippingFee()).totalAmount(g.total()).build()).toList())
                .build();
    }

    @Transactional
    public OrderResponse create(Long customerId, CreateRequest request, String idempotencyKey) {
        requireSupportedPaymentMethod(request.getPaymentMethod());
        Cart cart = cartService.getOrCreateCart(customerId);

        Address address = addressRepository.findById(request.getAddressId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy địa chỉ nhận hàng"));
        if (!address.getCustomer().getId().equals(customerId)) {
            throw new AccessDeniedException("Bạn không có quyền sử dụng địa chỉ này!");
        }

        // Chỉ đặt các dòng khách đã chọn: ưu tiên items (productId, variantId, quantity), rồi cartItemIds, không gửi = cả giỏ
        List<CartItem> lines = resolveLines(cart, request.getItems(), request.getCartItemIds());
        BigDecimal subtotal = requireSubtotal(lines);

        // Trừ tồn kho (khóa dòng sản phẩm/phân loại theo thứ tự id). Làm TRƯỚC khi khóa voucher, cùng thứ tự với
        // luồng hủy đơn (hoàn tồn kho rồi mới trả lượt voucher) để không deadlock. Lỗi phía sau sẽ rollback cả phần này.
        stockService.reserve(lines);

        // Validate lại voucher ở backend (khóa dòng để usedCount chính xác khi đặt đồng thời)
        BigDecimal discount = BigDecimal.ZERO;
        String voucherCode = null;
        if (request.getVoucherCode() != null && !request.getVoucherCode().isBlank()) {
            Voucher v = voucherRepository.findByCodeForUpdate(request.getVoucherCode().trim())
                    .orElseThrow(() -> new IllegalArgumentException("Mã giảm giá không tồn tại"));
            discount = voucherService.calculateDiscount(v, subtotal);
            v.setUsedCount(v.getUsedCount() + 1);
            voucherRepository.save(v);
            voucherCode = v.getCode();
        }
        List<OrderSplit.Group> groups = split(lines, discount);
        BigDecimal shipping = totalShipping(groups);
        BigDecimal total = subtotal.subtract(discount).add(shipping);

        // Giá/voucher đổi sau khi khách xem trước: dừng lại, trả về số liệu mới để khách xác nhận.
        // Ngoại lệ unchecked nên transaction rollback, kể cả usedCount của voucher đã tăng ở trên
        if (request.getExpectedTotal() != null && request.getExpectedTotal().compareTo(total) != 0) {
            throw new PriceChangedException(buildPreview(subtotal, voucherCode, discount, shipping, groups));
        }

        Order order = Order.builder()
                .orderCode(generateOrderCode())
                .customer(cart.getCustomer())
                .receiverName(address.getReceiverName())
                .receiverPhone(address.getReceiverPhone())
                .shippingAddress(address.getDetailAddress())
                .note(request.getNote())
                .paymentMethod(request.getPaymentMethod())
                .status(OrderStatus.PENDING)
                .voucherCode(voucherCode)
                .subtotal(subtotal)
                .discountAmount(discount)
                .shippingFee(shipping)
                .totalAmount(total)
                .idempotencyKey(idempotencyKey)
                .idempotencyHash(idempotencyKey == null ? null : fingerprint(request))
                .build();

        // Tách theo nhà vườn: mỗi nhà vườn một đơn con, mã = mã đơn cha + số thứ tự
        int seq = 1;
        for (OrderSplit.Group g : groups) {
            VendorOrder vo = VendorOrder.builder()
                    .code(order.getOrderCode() + "-" + seq++)
                    .vendor(g.vendor())
                    .vendorName(storeName(g))
                    .status(OrderStatus.PENDING)
                    .subtotal(g.subtotal())
                    .discountAmount(g.discount())
                    .shippingFee(g.shippingFee())
                    .totalAmount(g.total())
                    .build();
            order.addVendorOrder(vo);
            for (CartItem i : g.items()) {
                Product p = i.getProduct();
                BigDecimal price = cartService.unitPrice(i);
                OrderItem item = OrderItem.builder()
                        .product(p)
                        .productName(p.getName())
                        .variant(i.getVariant())
                        .variantName(i.getVariant() != null ? i.getVariant().getName() : null)
                        .unit(p.getUnit().name())
                        .imageUrl(p.getPrimaryImageUrl())
                        .unitPrice(price)
                        .quantity(i.getQuantity())
                        .lineTotal(price.multiply(i.getQuantity()))
                        .build();
                order.addItem(item);
                vo.addItem(item);
            }
        }
        Order saved = orderRepository.save(order);

        Payment payment = Payment.builder()
                .order(saved)
                .amount(saved.getTotalAmount())
                .paymentMethod(saved.getPaymentMethod())
                .status(PaymentStatus.PENDING)
                .build();
        if (saved.getPaymentMethod() == PaymentMethod.BANK_TRANSFER) {
            paymentService.prepareBankTransfer(saved, payment);
        }
        paymentRepository.save(payment);
        saved.setPayment(payment);

        // Chỉ bỏ các dòng đã đặt, các dòng khác vẫn nằm trong giỏ
        if (request.getItems() != null) {
            // Dòng dựng từ items không phải entity của giỏ => so theo (productId, variantId)
            cartService.removeOrderedLines(cart, lines);
        } else {
            cartService.removeLines(cart, lines);
        }
        return toResponse(saved, true);
    }

    // VNPAY/MOMO chưa tích hợp cổng thanh toán: nhận đơn sẽ tạo đơn chưa thu tiền mà nhà vườn vẫn giao như COD.
    // Giữ giá trị trong enum vì đơn cũ trong DB có thể đang dùng, chỉ chặn khi tạo đơn mới
    static void requireSupportedPaymentMethod(PaymentMethod method) {
        if (method == PaymentMethod.VNPAY || method == PaymentMethod.MOMO) {
            throw new IllegalArgumentException(
                    "Phương thức thanh toán này chưa được hỗ trợ. Vui lòng chọn COD hoặc chuyển khoản.");
        }
    }

    /**
     * items != null: đặt đúng các dòng FE gửi, KHÔNG phụ thuộc giỏ trên server (FE cập nhật localStorage trước,
     * request gọi ngầm có thể chưa tới hoặc đã lỗi). Danh sách rỗng => báo giỏ trống.
     * items == null: dùng cartItemIds (FE cũ) hoặc cả giỏ như trước.
     */
    private List<CartItem> resolveLines(Cart cart, List<LineRequest> items, List<Long> cartItemIds) {
        return items != null ? cartService.buildCheckoutLines(items) : selectLines(cart, cartItemIds);
    }

    // Idempotency-Key: gửi lại cùng khóa (vd do timeout/bấm đúp) trả về đúng đơn đã tạo thay vì tạo thêm hoặc báo giỏ trống.
    // Cùng khóa nhưng nội dung khác là lỗi dùng sai khóa (409).
    @Transactional(readOnly = true)
    public java.util.Optional<OrderResponse> findReplay(Long customerId, String idempotencyKey, CreateRequest request) {
        if (idempotencyKey == null) {
            return java.util.Optional.empty();
        }
        return orderRepository.findByCustomerIdAndIdempotencyKey(customerId, idempotencyKey).map(o -> {
            if (!fingerprint(request).equals(o.getIdempotencyHash())) {
                throw new com.example.backend.exception.ConflictException(
                        "Idempotency-Key này đã được dùng cho một yêu cầu đặt hàng khác");
            }
            return toResponse(o, true);
        });
    }

    static final java.util.regex.Pattern IDEMPOTENCY_KEY = java.util.regex.Pattern.compile("[A-Za-z0-9_-]{8,64}");

    public static String validateIdempotencyKey(String key) {
        if (key == null || key.isBlank()) {
            return null;
        }
        if (!IDEMPOTENCY_KEY.matcher(key.trim()).matches()) {
            throw new IllegalArgumentException("Idempotency-Key phải gồm 8-64 ký tự chữ, số, '-' hoặc '_'");
        }
        return key.trim();
    }

    // Dấu vân tay nội dung đặt hàng (không gồm nội dung giỏ, vì các dòng đã đặt bị bỏ khỏi giỏ sau lần đặt đầu;
    // có gồm danh sách id dòng được chọn). Không chọn dòng nào thì giữ nguyên chuỗi cũ để khớp đơn đã lưu.
    // Không gồm expectedTotal: đó chỉ là điều kiện kiểm tra, không phải nội dung đơn; gửi lại cùng khóa vẫn trả về đơn cũ.
    static String fingerprint(CreateRequest r) {
        String canonical = r.getAddressId() + "|" + r.getPaymentMethod() + "|"
                + (r.getVoucherCode() == null ? "" : r.getVoucherCode().trim().toUpperCase()) + "|"
                + (r.getNote() == null ? "" : r.getNote().trim());
        if (r.getCartItemIds() != null && !r.getCartItemIds().isEmpty()) {
            canonical += "|" + r.getCartItemIds().stream().filter(java.util.Objects::nonNull).distinct().sorted()
                    .map(String::valueOf).collect(java.util.stream.Collectors.joining(","));
        }
        // Các dòng FE gửi kèm: sắp xếp để thứ tự gửi không ảnh hưởng; 2 và 2.00 coi như nhau
        if (r.getItems() != null) {
            canonical += "|items:" + r.getItems().stream()
                    .map(l -> l.getProductId() + ":" + (l.getVariantId() == null ? "" : l.getVariantId()) + ":"
                            + (l.getQuantity() == null ? "" : l.getQuantity().stripTrailingZeros().toPlainString()))
                    .sorted()
                    .collect(java.util.stream.Collectors.joining(","));
        }
        try {
            byte[] hash = java.security.MessageDigest.getInstance("SHA-256")
                    .digest(canonical.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            return java.util.HexFormat.of().formatHex(hash);
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    @Transactional(readOnly = true)
    public com.example.backend.dto.payment.PaymentDtos.PaymentInfo getMyPayment(Long customerId, Long orderId) {
        Order order = orderRepository.findByIdAndCustomerId(orderId, customerId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));
        if (order.getPayment() == null) {
            throw new ResourceNotFoundException("Đơn hàng chưa có thông tin thanh toán");
        }
        return paymentService.buildInfo(order.getPayment(), true);
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getMyOrders(Long customerId) {
        return orderRepository.findByCustomerIdOrderByCreatedAtDesc(customerId).stream()
                .map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public OrderResponse getMyOrder(Long customerId, Long orderId) {
        return orderRepository.findByIdAndCustomerId(orderId, customerId)
                .map(o -> toResponse(o, true))
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));
    }

    static final String STALE_CART_MESSAGE = "Một số sản phẩm không còn trong giỏ hàng, vui lòng tải lại giỏ hàng";

    // Các dòng giỏ sẽ đặt: theo cartItemIds nếu có (mọi id phải thuộc giỏ của khách), ngược lại cả giỏ
    static List<CartItem> selectLines(Cart cart, List<Long> cartItemIds) {
        if (cartItemIds == null || cartItemIds.isEmpty()) {
            return List.copyOf(cart.getItems());
        }
        java.util.Set<Long> wanted = new java.util.HashSet<>(cartItemIds);
        if (wanted.contains(null)) {
            throw new IllegalArgumentException(STALE_CART_MESSAGE);
        }
        List<CartItem> lines = cart.getItems().stream().filter(i -> wanted.contains(i.getId())).toList();
        if (lines.size() != wanted.size()) {
            throw new IllegalArgumentException(STALE_CART_MESSAGE);
        }
        return lines;
    }

    // Dùng cho cả xem trước và đặt hàng, chỉ xét các dòng được chọn: không được trống và mọi dòng phải còn mua được
    // (sản phẩm còn bán, danh mục còn hoạt động, nhà vườn chưa bị khóa) — từ chối để khách tự xử lý thay vì âm thầm bỏ qua
    private BigDecimal requireSubtotal(List<CartItem> lines) {
        if (lines.isEmpty()) {
            throw new IllegalArgumentException("Giỏ hàng đang trống");
        }
        for (CartItem i : lines) {
            if (!cartService.isPurchasable(i)) {
                throw new IllegalArgumentException(
                        "Sản phẩm \"" + i.getProduct().getName() + "\" hiện không còn bán, vui lòng xóa khỏi giỏ hàng");
            }
            // Báo sớm khi vượt tồn kho (đặt hàng sẽ kiểm tra lại có khóa dòng)
            StockService.checkAvailable(i);
        }
        return lines.stream()
                .map(i -> cartService.unitPrice(i).multiply(i.getQuantity()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    static BigDecimal shippingFee(BigDecimal subtotal) {
        return subtotal.compareTo(FREE_SHIPPING_THRESHOLD) >= 0 ? BigDecimal.ZERO : SHIPPING_FEE;
    }

    private List<OrderSplit.Group> split(List<CartItem> lines, BigDecimal discount) {
        return OrderSplit.split(lines, i -> cartService.unitPrice(i).multiply(i.getQuantity()), discount,
                OrderService::shippingFee);
    }

    private static BigDecimal totalShipping(List<OrderSplit.Group> groups) {
        return groups.stream().map(OrderSplit.Group::shippingFee).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static String storeName(OrderSplit.Group g) {
        return g.vendor() != null && g.vendor().getName() != null ? g.vendor().getName() : PLATFORM_STORE_NAME;
    }

    private String generateOrderCode() {
        String code;
        do {
            code = "ORD" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyMMdd"))
                    + String.format("%05d", ThreadLocalRandom.current().nextInt(100_000));
        } while (orderRepository.existsByOrderCode(code));
        return code;
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getAllOrdersForAdmin() {
        return orderRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(this::toResponse)
                .toList();
    }

    // Admin đổi trạng thái cả đơn: áp cho mọi đơn con đang ở bước chuyển được sang trạng thái mới
    // (vd hủy cả đơn thì hủy các phần chưa giao đi; phần đã giao/đã hủy giữ nguyên).
    @Transactional
    public OrderResponse updateOrderStatusForAdmin(Long orderId, OrderStatus newStatus, String reason) {
        Order order = fulfillmentService.lockOrder(orderId);
        if (!order.getVendorOrders().isEmpty()) {
            List<VendorOrder> applicable = order.getVendorOrders().stream()
                    .filter(vo -> ALLOWED_TRANSITIONS.getOrDefault(vo.getStatus(), java.util.Set.of()).contains(newStatus))
                    .toList();
            if (applicable.isEmpty()) {
                validateTransition(order.getStatus(), newStatus);
                throw new IllegalArgumentException("Không có phần nào của đơn hàng chuyển được sang trạng thái " + newStatus);
            }
            for (VendorOrder vo : applicable) {
                fulfillmentService.changeStatus(vo, newStatus, reason, OrderFulfillmentService.Actor.ADMIN);
            }
            return toResponse(orderRepository.save(order), true);
        }
        // Đơn cũ chưa tách theo nhà vườn
        validateTransition(order.getStatus(), newStatus);
        // Đơn chuyển khoản chỉ được chuẩn bị/giao khi tiền đã về
        if (order.getPaymentMethod() == PaymentMethod.BANK_TRANSFER
                && (newStatus == OrderStatus.PROCESSING || newStatus == OrderStatus.SHIPPING || newStatus == OrderStatus.DELIVERED)
                && (order.getPayment() == null || order.getPayment().getStatus() != PaymentStatus.SUCCESS)) {
            throw new IllegalArgumentException("Đơn chuyển khoản chưa được thanh toán nên chưa thể xử lý tiếp");
        }
        order.setStatus(newStatus);
        // Hủy đơn đã thanh toán: ghi nhận ngay yêu cầu hoàn tiền (idempotent) để admin chuyển trả khách
        if (newStatus == OrderStatus.CANCELLED) {
            refundService.requestForCancelledOrder(order.getPayment());
            // validateTransition đã chặn CANCELLED → CANCELLED nên chỉ hoàn tồn kho một lần
            stockService.restore(order.getItems());
        }
        if (newStatus == OrderStatus.DELIVERED && order.getPayment() != null) {
            order.getPayment().setStatus(PaymentStatus.SUCCESS);
            if (order.getPayment().getPaidAt() == null) {
                order.getPayment().setPaidAt(LocalDateTime.now());
            }
        }
        Order saved = orderRepository.save(order);
        return toResponse(saved);
    }

    // Admin đổi trạng thái riêng một đơn con (vd phần do sàn tự bán, hoặc xử lý thay nhà vườn)
    @Transactional
    public OrderResponse updateVendorOrderStatusForAdmin(Long orderId, Long vendorOrderId, OrderStatus newStatus,
            String reason) {
        VendorOrder vo = fulfillmentService.lockVendorOrder(orderId, vendorOrderId);
        fulfillmentService.changeStatus(vo, newStatus, reason, OrderFulfillmentService.Actor.ADMIN);
        return toResponse(orderRepository.save(vo.getOrder()), true);
    }

    // Khách chỉ được tự hủy khi chưa nhà vườn nào bắt đầu chuẩn bị hàng
    static final java.util.Set<OrderStatus> CUSTOMER_CANCELLABLE = java.util.Set.of(OrderStatus.PENDING, OrderStatus.CONFIRMED);
    static final String NOT_CANCELLABLE_MESSAGE =
            "Đơn hàng đang được chuẩn bị hoặc đã giao đi nên không thể hủy. Vui lòng liên hệ nhà vườn hoặc bộ phận hỗ trợ";

    /**
     * Khách tự hủy đơn của mình. Chỉ cho phép khi mọi đơn con còn hiệu lực đang PENDING/CONFIRMED.
     * Từng đơn con được hủy qua đúng luồng chung {@link OrderFulfillmentService#changeStatus} (actor CUSTOMER),
     * nên hoàn tiền theo từng đơn con (đã thanh toán) và các hệ quả khác áp dụng giống nhà vườn/admin hủy;
     * KHÔNG gọi thêm hoàn tiền cấp đơn cha để tránh hoàn hai lần. Trả lại lượt dùng voucher của đơn.
     */
    @Transactional
    public OrderResponse cancelByCustomer(Long customerId, Long orderId, String reason) {
        String trimmed = reason == null ? "" : reason.trim();
        if (trimmed.isEmpty()) {
            throw new IllegalArgumentException("Vui lòng chọn hoặc nhập lý do hủy đơn");
        }
        if (trimmed.length() > 500) {
            throw new IllegalArgumentException("Lý do hủy đơn tối đa 500 ký tự");
        }
        Order order = fulfillmentService.lockOrder(orderId);
        // Đơn của khách khác: báo không tìm thấy như GET /orders/{id}, không để lộ đơn có tồn tại
        if (order.getCustomer() == null || !customerId.equals(order.getCustomer().getId())) {
            throw new ResourceNotFoundException("Không tìm thấy đơn hàng");
        }
        if (order.getStatus() == OrderStatus.CANCELLED) {
            throw new IllegalArgumentException("Đơn hàng đã được hủy trước đó");
        }

        cancelWholeOrder(order, trimmed, OrderFulfillmentService.Actor.CUSTOMER);
        return toResponse(orderRepository.save(order), true);
    }

    /**
     * Luồng hủy cả đơn dùng chung cho khách tự hủy và hệ thống tự hủy đơn quá hạn thanh toán.
     * Đơn phải đã được khóa ({@link OrderFulfillmentService#lockOrder}) và chưa bị hủy. Chỉ hủy khi mọi đơn con còn
     * hiệu lực đang PENDING/CONFIRMED; từng đơn con đi qua {@link OrderFulfillmentService#changeStatus} (hoàn tồn kho,
     * hoàn tiền nếu đã thu, cập nhật đơn cha), đơn cũ chưa tách thì hủy cấp đơn. Cuối cùng trả lại lượt dùng voucher.
     * Người gọi tự lưu đơn.
     */
    void cancelWholeOrder(Order order, String reason, OrderFulfillmentService.Actor actor) {
        if (order.getVendorOrders().isEmpty()) {
            // Đơn cũ chưa tách theo nhà vườn: xét trạng thái đơn cha, hoàn tiền cấp đơn (idempotent)
            if (!CUSTOMER_CANCELLABLE.contains(order.getStatus())) {
                throw new IllegalArgumentException(NOT_CANCELLABLE_MESSAGE);
            }
            order.setStatus(OrderStatus.CANCELLED);
            refundService.requestForCancelledOrder(order.getPayment());
            stockService.restore(order.getItems());
        } else {
            List<VendorOrder> active = order.getVendorOrders().stream().filter(VendorOrder::isActive).toList();
            if (active.isEmpty()) {
                throw new IllegalArgumentException("Đơn hàng đã được hủy trước đó");
            }
            if (active.stream().anyMatch(vo -> !CUSTOMER_CANCELLABLE.contains(vo.getStatus()))) {
                throw new IllegalArgumentException(NOT_CANCELLABLE_MESSAGE);
            }
            for (VendorOrder vo : active) {
                fulfillmentService.changeStatus(vo, OrderStatus.CANCELLED, reason, actor);
            }
        }

        releaseVoucher(order.getVoucherCode());
    }

    static final String AUTO_CANCEL_REASON = "Tự động hủy do quá hạn thanh toán";

    /**
     * Tự hủy một đơn chuyển khoản quá hạn chưa thanh toán (gọi từ {@link UnpaidOrderCancellationJob}, mỗi đơn một
     * transaction riêng). Khóa đơn rồi kiểm tra lại: tiền có thể vừa về, hoặc đơn vừa được xử lý/hủy trong lúc chờ.
     * Đi qua đúng luồng hủy chung {@link #cancelWholeOrder} (actor ADMIN = sàn hủy) nên tồn kho và voucher được trả
     * lại như khi hủy thủ công. Trạng thái thanh toán giữ PENDING như khi hủy thủ công đơn chưa thanh toán
     * (tiền về muộn sẽ được webhook ghi nhận hoàn lại).
     *
     * @return true nếu đơn đã bị hủy, false nếu không còn đủ điều kiện nên bỏ qua
     */
    @Transactional
    public boolean cancelIfUnpaidOverdue(Long orderId, LocalDateTime cutoff) {
        Order order = fulfillmentService.lockOrder(orderId);
        if (!isUnpaidOverdue(order, cutoff)) {
            return false;
        }
        cancelWholeOrder(order, AUTO_CANCEL_REASON, OrderFulfillmentService.Actor.ADMIN);
        orderRepository.save(order);
        return true;
    }

    // Điều kiện tự hủy: chuyển khoản, thanh toán còn PENDING, tạo trước mốc cutoff, mọi phần còn hiệu lực chưa chuẩn bị hàng
    static boolean isUnpaidOverdue(Order order, LocalDateTime cutoff) {
        Payment payment = order.getPayment();
        if (order.getPaymentMethod() != PaymentMethod.BANK_TRANSFER
                || payment == null || payment.getStatus() != PaymentStatus.PENDING
                || order.getCreatedAt() == null || !order.getCreatedAt().isBefore(cutoff)
                || !CUSTOMER_CANCELLABLE.contains(order.getStatus())) {
            return false;
        }
        return order.getVendorOrders().stream().filter(VendorOrder::isActive)
                .allMatch(vo -> CUSTOMER_CANCELLABLE.contains(vo.getStatus()));
    }

    // Trả lại một lượt dùng voucher (khóa dòng như khi đặt hàng để usedCount chính xác khi chạy đồng thời)
    private void releaseVoucher(String voucherCode) {
        if (voucherCode == null || voucherCode.isBlank()) {
            return;
        }
        voucherRepository.findByCodeForUpdate(voucherCode).ifPresent(v -> {
            int used = v.getUsedCount() == null ? 0 : v.getUsedCount();
            v.setUsedCount(Math.max(0, used - 1));
            voucherRepository.save(v);
        });
    }

    // Vòng đời đơn: PENDING → CONFIRMED → PROCESSING → SHIPPING → DELIVERED; được hủy trước khi giao đi; DELIVERED/CANCELLED là trạng thái cuối
    static final java.util.Map<OrderStatus, java.util.Set<OrderStatus>> ALLOWED_TRANSITIONS = java.util.Map.of(
            OrderStatus.PENDING, java.util.Set.of(OrderStatus.CONFIRMED, OrderStatus.CANCELLED),
            OrderStatus.CONFIRMED, java.util.Set.of(OrderStatus.PROCESSING, OrderStatus.CANCELLED),
            OrderStatus.PROCESSING, java.util.Set.of(OrderStatus.SHIPPING, OrderStatus.CANCELLED),
            OrderStatus.SHIPPING, java.util.Set.of(OrderStatus.DELIVERED),
            OrderStatus.DELIVERED, java.util.Set.of(),
            OrderStatus.CANCELLED, java.util.Set.of());

    static void validateTransition(OrderStatus from, OrderStatus to) {
        if (!ALLOWED_TRANSITIONS.getOrDefault(from, java.util.Set.of()).contains(to)) {
            throw new IllegalArgumentException("Không thể chuyển đơn hàng từ trạng thái " + from + " sang " + to);
        }
    }

    private OrderResponse toResponse(Order o) {
        return toResponse(o, false);
    }

    private OrderResponse toResponse(Order o, boolean withPayment) {
        String cName = o.getReceiverName();
        String cPhone = o.getReceiverPhone();
        Long cId = null;
        if (o.getCustomer() != null) {
            cId = o.getCustomer().getId();
            if (o.getCustomer().getName() != null && !o.getCustomer().getName().isBlank()) {
                cName = o.getCustomer().getName();
            }
            if (o.getCustomer().getUser() != null && o.getCustomer().getUser().getPhoneNumber() != null) {
                cPhone = o.getCustomer().getUser().getPhoneNumber();
            }
        }

        String pStatus = (o.getPayment() != null && o.getPayment().getStatus() != null)
                ? o.getPayment().getStatus().name()
                : "PENDING";
        String tCode = o.getPayment() != null && o.getPayment().getTransactionCode() != null
                ? o.getPayment().getTransactionCode()
                : ("TXN-" + o.getOrderCode());

        return OrderResponse.builder()
                .id(o.getId()).orderCode(o.getOrderCode()).status(o.getStatus())
                .paymentMethod(o.getPaymentMethod())
                .receiverName(o.getReceiverName()).receiverPhone(o.getReceiverPhone())
                .shippingAddress(o.getShippingAddress()).note(o.getNote())
                .voucherCode(o.getVoucherCode())
                .subtotal(o.getSubtotal()).discountAmount(o.getDiscountAmount())
                .shippingFee(o.getShippingFee()).totalAmount(o.getTotalAmount())
                .createdAt(o.getCreatedAt())
                .customerId(cId)
                .customerName(cName)
                .customerPhone(cPhone)
                .paymentStatus(pStatus)
                .transactionCode(tCode)
                .payment(withPayment && o.getPayment() != null ? paymentService.buildInfo(o.getPayment(), true) : null)
                .items(o.getItems().stream().map(OrderViews::item).toList())
                .vendorOrders(o.getVendorOrders().stream().map(vo -> OrderViews.vendorOrder(vo, false)).toList())
                .build();
    }
}
