package com.example.backend.dto.product;

import com.example.backend.enums.Certification;
import com.example.backend.enums.ProductStatus;
import com.example.backend.enums.ProductUnit;
import com.example.backend.enums.Season;
import jakarta.validation.constraints.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductRequest {

    @NotBlank(message = "Tên sản phẩm không được để trống")
    @Size(max = 255, message = "Tên sản phẩm tối đa 255 ký tự")
    private String name;

    private String description;

    @NotNull(message = "Danh mục không được để trống")
    private Long categoryId;

    private Long vendorId;

    @NotNull(message = "Giá không được để trống")
    @DecimalMin(value = "0.0", inclusive = false, message = "Giá phải lớn hơn 0")
    private BigDecimal price;

    @NotNull(message = "Đơn vị tính không được để trống")
    private ProductUnit unit;

    // Tồn kho khi sản phẩm không có phân loại; null = không giới hạn
    @DecimalMin(value = "0.0", message = "Tồn kho không được âm")
    @Digits(integer = 13, fraction = 2, message = "Tồn kho không hợp lệ")
    private BigDecimal stockQuantity;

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
}
