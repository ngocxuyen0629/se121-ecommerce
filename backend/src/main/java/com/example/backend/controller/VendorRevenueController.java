package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.vendor.VendorRevenueDtos.GroupBy;
import com.example.backend.dto.vendor.VendorRevenueDtos.RevenuePoint;
import com.example.backend.dto.vendor.VendorRevenueDtos.RevenueSummary;
import com.example.backend.dto.vendor.VendorRevenueDtos.TopProduct;
import com.example.backend.security.CustomUserDetails;
import com.example.backend.service.VendorRevenueService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

// Báo cáo doanh thu của gian hàng. /api/v1/vendor/** yêu cầu role VENDOR; service kiểm tra gian hàng đã được duyệt.
// from/to dạng yyyy-MM-dd (tính trọn ngày); bỏ trống thì mặc định 30 ngày gần nhất.
@RestController
@RequestMapping("/api/v1/vendor/revenue")
@RequiredArgsConstructor
public class VendorRevenueController {

    private final VendorRevenueService service;

    @GetMapping("/summary")
    public ResponseEntity<ApiResponse<RevenueSummary>> summary(@AuthenticationPrincipal CustomUserDetails user,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ApiResponse.success(service.summary(user.getId(), from, to), "Lấy tổng quan doanh thu thành công");
    }

    @GetMapping("/series")
    public ResponseEntity<ApiResponse<List<RevenuePoint>>> series(@AuthenticationPrincipal CustomUserDetails user,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "DAY") GroupBy groupBy) {
        return ApiResponse.success(service.series(user.getId(), from, to, groupBy),
                "Lấy doanh thu theo thời gian thành công");
    }

    @GetMapping("/top-products")
    public ResponseEntity<ApiResponse<List<TopProduct>>> topProducts(@AuthenticationPrincipal CustomUserDetails user,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "5") int limit) {
        return ApiResponse.success(service.topProducts(user.getId(), from, to, limit),
                "Lấy sản phẩm bán chạy thành công");
    }
}
