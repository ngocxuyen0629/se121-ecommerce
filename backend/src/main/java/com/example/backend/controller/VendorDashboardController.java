package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.vendor.VendorDashboardDtos.VendorDashboardResponse;
import com.example.backend.security.CustomUserDetails;
import com.example.backend.service.VendorDashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

// /api/v1/vendor/** yêu cầu role VENDOR (SecurityConfig); service kiểm tra thêm gian hàng đã được duyệt
@RestController
@RequestMapping("/api/v1/vendor/dashboard")
@RequiredArgsConstructor
public class VendorDashboardController {

    private final VendorDashboardService service;

    @GetMapping
    public ResponseEntity<ApiResponse<VendorDashboardResponse>> get(@AuthenticationPrincipal CustomUserDetails user) {
        return ApiResponse.success(service.getDashboard(user.getId()), "Lấy số liệu tổng quan thành công");
    }
}
