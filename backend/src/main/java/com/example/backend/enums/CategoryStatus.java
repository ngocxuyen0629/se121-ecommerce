package com.example.backend.enums;

// Trạng thái danh mục: admin có thể tạm ngưng danh mục
public enum CategoryStatus {
    ACTIVE, // Hiển thị công khai, nhận sản phẩm mới
    INACTIVE // Tạm ngưng: ẩn danh mục và sản phẩm của nó khỏi cửa hàng, không cho tạo sản phẩm mới
}
