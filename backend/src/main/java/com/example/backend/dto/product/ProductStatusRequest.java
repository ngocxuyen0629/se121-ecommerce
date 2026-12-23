package com.example.backend.dto.product;

import com.example.backend.enums.ProductStatus;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class ProductStatusRequest {
    @NotNull(message = "Trạng thái không được để trống")
    private ProductStatus status;
}
