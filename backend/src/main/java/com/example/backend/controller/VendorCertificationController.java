package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.certification.CertificationDtos.VendorCertificationRequest;
import com.example.backend.dto.traceability.TraceabilityDtos.CertInfo;
import com.example.backend.security.CustomUserDetails;
import com.example.backend.service.CertificationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

// /api/v1/vendor/me/** chỉ cần đăng nhập (SecurityConfig); service bắt buộc gian hàng đã được duyệt
@RestController
@RequestMapping("/api/v1/vendor/me/certifications")
@RequiredArgsConstructor
public class VendorCertificationController {

    private final CertificationService service;

    @GetMapping
    public ResponseEntity<ApiResponse<List<CertInfo>>> list(@AuthenticationPrincipal CustomUserDetails user) {
        return ApiResponse.success(service.myCertifications(user.getId()), "Lấy danh sách chứng nhận thành công");
    }

    @PostMapping
    public ResponseEntity<ApiResponse<CertInfo>> create(@AuthenticationPrincipal CustomUserDetails user,
            @Valid @RequestBody VendorCertificationRequest request) {
        return ApiResponse.created(service.create(user.getId(), request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<CertInfo>> update(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long id, @Valid @RequestBody VendorCertificationRequest request) {
        return ApiResponse.success(service.update(user.getId(), id, request),
                "Đã nộp lại chứng nhận, vui lòng chờ duyệt");
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long id) {
        service.delete(user.getId(), id);
        return ApiResponse.success(null, "Xóa chứng nhận thành công");
    }
}
