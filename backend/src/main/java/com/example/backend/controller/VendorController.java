package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.vendor.VendorRegisterRequest;
import com.example.backend.dto.vendor.VendorResponse;
import com.example.backend.dto.vendor.VendorUpdateRequest;
import com.example.backend.security.CustomUserDetails;
import com.example.backend.service.VendorService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/vendor")
@RequiredArgsConstructor
public class VendorController {

    private final VendorService vendorService;

    // 1. Xem hồ sơ gian hàng của tôi (kể cả trạng thái duyệt / lý do từ chối)
    @GetMapping("/me")
    public ResponseEntity<ApiResponse<VendorResponse>> getMyProfile(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        return ApiResponse.success(vendorService.getMyProfile(userDetails.getId()),
                "Lấy hồ sơ nhà vườn thành công");
    }

    // 2. Cập nhật thông tin hiển thị của gian hàng
    @PutMapping("/me")
    public ResponseEntity<ApiResponse<VendorResponse>> updateMyProfile(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody VendorUpdateRequest request) {
        return ApiResponse.success(vendorService.updateMyProfile(userDetails.getId(), request),
                "Cập nhật hồ sơ nhà vườn thành công");
    }

    // 3. Nộp / nộp lại hồ sơ mở gian hàng
    @PostMapping("/me/application")
    public ResponseEntity<ApiResponse<VendorResponse>> submitApplication(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody VendorRegisterRequest request) {
        return ApiResponse.success(vendorService.submitApplication(userDetails.getId(), request),
                "Nộp hồ sơ thành công, vui lòng chờ quản trị viên duyệt");
    }
}
