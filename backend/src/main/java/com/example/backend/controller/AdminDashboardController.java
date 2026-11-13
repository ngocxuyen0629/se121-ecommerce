package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.admin.AdminDashboardDtos.AdminDashboardResponse;
import com.example.backend.service.AdminDashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

// Tổng quan hệ thống. /api/v1/admin/** yêu cầu role ADMIN (SecurityConfig).
// from/to dạng yyyy-MM-dd (tính trọn ngày); bỏ trống thì mặc định 7 ngày gần nhất.
@RestController
@RequestMapping("/api/v1/admin/dashboard")
@RequiredArgsConstructor
public class AdminDashboardController {

    private final AdminDashboardService service;

    @GetMapping
    public ResponseEntity<ApiResponse<AdminDashboardResponse>> get(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ApiResponse.success(service.getDashboard(from, to), "Lấy số liệu tổng quan hệ thống thành công");
    }
}
