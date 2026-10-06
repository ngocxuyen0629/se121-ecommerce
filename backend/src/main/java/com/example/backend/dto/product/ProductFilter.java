package com.example.backend.dto.product;

import com.example.backend.enums.Certification;
import com.example.backend.enums.ProductStatus;
import com.example.backend.enums.Season;
import lombok.*;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductFilter {
    private String keyword;
    private Long categoryId;
    private String region;
    private Season season;
    private Certification certification;
    private ProductStatus status;
    private BigDecimal minPrice;
    private BigDecimal maxPrice;
}
