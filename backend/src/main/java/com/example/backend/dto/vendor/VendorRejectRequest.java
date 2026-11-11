package com.example.backend.dto.vendor;

import jakarta.validation.constraints.NotBlank;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class VendorRejectRequest {
    @NotBlank(message = "Vui lòng nhập lý do từ chối")
    private String reason;
}
