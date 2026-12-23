package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.certification.CertificationDtos.CertLinkReviewInfo;
import com.example.backend.dto.certification.CertificationDtos.ReviewRequest;
import com.example.backend.dto.traceability.TraceabilityDtos.CertInfo;
import com.example.backend.enums.CertificationStatus;
import com.example.backend.enums.ProductCertificationStatus;
import com.example.backend.service.CertificationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

// /api/v1/admin/** yêu cầu role ADMIN (SecurityConfig)
@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
public class AdminCertificationController {

    private final CertificationService service;

    // ===== Bước 1: duyệt giấy chứng nhận (kèm danh sách sản phẩm vendor khai) =====

    // status không truyền = tất cả (mới nhất trước); có truyền = hàng đợi (cũ nhất trước)
    @GetMapping("/certifications")
    public ResponseEntity<ApiResponse<List<CertInfo>>> certifications(
            @RequestParam(required = false) CertificationStatus status) {
        return ApiResponse.success(service.adminList(status), "Lấy danh sách chứng nhận thành công");
    }

    @PatchMapping("/certifications/{id}/review")
    public ResponseEntity<ApiResponse<CertInfo>> reviewCertification(@PathVariable Long id,
            @Valid @RequestBody ReviewRequest request) {
        return ApiResponse.success(service.review(id, request),
                Boolean.TRUE.equals(request.getApproved()) ? "Đã duyệt chứng nhận" : "Đã từ chối chứng nhận");
    }

    // ===== Bước 2: xác minh chứng nhận gắn vào từng sản phẩm =====

    @GetMapping("/product-certifications")
    public ResponseEntity<ApiResponse<List<CertLinkReviewInfo>>> productCertifications(
            @RequestParam(required = false) ProductCertificationStatus status) {
        return ApiResponse.success(service.adminLinks(status), "Lấy danh sách chứng nhận sản phẩm thành công");
    }

    @PatchMapping("/product-certifications/{id}/review")
    public ResponseEntity<ApiResponse<CertLinkReviewInfo>> reviewProductCertification(@PathVariable Long id,
            @Valid @RequestBody ReviewRequest request) {
        return ApiResponse.success(service.reviewLink(id, request),
                Boolean.TRUE.equals(request.getApproved()) ? "Đã xác minh chứng nhận cho sản phẩm"
                        : "Đã từ chối chứng nhận cho sản phẩm");
    }
}
