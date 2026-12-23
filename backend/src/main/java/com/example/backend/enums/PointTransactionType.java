package com.example.backend.enums;

public enum PointTransactionType {
    EARN_ORDER,    // Tích điểm từ đơn hàng giao thành công
    EARN_REVIEW,   // Tích điểm từ việc đánh giá sản phẩm nông sản (+20 điểm)
    REDEEM_ORDER,  // Tiêu điểm để giảm giá đơn hàng
    REFUND,        // Hoàn lại điểm nếu đơn hàng bị hủy
    EXPIRED        // Hết hạn điểm
}
