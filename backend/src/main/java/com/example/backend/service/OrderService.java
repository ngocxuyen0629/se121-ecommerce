package com.example.backend.service;

import com.example.backend.dto.order.OrderDtos.*;
import com.example.backend.entity.*;
import com.example.backend.enums.OrderStatus;
import com.example.backend.enums.PaymentStatus;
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

    // Miễn phí vận chuyển từ 300.000đ (khớp banner trên header), ngược lại phí cố định
    static final BigDecimal FREE_SHIPPING_THRESHOLD = BigDecimal.valueOf(300_000);
    static final BigDecimal SHIPPING_FEE = BigDecimal.valueOf(30_000);

    private final OrderRepository orderRepository;
    private final AddressRepository addressRepository;
    private final VoucherRepository voucherRepository;
    private final CartService cartService;
    private final VoucherService voucherService;
    private final PaymentRepository paymentRepository;

    @Transactional
    public PreviewResponse preview(Long customerId, String voucherCode) {
        Cart cart = cartService.getOrCreateCart(customerId);
        BigDecimal subtotal = requireSubtotal(cart);
        BigDecimal discount = BigDecimal.ZERO;
        String code = null;
        if (voucherCode != null && !voucherCode.isBlank()) {
            Voucher v = voucherRepository.findByCodeIgnoreCase(voucherCode.trim())
                    .orElseThrow(() -> new IllegalArgumentException("Mã giảm giá không tồn tại"));
            discount = voucherService.calculateDiscount(v, subtotal);
            code = v.getCode();
        }
        BigDecimal shipping = shippingFee(subtotal);
        return PreviewResponse.builder()
                .subtotal(subtotal).voucherCode(code).discountAmount(discount)
                .shippingFee(shipping).totalAmount(subtotal.subtract(discount).add(shipping))
                .build();
    }

    @Transactional
    public OrderResponse create(Long customerId, CreateRequest request) {
        Cart cart = cartService.getOrCreateCart(customerId);

        Address address = addressRepository.findById(request.getAddressId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy địa chỉ nhận hàng"));
        if (!address.getCustomer().getId().equals(customerId)) {
            throw new AccessDeniedException("Bạn không có quyền sử dụng địa chỉ này!");
        }

        // Từ chối nếu giỏ có sản phẩm không còn bán, để khách tự xử lý thay vì âm thầm bỏ qua
        for (CartItem i : cart.getItems()) {
            if (!cartService.isPurchasable(i.getProduct())) {
                throw new IllegalArgumentException(
                        "Sản phẩm \"" + i.getProduct().getName() + "\" hiện không còn bán, vui lòng xóa khỏi giỏ hàng");
            }
        }
        BigDecimal subtotal = requireSubtotal(cart);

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
        BigDecimal shipping = shippingFee(subtotal);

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
                .totalAmount(subtotal.subtract(discount).add(shipping))
                .build();

        for (CartItem i : cart.getItems()) {
            Product p = i.getProduct();
            order.addItem(OrderItem.builder()
                    .product(p)
                    .productName(p.getName())
                    .unit(p.getUnit().name())
                    .imageUrl(p.getPrimaryImageUrl())
                    .unitPrice(p.getPrice())
                    .quantity(i.getQuantity())
                    .lineTotal(p.getPrice().multiply(i.getQuantity()))
                    .build());
        }
        Order saved = orderRepository.save(order);

        Payment payment = Payment.builder()
                .order(saved)
                .amount(saved.getTotalAmount())
                .paymentMethod(saved.getPaymentMethod())
                .status(PaymentStatus.PENDING)
                .build();
        paymentRepository.save(payment);
        saved.setPayment(payment);

        cartService.clear(customerId);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getMyOrders(Long customerId) {
        return orderRepository.findByCustomerIdOrderByCreatedAtDesc(customerId).stream()
                .map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public OrderResponse getMyOrder(Long customerId, Long orderId) {
        return orderRepository.findByIdAndCustomerId(orderId, customerId)
                .map(this::toResponse)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng"));
    }

    private BigDecimal requireSubtotal(Cart cart) {
        if (cart.getItems().isEmpty()) {
            throw new IllegalArgumentException("Giỏ hàng đang trống");
        }
        return cart.getItems().stream()
                .map(i -> i.getProduct().getPrice().multiply(i.getQuantity()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private BigDecimal shippingFee(BigDecimal subtotal) {
        return subtotal.compareTo(FREE_SHIPPING_THRESHOLD) >= 0 ? BigDecimal.ZERO : SHIPPING_FEE;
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

    @Transactional
    public OrderResponse updateOrderStatusForAdmin(Long orderId, OrderStatus newStatus) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng với mã ID: " + orderId));
        validateTransition(order.getStatus(), newStatus);
        order.setStatus(newStatus);
        if (newStatus == OrderStatus.DELIVERED && order.getPayment() != null) {
            order.getPayment().setStatus(PaymentStatus.SUCCESS);
            if (order.getPayment().getPaidAt() == null) {
                order.getPayment().setPaidAt(LocalDateTime.now());
            }
        }
        Order saved = orderRepository.save(order);
        return toResponse(saved);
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
                .items(o.getItems().stream().map(i -> ItemResponse.builder()
                        .productId(i.getProduct().getId()).productName(i.getProductName())
                        .imageUrl(i.getImageUrl()).unit(i.getUnit())
                        .unitPrice(i.getUnitPrice()).quantity(i.getQuantity()).lineTotal(i.getLineTotal())
                        .build()).toList())
                .build();
    }
}
