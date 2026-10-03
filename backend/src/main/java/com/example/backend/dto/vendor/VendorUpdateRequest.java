package com.example.backend.dto.vendor;

import jakarta.validation.constraints.NotBlank;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VendorUpdateRequest {
    @NotBlank(message = "Tên nhà vườn / gian hàng không được để trống")
    private String name;
    private String description;
    private String address;
    private String avatarUrl;
}
