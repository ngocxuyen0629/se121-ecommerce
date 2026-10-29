package com.example.backend.service;

import com.example.backend.dto.cart.CartDtos.*;
import com.example.backend.entity.Cart;
import com.example.backend.entity.CartItem;
import com.example.backend.entity.Customer;
import com.example.backend.entity.Product;
import com.example.backend.enums.ProductStatus;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.CartRepository;
import com.example.backend.repository.CustomerRepository;
import com.example.backend.repository.ProductRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
@RequiredArgsConstructor
public class CartService {

    static final BigDecimal MAX_QUANTITY = BigDecimal.valueOf(1000);

    private final CartRepository cartRepository;
    private final CustomerRepository customerRepository;
    private final ProductRepository productRepository;

    @Transactional
    public CartResponse getCart(Long customerId) {
        return toResponse(getOrCreateCart(customerId));
    }

    @Transactional
    public CartResponse addItem(Long customerId, AddItemRequest request) {
        Cart cart = getOrCreateCart(customerId);
        Product product = productRepository.findByIdAndDeletedFalse(request.getProductId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm"));
        if (!isPurchasable(product)) {
            throw new IllegalArgumentException("Sản phẩm hiện không còn bán");
        }

        CartItem item = cart.getItems().stream()
                .filter(i -> i.getProduct().getId().equals(product.getId()))
                .findFirst().orElse(null);
        if (item == null) {
            cart.getItems().add(CartItem.builder().cart(cart).product(product).quantity(request.getQuantity()).build());
        } else {
            BigDecimal merged = item.getQuantity().add(request.getQuantity());
            if (merged.compareTo(MAX_QUANTITY) > 0) {
                throw new IllegalArgumentException("Số lượng tối đa mỗi sản phẩm là " + MAX_QUANTITY.toPlainString());
            }
            item.setQuantity(merged);
        }
        return toResponse(cartRepository.save(cart));
    }

    @Transactional
    public CartResponse updateQuantity(Long customerId, Long itemId, UpdateItemRequest request) {
        Cart cart = getOrCreateCart(customerId);
        CartItem item = findItem(cart, itemId);
        item.setQuantity(request.getQuantity());
        return toResponse(cartRepository.save(cart));
    }

    @Transactional
    public CartResponse removeItem(Long customerId, Long itemId) {
        Cart cart = getOrCreateCart(customerId);
        cart.getItems().remove(findItem(cart, itemId));
        return toResponse(cartRepository.save(cart));
    }

    @Transactional
    public CartResponse clear(Long customerId) {
        Cart cart = getOrCreateCart(customerId);
        cart.getItems().clear();
        return toResponse(cartRepository.save(cart));
    }

    /** Dùng cho OrderService: trả về entity giỏ hàng của khách. */
    @Transactional
    public Cart getOrCreateCart(Long customerId) {
        return cartRepository.findByCustomerId(customerId).orElseGet(() -> {
            Customer customer = customerRepository.findById(customerId)
                    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông tin khách hàng"));
            return cartRepository.save(Cart.builder().customer(customer).build());
        });
    }

    public boolean isPurchasable(Product product) {
        return !product.isDeleted()
                && (product.getStatus() == ProductStatus.AVAILABLE || product.getStatus() == ProductStatus.SEASONAL);
    }

    private CartItem findItem(Cart cart, Long itemId) {
        // Tìm trong giỏ của chính khách => không thể sửa/xóa item của người khác
        return cart.getItems().stream()
                .filter(i -> i.getId().equals(itemId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm trong giỏ hàng"));
    }

    private CartResponse toResponse(Cart cart) {
        List<ItemResponse> items = cart.getItems().stream().map(i -> {
            Product p = i.getProduct();
            boolean available = isPurchasable(p);
            return ItemResponse.builder()
                    .id(i.getId())
                    .productId(p.getId())
                    .productName(p.getName())
                    .imageUrl(p.getPrimaryImageUrl())
                    .unit(p.getUnit().name())
                    .unitPrice(p.getPrice())
                    .quantity(i.getQuantity())
                    .lineTotal(p.getPrice().multiply(i.getQuantity()))
                    .available(available)
                    .build();
        }).toList();

        BigDecimal subtotal = items.stream()
                .filter(ItemResponse::isAvailable)
                .map(ItemResponse::getLineTotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return CartResponse.builder()
                .items(items)
                .totalItems(items.size())
                .subtotal(subtotal)
                .build();
    }
}
