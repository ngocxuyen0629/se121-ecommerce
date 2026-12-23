package com.example.backend.dto.category;

import com.example.backend.enums.CategoryStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CategoryRequest {

    @NotBlank(message = "Tên danh mục không được để trống")
    @Size(max = 100, message = "Tên danh mục tối đa 100 ký tự")
    private String name;

    private String description;

    // Không truyền khi cập nhật = giữ ảnh hiện có
    private String imageUrl;

    // Không truyền: tạo mới = ACTIVE, cập nhật = giữ nguyên
    private CategoryStatus status;
}
