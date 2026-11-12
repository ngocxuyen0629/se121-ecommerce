package com.example.backend.enums;

// Thứ tự khai báo là thứ tự vòng đời đơn (Order#syncStatusFromVendorOrders dựa vào ordinal); CANCELLED luôn ở cuối
public enum OrderStatus {
    PENDING, CONFIRMED, PROCESSING, SHIPPING, DELIVERED, CANCELLED
}
