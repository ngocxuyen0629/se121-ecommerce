package com.example.backend.enums;

// Trạng thái xác minh khi gắn 1 chứng nhận vào 1 sản phẩm (product_certifications)
public enum ProductCertificationStatus {
    PENDING,   // Chờ quản trị viên đối chiếu sản phẩm với giấy chứng nhận
    APPROVED,  // Đã xác minh: hiển thị cho người mua
    REJECTED   // Sản phẩm không thuộc phạm vi giấy chứng nhận
}
