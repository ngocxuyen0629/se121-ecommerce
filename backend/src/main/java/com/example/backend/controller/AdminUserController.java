package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.admin.AdminUserDtos.AdminUserResponse;
import com.example.backend.dto.admin.AdminUserDtos.UpdateUserStatusRequest;
import com.example.backend.enums.UserStatus;
import com.example.backend.security.CustomUserDetails;
import com.example.backend.service.AdminUserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

// Quản lý người dùng. /api/v1/admin/** yêu cầu role ADMIN (SecurityConfig).
@RestController
@RequestMapping("/api/v1/admin/users")
@RequiredArgsConstructor
public class AdminUserController {

    private final AdminUserService service;

    // 1. Danh sách tài khoản, mới nhất trước, kèm số đơn và tổng chi tiêu
    @GetMapping
    public ResponseEntity<ApiResponse<List<AdminUserResponse>>> getUsers() {
        return ApiResponse.success(service.getUsers(), "Lấy danh sách người dùng thành công");
    }

    // 2. Khóa (BANNED) / mở khóa (ACTIVE) tài khoản
    @PatchMapping("/{id}/status")
    public ResponseEntity<ApiResponse<AdminUserResponse>> updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateUserStatusRequest request,
            @AuthenticationPrincipal CustomUserDetails admin) {
        AdminUserResponse user = service.updateStatus(id, request.getStatus(), admin.getId());
        return ApiResponse.success(user,
                user.getStatus() == UserStatus.BANNED ? "Đã khóa tài khoản" : "Đã mở khóa tài khoản");
    }
}
