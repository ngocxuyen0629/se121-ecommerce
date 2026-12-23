package com.example.backend.service;

import com.example.backend.config.CacheConfig;
import com.example.backend.entity.CartItem;
import com.example.backend.entity.OrderItem;
import com.example.backend.entity.Product;
import com.example.backend.entity.ProductVariant;
import com.example.backend.enums.ProductStatus;
import com.example.backend.enums.ProductUnit;
import com.example.backend.repository.ProductRepository;
import com.example.backend.repository.ProductVariantRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.TreeMap;

/**
 * Tồn kho (không bắt buộc): stockQuantity = null nghĩa là không giới hạn, nên dữ liệu cũ vẫn bán bình thường.
 * Sản phẩm không có phân loại dùng tồn kho của sản phẩm; có phân loại thì dùng tồn kho của từng phân loại.
 * <ul>
 * <li>Đặt hàng: khóa dòng (SELECT ... FOR UPDATE) theo thứ tự id cố định — mọi sản phẩm trước, rồi mọi phân loại —
 * để hai đơn chạy cùng lúc không bị deadlock, kiểm tra đủ hàng rồi trừ.</li>
 * <li>Hủy đơn: cộng lại đúng số đã trừ (cùng thứ tự khóa). Người gọi chỉ gọi khi đơn vừa CHUYỂN sang CANCELLED
 * nên không bị hoàn hai lần.</li>
 * </ul>
 * Người gọi phải đang ở trong transaction (khóa được giữ tới khi commit).
 */
@Service
@RequiredArgsConstructor
public class StockService {

    // Đơn vị hiển thị trong thông báo, khớp UNIT_LABELS ở FE
    private static final Map<ProductUnit, String> UNIT_LABELS = Map.of(
            ProductUnit.KG, "kg", ProductUnit.GRAM, "g", ProductUnit.BUNDLE, "bó", ProductUnit.TRAY, "khay",
            ProductUnit.BOX, "hộp", ProductUnit.BAG, "túi", ProductUnit.PIECE, "cái");

    private final ProductRepository productRepository;
    private final ProductVariantRepository variantRepository;
    private final CacheManager cacheManager;

    // ===== Kiểm tra không khóa (giỏ hàng, xem trước đơn) =====

    /** Tồn kho áp dụng cho một dòng hàng: của phân loại nếu có, ngược lại của sản phẩm. null = không giới hạn. */
    public static BigDecimal stockOf(Product product, ProductVariant variant) {
        return variant != null ? variant.getStockQuantity() : product.getStockQuantity();
    }

    /**
     * Từ chối khi số lượng vượt tồn kho. Không khóa dòng: chỉ để báo sớm cho khách,
     * lúc đặt hàng sẽ kiểm tra lại có khóa trong {@link #reserve}.
     */
    public static void checkAvailable(Product product, ProductVariant variant, BigDecimal quantity) {
        BigDecimal stock = stockOf(product, variant);
        if (stock != null && quantity != null && quantity.compareTo(stock) > 0) {
            throw new IllegalArgumentException(insufficientMessage(product, variant, stock));
        }
    }

    public static void checkAvailable(CartItem line) {
        checkAvailable(line.getProduct(), line.getVariant(), line.getQuantity());
    }

    static String insufficientMessage(Product product, ProductVariant variant, BigDecimal stock) {
        String name = product.getName() + (variant != null ? " - " + variant.getName() : "");
        String left = stock.max(BigDecimal.ZERO).stripTrailingZeros().toPlainString();
        String unit = product.getUnit() != null ? UNIT_LABELS.getOrDefault(product.getUnit(), "") : "";
        return ("Sản phẩm \"" + name + "\" chỉ còn " + left + " " + unit).trim();
    }

    // ===== Trừ / hoàn tồn kho có khóa dòng =====

    /** Trừ tồn kho cho các dòng sắp đặt. Thiếu hàng thì ném IllegalArgumentException (transaction rollback). */
    public void reserve(Collection<CartItem> lines) {
        List<Line> list = new ArrayList<>();
        for (CartItem i : lines) {
            list.add(new Line(i.getProduct(), i.getVariant(), i.getQuantity()));
        }
        adjust(list, false);
    }

    /** Cộng lại tồn kho cho các dòng của đơn (hoặc đơn con) vừa bị hủy. */
    public void restore(Collection<OrderItem> items) {
        List<Line> list = new ArrayList<>();
        for (OrderItem i : items) {
            list.add(new Line(i.getProduct(), i.getVariant(), i.getQuantity()));
        }
        adjust(list, true);
    }

    private record Line(Product product, ProductVariant variant, BigDecimal quantity) {
    }

    private record Key(Long productId, Long variantId) {
    }

