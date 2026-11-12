package com.example.backend.dto.user;

import com.example.backend.dto.address.AddressResponse;
import com.example.backend.enums.AuthProvider;
import com.example.backend.enums.CustomerTier;
import com.example.backend.enums.Gender;
import com.example.backend.enums.Role;
import com.example.backend.enums.UserStatus;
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
public class UserProfileResponse {
    private Long id;
    private String email;
    private String phoneNumber;
    private Role role; // role chính (tương thích ngược)
    private Set<Role> roles; // tất cả vai trò
    private UserStatus status;
    private AuthProvider authProvider;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    // Customer fields
    private String name;
    private String avatarUrl;
    private LocalDate dateOfBirth;
    private Gender gender;
    private Integer loyaltyPoints;
    private CustomerTier tier;
    private BigDecimal totalSpent;
    private List<AddressResponse> addresses;
}
