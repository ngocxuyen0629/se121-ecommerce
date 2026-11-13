package com.example.backend.dto.category;

import com.example.backend.enums.CategoryStatus;
import jakarta.validation.constraints.NotNull;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class CategoryStatusRequest {

    @NotNull(message = "Trạng thái danh mục không được để trống")
    private CategoryStatus status;
}
