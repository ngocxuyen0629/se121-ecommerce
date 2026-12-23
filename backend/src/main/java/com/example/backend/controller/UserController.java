package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.user.ChangePasswordRequest;
import com.example.backend.dto.user.ChangePasswordResponse;
import com.example.backend.dto.user.UpdateProfileRequest;
import com.example.backend.dto.user.UserProfileResponse;
import com.example.backend.security.CustomUserDetails;
import com.example.backend.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    // 1. Lấy thông tin tài khoản người dùng đang đăng nhập
    @GetMapping("/me")
    public ResponseEntity<ApiResponse<UserProfileResponse>> getMyProfile(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        UserProfileResponse response = userService.getMyProfile(userDetails.getId());
        return ApiResponse.success(response, "Lấy thông tin tài khoản thành công");
    }

    // 2. Cập nhật thông tin tài khoản người dùng đang đăng nhập
    @PutMapping("/me")
    public ResponseEntity<ApiResponse<UserProfileResponse>> updateMyProfile(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody UpdateProfileRequest request) {
        UserProfileResponse response = userService.updateMyProfile(userDetails.getId(), request);
        return ApiResponse.success(response, "Cập nhật thông tin tài khoản thành công");
    }

    // 3. Đổi mật khẩu của người dùng đang đăng nhập
    @PutMapping("/me/password")
    public ResponseEntity<ApiResponse<ChangePasswordResponse>> changeMyPassword(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody ChangePasswordRequest request) {
        ChangePasswordResponse response = userService.changeMyPassword(userDetails.getId(), request);
        return ApiResponse.success(response, "Đổi mật khẩu thành công");
    }
}
