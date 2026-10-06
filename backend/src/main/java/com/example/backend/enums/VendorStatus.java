package com.example.backend.enums;

public enum VendorStatus {
    PENDING_APPROVAL, // Chờ duyệt hồ sơ
    APPROVED, // Đã duyệt (được mở bán)
    REJECTED, // Từ chối duyệt
    LOCKED // Khóa gian hàng (nếu vi phạm)
}
