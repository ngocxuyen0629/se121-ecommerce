package com.example.backend.dto.product;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.math.BigDecimal;

public final class ProductVariantDtos {

    private ProductVariantDtos() {
    }

    /** Nhà vườn khai một phân loại. id = null là phân loại mới; có id là sửa phân loại đang có. */
    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class VariantRequest {
        private Long id;

        @NotBlank(message = "Tên phân loại không được để trống")
        @Size(max = 100, message = "Tên phân loại tối đa 100 ký tự")
        private String name;

        @NotNull(message = "Giá phân loại không được để trống")
        @DecimalMin(value = "0.0", inclusive = false, message = "Giá phân loại phải lớn hơn 0")
        private BigDecimal price;

        @DecimalMin(value = "0.0", inclusive = false, message = "Giá gốc phải lớn hơn 0")
        private BigDecimal originalPrice;

        // Tồn kho của phân loại; null = không giới hạn
        @DecimalMin(value = "0.0", message = "Tồn kho của phân loại không được âm")
        @Digits(integer = 13, fraction = 2, message = "Tồn kho của phân loại không hợp lệ")
        private BigDecimal stockQuantity;

        // Giống VendorProductRequest: phân biệt nhà vườn có đổi tồn kho không và số họ nhìn thấy lúc mở form
        private Boolean stockChanged;
        private BigDecimal baseStockQuantity;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class VariantResponse {
        private Long id;
        private String name;
        private BigDecimal price;
        private BigDecimal originalPrice;
        // null = không giới hạn
        private BigDecimal stockQuantity;
    }
}
