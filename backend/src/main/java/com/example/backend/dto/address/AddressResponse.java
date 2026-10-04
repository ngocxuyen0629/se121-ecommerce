package com.example.backend.dto.address;

import lombok.*;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AddressResponse {
    private Long id;
    private Long customerId;
    private String receiverName;
    private String receiverPhone;
    private String detailAddress;
    private Boolean isDefault;
    private LocalDateTime createdAt;
}
