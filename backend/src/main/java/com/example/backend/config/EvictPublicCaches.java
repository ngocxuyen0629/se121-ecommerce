package com.example.backend.config;

import org.springframework.cache.annotation.CacheEvict;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

// Gắn lên mọi phương thức GHI dữ liệu có thể làm thay đổi kết quả của các API đọc công khai được cache
// (sản phẩm, danh mục + số sản phẩm, lô/chứng nhận/nhật ký truy xuất, đánh giá).
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
@Documented
@CacheEvict(cacheNames = { CacheConfig.PRODUCTS, CacheConfig.PRODUCT, CacheConfig.REGIONS, CacheConfig.CATEGORIES,
        CacheConfig.TRACE, CacheConfig.REVIEWS }, allEntries = true)
public @interface EvictPublicCaches {
}
