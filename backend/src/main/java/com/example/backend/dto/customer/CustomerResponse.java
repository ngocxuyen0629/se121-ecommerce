package com.example.backend.dto.customer;

import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CustomerResponse {
    private Integer id;
    private String name;
    private String avatarUrl;
    private String email;
    private String phoneNumber;
}