    private void adjust(List<Line> lines, boolean restore) {
        // Gộp dòng trùng (cùng sản phẩm + phân loại); chỉ xét dòng đang theo dõi tồn kho
        Map<Key, Line> merged = new LinkedHashMap<>();
        for (Line l : lines) {
            if (l.product() == null || l.quantity() == null || stockOf(l.product(), l.variant()) == null) {
                continue;
            }
            Key key = new Key(l.product().getId(), l.variant() != null ? l.variant().getId() : null);
            merged.merge(key, l, (a, b) -> new Line(a.product(), a.variant(), a.quantity().add(b.quantity())));
        }
        if (merged.isEmpty()) {
            return;
        }

        // Khóa theo thứ tự cố định: sản phẩm (id tăng dần) rồi phân loại (id tăng dần).
        // Dòng có phân loại cũng khóa sản phẩm vì có thể phải đổi trạng thái sản phẩm (hết hàng / bán lại).
        TreeMap<Long, Product> products = new TreeMap<>();
        TreeMap<Long, ProductVariant> variants = new TreeMap<>();
        for (Line l : merged.values()) {
            products.putIfAbsent(l.product().getId(), l.product());
            if (l.variant() != null) {
                variants.putIfAbsent(l.variant().getId(), l.variant());
            }
        }
        Map<Long, BigDecimal> freshProductStock = new HashMap<>();
        for (Long id : products.keySet()) {
            freshProductStock.put(id, productRepository.findStockByIdForUpdate(id));
        }
        Map<Long, BigDecimal> freshVariantStock = new HashMap<>();
        for (Long id : variants.keySet()) {
            freshVariantStock.put(id, variantRepository.findStockByIdForUpdate(id));
        }

        for (Line l : merged.values()) {
            Product p = l.product();
            ProductVariant v = l.variant();
            // Dùng số mới nhất vừa đọc lúc khóa (entity có thể đã được nạp trước đó với số cũ)
            BigDecimal current = v != null ? freshVariantStock.get(v.getId()) : freshProductStock.get(p.getId());
            if (current == null) {
                // Nhà vườn vừa chuyển sang không giới hạn: DB đã đúng, chỉ cập nhật entity
                setStock(p, v, null);
                continue;
            }
            BigDecimal next;
            if (restore) {
                next = current.add(l.quantity());
            } else {
                if (l.quantity().compareTo(current) > 0) {
                    throw new IllegalArgumentException(insufficientMessage(p, v, current));
                }
                next = current.subtract(l.quantity());
            }
            // Ghi thẳng xuống DB, entity chỉ để phần còn lại của transaction đọc đúng số
            if (v != null) {
                variantRepository.updateStock(v.getId(), next);
            } else {
                productRepository.updateStock(p.getId(), next);
                freshProductStock.put(p.getId(), next);
            }
            setStock(p, v, next);
        }

        for (Product p : products.values()) {
            refreshStatus(p, freshProductStock.get(p.getId()), restore);
        }
        evictPublicProductCaches();
    }

    private static void setStock(Product p, ProductVariant v, BigDecimal value) {
        if (v != null) {
            v.setStockQuantity(value);
        } else {
            p.setStockQuantity(value);
        }
    }

    /**
     * Sau khi trừ: hết sạch hàng thì AVAILABLE → OUT_OF_STOCK (SEASONAL/HIDDEN giữ nguyên; SEASONAL vẫn bị chặn
     * bởi kiểm tra tồn kho). Sau khi hoàn: đang OUT_OF_STOCK mà có hàng trở lại thì → AVAILABLE.
     * Xét theo tồn kho và trạng thái trong DB chứ không theo entity (có thể đã cũ). Mọi luồng đổi tồn kho đều khóa
     * dòng sản phẩm trước nên các phân loại khác không đổi trong lúc này dù không bị khóa riêng.
     */
    private void refreshStatus(Product p, BigDecimal productStock, boolean restore) {
        List<BigDecimal> variantStocks = variantRepository.findActiveStocks(p.getId());
        boolean soldOut = allSoldOut(variantStocks.isEmpty() ? Collections.singletonList(productStock) : variantStocks);
        if (soldOut == restore) {
            return;
        }
        ProductStatus from = restore ? ProductStatus.OUT_OF_STOCK : ProductStatus.AVAILABLE;
        ProductStatus to = restore ? ProductStatus.AVAILABLE : ProductStatus.OUT_OF_STOCK;
        if (productRepository.updateStatusIfCurrent(p.getId(), from, to) > 0) {
            p.setStatus(to);
        }
    }

    /**
     * Hết hàng: sản phẩm không có phân loại thì tồn kho (có theo dõi) <= 0; có phân loại thì MỌI phân loại đang bán
     * đều theo dõi tồn kho và đều <= 0 (còn một phân loại không giới hạn thì vẫn bán được).
     */
    static boolean isSoldOut(Product p) {
        List<ProductVariant> active = p.getActiveVariants();
        if (active.isEmpty()) {
            return allSoldOut(Collections.singletonList(p.getStockQuantity()));
        }
        return allSoldOut(active.stream().map(ProductVariant::getStockQuantity).toList());
    }

    private static boolean allSoldOut(List<BigDecimal> stocks) {
        return stocks.stream().allMatch(s -> s != null && s.signum() <= 0);
    }

    // Tồn kho / trạng thái hiện ở danh sách và trang chi tiết sản phẩm (đang được cache): xóa cache sau khi commit
    private void evictPublicProductCaches() {
        if (cacheManager == null) {
            return;
        }
        Runnable evict = () -> List.of(CacheConfig.PRODUCTS, CacheConfig.PRODUCT).stream()
                .map(cacheManager::getCache).filter(Objects::nonNull).forEach(Cache::clear);
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    evict.run();
                }
            });
        } else {
            evict.run();
        }
    }
}
