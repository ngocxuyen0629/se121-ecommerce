package com.example.backend.dto.auth;

import com.example.backend.enums.Role;
import lombok.*;

import java.util.Set;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AuthResponse {
    private String accessToken; // Đổi từ token -> accessToken
    private String refreshToken; // Thêm mới
    @Builder.Default
    private String tokenType = "Bearer";
    private Long userId;
    private String email;
    private String fullName;
    private Role role; // role chính (tương thích ngược)
    private Set<Role> roles; // tất cả vai trò
}
