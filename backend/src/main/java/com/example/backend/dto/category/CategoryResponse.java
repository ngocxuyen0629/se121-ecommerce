package com.example.backend.dto.category;

import com.example.backend.enums.CategoryStatus;
import lombok.*;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CategoryResponse {
    private Long id;
    private String name;
    private String slug;
    private String description;
    private String imageUrl;
    private CategoryStatus status;
    private LocalDateTime createdAt;
    // Số sản phẩm đang bán (chỉ điền ở danh sách công khai)
    private Long productCount;
}
