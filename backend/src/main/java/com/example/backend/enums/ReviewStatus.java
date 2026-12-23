package com.example.backend.enums;

// Trạng thái kiểm duyệt đánh giá: admin có thể ẩn đánh giá vi phạm
public enum ReviewStatus {
    VISIBLE, // Hiển thị công khai, được tính vào điểm trung bình
    HIDDEN // Bị admin ẩn: không hiển thị, không tính vào điểm trung bình / số lượt
}
