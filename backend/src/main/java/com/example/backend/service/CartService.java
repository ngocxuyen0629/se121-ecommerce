package com.example.backend.service;

import com.example.backend.dto.cart.CartDtos.*;
import com.example.backend.entity.Cart;
import com.example.backend.entity.CartItem;
import com.example.backend.entity.Customer;
import com.example.backend.entity.Product;
import com.example.backend.entity.ProductVariant;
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
import java.util.Objects;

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
        ProductVariant variant = resolveVariant(product, request.getVariantId());
        Long variantId = variant != null ? variant.getId() : null;

        CartItem item = cart.getItems().stream()
                .filter(i -> i.getProduct().getId().equals(product.getId())
                        && Objects.equals(i.getVariant() != null ? i.getVariant().getId() : null, variantId))
                .findFirst().orElse(null);
        if (item == null) {
            cart.getItems().add(CartItem.builder().cart(cart).product(product).variant(variant)
                    .quantity(request.getQuantity()).build());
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

    /** Dùng cho OrderService: bỏ các dòng vừa đặt hàng khỏi giỏ, giữ nguyên các dòng còn lại. */
    @Transactional
    public void removeLines(Cart cart, java.util.Collection<CartItem> lines) {
        cart.getItems().removeAll(lines);
        cartRepository.save(cart);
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
        // Còn bán + danh mục còn hoạt động + nhà vườn đang mở bán (sản phẩm của sàn không có nhà vườn)
        return !product.isDeleted()
                && (product.getStatus() == ProductStatus.AVAILABLE || product.getStatus() == ProductStatus.SEASONAL)
                && ProductVisibility.categoryActive(product)
                && ProductVisibility.vendorActive(product);
    }

    /**
     * Dòng giỏ hàng còn mua được: sản phẩm còn bán, và phân loại đã chọn vẫn còn
     * (sản phẩm có phân loại thì dòng phải có phân loại; nhà vườn xóa phân loại thì dòng hết hiệu lực).
     */
    public boolean isPurchasable(CartItem item) {
        Product p = item.getProduct();
        if (!isPurchasable(p)) {
            return false;
        }
        ProductVariant v = item.getVariant();
        if (v == null) {
            return p.getActiveVariants().isEmpty();
        }
        return !v.isDeleted() && v.getProduct().getId().equals(p.getId());
    }

    /** Đơn giá thực tế của dòng: giá phân loại nếu có, ngược lại giá sản phẩm */
    public BigDecimal unitPrice(CartItem item) {
        return item.getVariant() != null ? item.getVariant().getPrice() : item.getProduct().getPrice();
    }

    private ProductVariant resolveVariant(Product product, Long variantId) {
        List<ProductVariant> variants = product.getActiveVariants();
        if (variants.isEmpty()) {
            if (variantId != null) {
                throw new IllegalArgumentException("Sản phẩm không có phân loại này");
            }
            return null;
        }
        if (variantId == null) {
            throw new IllegalArgumentException("Vui lòng chọn phân loại sản phẩm");
        }
        return variants.stream().filter(v -> v.getId().equals(variantId)).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Phân loại không tồn tại hoặc đã ngừng bán"));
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
            boolean available = isPurchasable(i);
            BigDecimal price = unitPrice(i);
            return ItemResponse.builder()
                    .id(i.getId())
                    .productId(p.getId())
                    .productName(p.getName())
                    .variantId(i.getVariant() != null ? i.getVariant().getId() : null)
                    .variantName(i.getVariant() != null ? i.getVariant().getName() : null)
                    .imageUrl(p.getPrimaryImageUrl())
                    .unit(p.getUnit().name())
                    .unitPrice(price)
                    .quantity(i.getQuantity())
                    .lineTotal(price.multiply(i.getQuantity()))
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
