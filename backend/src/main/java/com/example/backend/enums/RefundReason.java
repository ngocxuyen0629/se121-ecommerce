package com.example.backend.enums;

public enum RefundReason {
    // Hoàn lại chính khoản thanh toán của đơn (trừ vào số tiền đơn đã trả)
    ORDER_CANCELLED, // đơn đã thanh toán bị hủy
    MANUAL, // admin chủ động hoàn (vd khách trả hàng)
    // Tiền khách chuyển dư/nhầm, không thuộc khoản thanh toán của đơn
    LATE_PAYMENT, // tiền về cho đơn đã hủy
    DUPLICATE_PAYMENT, // chuyển thêm giao dịch cho đơn đã thanh toán
    UNDERPAYMENT, // chuyển thiếu tiền, đơn chưa được ghi nhận thanh toán
    OVERPAYMENT; // chuyển thừa so với số tiền đơn

    // true nếu khoản hoàn là một phần của số tiền thanh toán đơn hàng (ảnh hưởng trạng thái REFUNDED)
    public boolean appliesToPayment() {
        return this == ORDER_CANCELLED || this == MANUAL;
    }
}
