package com.example.backend.dto.product;

import com.example.backend.enums.Certification;
import com.example.backend.enums.ProductStatus;
import com.example.backend.enums.ProductUnit;
import com.example.backend.enums.Season;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductResponse {
    private Long id;
    private String name;
    private String slug;
    private String description;
    private Long categoryId;
    private String categoryName;
    private Long vendorId;
    private String vendorName;
    private BigDecimal price;
    private ProductUnit unit;
    private String region;
    private Season season;
    private Set<Certification> certifications;
    private String cultivationProcess;
    private LocalDate harvestDate;
    private LocalDate expiryDate;
    private String freshnessNote;
    private List<String> imageUrls;
    private String videoUrl;
    private ProductStatus status;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
