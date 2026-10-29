package com.example.backend.config;

import com.github.benmanes.caffeine.cache.Caffeine;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.caffeine.CaffeineCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Duration;

// Cache trong bộ nhớ cho các API đọc công khai. Dữ liệu tự hết hạn sau TTL ngắn và bị xóa ngay khi admin/khách ghi dữ liệu liên quan
// (xem @EvictPublicCaches), nên chỉ trễ tối đa TTL trong trường hợp hiếm gặp là đọc chen giữa lúc ghi.
@Configuration
@EnableCaching
public class CacheConfig {

    public static final String PRODUCTS = "products";
    public static final String PRODUCT = "product";
    public static final String REGIONS = "regions";
    public static final String CATEGORIES = "categories";
    public static final String TRACE = "trace";
    public static final String REVIEWS = "reviews";
    public static final String USER_DETAILS = "userDetails";

    @Bean
    public CacheManager cacheManager(@Value("${app.cache.ttl-seconds:60}") long ttlSeconds,
            @Value("${app.cache.max-entries:2000}") long maxEntries) {
        CaffeineCacheManager manager = new CaffeineCacheManager();
        // ttl = 0 nghĩa là tắt cache (mục nhập hết hạn ngay)
        manager.setCaffeine(Caffeine.newBuilder().expireAfterWrite(Duration.ofSeconds(ttlSeconds)).maximumSize(maxEntries));
        // JWT filter nạp user ở MỌI request đã đăng nhập => một round-trip DB mỗi lần. Cache rất ngắn (30s) để tiết kiệm mà vẫn sớm nhận thay đổi tài khoản.
        manager.registerCustomCache(USER_DETAILS, Caffeine.newBuilder().expireAfterWrite(Duration.ofSeconds(Math.min(30, ttlSeconds))).maximumSize(5000).build());
        return manager;
    }
}
