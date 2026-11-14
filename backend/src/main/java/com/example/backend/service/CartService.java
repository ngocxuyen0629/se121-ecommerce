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
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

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
            StockService.checkAvailable(product, variant, request.getQuantity());
            cart.getItems().add(CartItem.builder().cart(cart).product(product).variant(variant)
                    .quantity(request.getQuantity()).build());
        } else {
            BigDecimal merged = item.getQuantity().add(request.getQuantity());
            if (merged.compareTo(MAX_QUANTITY) > 0) {
                throw new IllegalArgumentException("Số lượng tối đa mỗi sản phẩm là " + MAX_QUANTITY.toPlainString());
            }
            // Tổng số lượng sau khi cộng dồn không được vượt tồn kho
            StockService.checkAvailable(product, variant, merged);
            item.setQuantity(merged);
        }
        return toResponse(cartRepository.save(cart));
    }

    @Transactional
    public CartResponse updateQuantity(Long customerId, Long itemId, UpdateItemRequest request) {
        Cart cart = getOrCreateCart(customerId);
        CartItem item = findItem(cart, itemId);
        StockService.checkAvailable(item.getProduct(), item.getVariant(), request.getQuantity());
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

    // ===== API theo dòng (productId, variantId): FE cập nhật localStorage trước rồi gọi ngầm =====
    // FE chưa biết id cart_items phía server (id ở client là id tạm), nhưng (productId, variantId) thì hai bên luôn giống nhau.

    /**
     * Đặt số lượng TUYỆT ĐỐI cho dòng, chưa có thì thêm mới.
     * Khác addItem (cộng dồn): gửi lại cùng request bao nhiêu lần kết quả vẫn như nhau,
     * nên FE retry khi mạng lỗi không làm số lượng bị nhân lên.
     */
    @Transactional
    public CartResponse setLine(Long customerId, LineRequest request) {
        Cart cart = getOrCreateCart(customerId);
        // Chỉ chặn vượt tồn kho ở thao tác của khách; replace() (đồng bộ cả giỏ) không chặn để không làm mất dòng,
        // khách sẽ được báo khi xem trước / đặt hàng
        StockService.checkAvailable(upsertLine(cart, request));
        return toResponse(cartRepository.save(cart));
    }

    /** Xóa dòng; dòng không tồn tại thì bỏ qua (không 404) để gọi lại an toàn. */
    @Transactional
    public CartResponse removeLine(Long customerId, Long productId, Long variantId) {
        Cart cart = getOrCreateCart(customerId);
        LineKey key = new LineKey(productId, variantId);
        cart.getItems().removeIf(i -> keyOf(i).equals(key));
        return toResponse(cartRepository.save(cart));
    }

    /**
     * Thay toàn bộ giỏ trên server bằng giỏ của client.
     * Dòng không hợp lệ (sản phẩm đã xóa/ngừng bán, phân loại không còn) bị bỏ qua thay vì làm hỏng cả request;
     * response là giỏ thật trên server để FE ghi đè lại localStorage.
     */
    @Transactional
    public CartResponse replace(Long customerId, List<LineRequest> lines) {
        Cart cart = getOrCreateCart(customerId);
        // Dòng trùng: dòng sau thắng (ứng với thao tác cuối cùng của người dùng)
        Map<LineKey, LineRequest> wanted = new LinkedHashMap<>();
        for (LineRequest l : lines) {
            wanted.put(new LineKey(l.getProductId(), l.getVariantId()), l);
        }
        cart.getItems().removeIf(i -> !wanted.containsKey(keyOf(i)));
        for (LineRequest l : wanted.values()) {
            try {
                upsertLine(cart, l);
            } catch (IllegalArgumentException | ResourceNotFoundException ignored) {
                // bỏ dòng này, FE sẽ thấy nó biến mất trong response
            }
        }
        return toResponse(cartRepository.save(cart));
    }

    /**
     * Dựng các dòng sẽ đặt hàng từ lựa chọn của client (KHÔNG lưu DB, không gắn vào giỏ).
     * Chỉ tin productId/variantId/quantity từ client; giá và trạng thái luôn đọc lại từ DB.
     */
    public List<CartItem> buildCheckoutLines(List<LineRequest> lines) {
        Set<LineKey> seen = new HashSet<>();
        List<CartItem> result = new ArrayList<>();
        for (LineRequest l : lines) {
            if (!seen.add(new LineKey(l.getProductId(), l.getVariantId()))) {
                throw new IllegalArgumentException("Một sản phẩm bị chọn trùng nhiều lần trong đơn hàng");
            }
            Product product = productRepository.findByIdAndDeletedFalse(l.getProductId())
                    .orElseThrow(() -> new IllegalArgumentException(
                            "Có sản phẩm không còn tồn tại, vui lòng xóa khỏi giỏ hàng"));
            if (!isPurchasable(product)) {
                throw new IllegalArgumentException(
                        "Sản phẩm \"" + product.getName() + "\" hiện không còn bán, vui lòng xóa khỏi giỏ hàng");
            }
            ProductVariant variant = resolveVariant(product, l.getVariantId());
            result.add(CartItem.builder().product(product).variant(variant).quantity(l.getQuantity()).build());
        }
        return result;
    }

    /** Sau khi đặt hàng theo dòng: bỏ khỏi giỏ đúng các (productId, variantId) vừa đặt, dòng khác giữ nguyên. */
    @Transactional
    public void removeOrderedLines(Cart cart, List<CartItem> ordered) {
        Set<LineKey> keys = new HashSet<>();
        for (CartItem i : ordered) {
            keys.add(keyOf(i));
        }
        cart.getItems().removeIf(i -> keys.contains(keyOf(i)));
        cartRepository.save(cart);
    }

    private record LineKey(Long productId, Long variantId) {
    }

    private static LineKey keyOf(CartItem i) {
        return new LineKey(i.getProduct().getId(), i.getVariant() != null ? i.getVariant().getId() : null);
    }

    private CartItem upsertLine(Cart cart, LineRequest l) {
        LineKey key = new LineKey(l.getProductId(), l.getVariantId());
        CartItem existing = cart.getItems().stream().filter(i -> keyOf(i).equals(key)).findFirst().orElse(null);
        if (existing != null) {
            existing.setQuantity(l.getQuantity());
            return existing;
        }
        Product product = productRepository.findByIdAndDeletedFalse(l.getProductId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm"));
        if (!isPurchasable(product)) {
            throw new IllegalArgumentException("Sản phẩm hiện không còn bán");
        }
        ProductVariant variant = resolveVariant(product, l.getVariantId());
        CartItem item = CartItem.builder().cart(cart).product(product).variant(variant)
                .quantity(l.getQuantity()).build();
        cart.getItems().add(item);
        return item;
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
                    .stockQuantity(StockService.stockOf(p, i.getVariant()))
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
