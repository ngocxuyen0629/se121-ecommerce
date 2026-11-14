package com.example.backend.exception;

import com.example.backend.dto.order.OrderDtos.PreviewResponse;

// Tổng tiền server tính khác tổng khách đã thấy; mang theo số liệu mới để FE hiển thị lại
public class PriceChangedException extends RuntimeException {

    private final transient PreviewResponse preview;

    public PriceChangedException(PreviewResponse preview) {
        super("Giá đơn hàng đã thay đổi, vui lòng kiểm tra lại trước khi đặt hàng");
        this.preview = preview;
    }

    public PreviewResponse getPreview() {
        return preview;
    }
}
