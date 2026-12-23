package com.example.backend.dto.user;

import com.example.backend.enums.AuthProvider;
import com.example.backend.enums.Role;
import com.example.backend.enums.UserStatus;
import lombok.*;

import java.time.LocalDateTime;
import java.util.Set;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserResponse {
    private Integer id;
    private String email;
    private String phoneNumber;
    private AuthProvider authProvider;
    private UserStatus status;
    private Role role; // role chính (tương thích ngược)
    private Set<Role> roles; // tất cả vai trò
    private LocalDateTime createdAt;
}
