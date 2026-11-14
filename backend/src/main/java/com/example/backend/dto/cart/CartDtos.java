package com.example.backend.dto.cart;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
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

    /**
     * Một dòng giỏ hàng định danh bằng (productId, variantId) thay vì id của cart_items.
     * FE cập nhật localStorage trước (id ở client là id tạm) nên không biết id phía server;
     * cặp (productId, variantId) thì hai bên luôn giống nhau.
     */
    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class LineRequest {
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

    /** Thay toàn bộ giỏ trên server bằng giỏ ở client (đối soát sau khi gọi ngầm bị lỗi, hoặc ngay sau đăng nhập) */
    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SyncRequest {
        @NotNull(message = "Danh sách sản phẩm không được để trống")
        @Size(max = 100, message = "Giỏ hàng tối đa 100 dòng")
        @Valid
        private List<LineRequest> items;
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
        // Tồn kho còn lại của sản phẩm / phân loại (null = không giới hạn) để FE giới hạn số lượng
        private BigDecimal stockQuantity;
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
