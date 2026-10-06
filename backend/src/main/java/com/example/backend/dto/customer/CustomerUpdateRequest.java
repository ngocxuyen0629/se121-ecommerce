package com.example.backend.dto.customer;

import jakarta.validation.constraints.NotBlank;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CustomerUpdateRequest {
    @NotBlank(message = "Tên không được để trống")
    private String name;
    private String avatarUrl;
}
