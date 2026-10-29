package com.example.backend.config;

import com.example.backend.dto.PageResponse;
import com.example.backend.dto.product.ProductFilter;
import com.example.backend.dto.product.ProductResponse;
import com.example.backend.service.CategoryService;
import com.example.backend.service.ProductService;
import com.example.backend.service.TraceabilityService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

// Nạp sẵn cache các trang người dùng vào đầu tiên (danh mục, vùng, trang sản phẩm đầu, chi tiết các sản phẩm đó) ngay sau khi khởi động,
// để lượt truy cập đầu tiên (hoặc đợt tải đột biến sau khi deploy) không phải chờ nhiều truy vấn tới DB ở xa.
@Component
public class CacheWarmup {

    private static final Logger log = LoggerFactory.getLogger(CacheWarmup.class);

    private final ProductService productService;
    private final CategoryService categoryService;
    private final TraceabilityService traceabilityService;
    private final boolean enabled;

    public CacheWarmup(ProductService productService, CategoryService categoryService, TraceabilityService traceabilityService,
            @Value("${app.cache.warmup:true}") boolean enabled) {
        this.productService = productService;
        this.categoryService = categoryService;
        this.traceabilityService = traceabilityService;
        this.enabled = enabled;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void onReady() {
        if (!enabled) {
            return;
        }
        // Chạy nền để không làm chậm việc khởi động; lỗi chỉ ghi log vì cache sẽ tự nạp lười khi có người dùng
        CompletableFuture.runAsync(this::warm);
    }

    void warm() {
        long t0 = System.currentTimeMillis();
        ExecutorService pool = Executors.newFixedThreadPool(4);
        try {
            categoryService.getAll();
            productService.getRegions();
            ProductFilter all = ProductFilter.builder().build();
            // Trang chủ lấy 8 sản phẩm, trang danh sách lấy 12
            productService.search(all, "newest", 0, 8);
            PageResponse<ProductResponse> firstPage = productService.search(all, "newest", 0, 12);
            List<ProductResponse> items = firstPage.getContent();
            CompletableFuture<?>[] details = items.stream()
                    .map(p -> CompletableFuture.runAsync(() -> {
                        productService.getPublicById(p.getId());
                        // trang truy xuất của lô mới nhất (khách quét QR)
                        traceabilityService.batchesOfProduct(p.getId()).stream().findFirst()
                                .ifPresent(b -> traceabilityService.trace(b.getQrCode()));
                    }, pool)
                            .exceptionally(e -> null))
                    .toArray(CompletableFuture[]::new);
            CompletableFuture.allOf(details).join();
            log.info("Đã nạp sẵn cache ({} sản phẩm) trong {} ms", items.size(), System.currentTimeMillis() - t0);
        } catch (RuntimeException e) {
            log.warn("Không nạp sẵn được cache: {}", e.getMessage());
        } finally {
            pool.shutdown();
        }
    }
}
