package com.example.backend.dto.cart;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import lombok.*;

import java.math.BigDecimal;
import java.util.List;

public final class CartDtos {

    private CartDtos() {
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AddItemRequest {
        @NotNull(message = "Sản phẩm không được để trống")
        private Long productId;

        // Bắt buộc nếu sản phẩm có phân loại
        private Long variantId;

        @NotNull(message = "Số lượng không được để trống")
        @DecimalMin(value = "0.01", message = "Số lượng phải lớn hơn 0")
        @DecimalMax(value = "1000", message = "Số lượng tối đa mỗi sản phẩm là 1000")
        @Digits(integer = 4, fraction = 2, message = "Số lượng không hợp lệ")
        private BigDecimal quantity;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class UpdateItemRequest {
        @NotNull(message = "Số lượng không được để trống")
        @DecimalMin(value = "0.01", message = "Số lượng phải lớn hơn 0")
        @DecimalMax(value = "1000", message = "Số lượng tối đa mỗi sản phẩm là 1000")
        @Digits(integer = 4, fraction = 2, message = "Số lượng không hợp lệ")
        private BigDecimal quantity;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class ItemResponse {
        private Long id;
        private Long productId;
        private String productName;
        private Long variantId;
        private String variantName;
        private String imageUrl;
        private String unit;
        private BigDecimal unitPrice;
        private BigDecimal quantity;
        private BigDecimal lineTotal;
        // false nếu sản phẩm đã ẩn/hết hàng/bị xóa -> FE cảnh báo, BE chặn khi checkout
        private boolean available;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CartResponse {
        private List<ItemResponse> items;
        private int totalItems;
        private BigDecimal subtotal;
    }
}
