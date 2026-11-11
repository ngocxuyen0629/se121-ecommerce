package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.vendor.VendorRejectRequest;
import com.example.backend.dto.vendor.VendorResponse;
import com.example.backend.enums.VendorStatus;
import com.example.backend.service.VendorService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/vendors")
@RequiredArgsConstructor
public class AdminVendorController {

    private final VendorService vendorService;

    // 1. Danh sách nhà vườn, lọc theo trạng thái (không truyền = lấy tất cả)
    @GetMapping
    public ResponseEntity<ApiResponse<List<VendorResponse>>> getVendors(
            @RequestParam(required = false) VendorStatus status) {
        return ApiResponse.success(vendorService.getVendorsForAdmin(status),
                "Lấy danh sách nhà vườn thành công");
    }

    // 2. Chi tiết hồ sơ một nhà vườn
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<VendorResponse>> getVendor(@PathVariable Long id) {
        return ApiResponse.success(vendorService.getVendorForAdmin(id), "Lấy hồ sơ nhà vườn thành công");
    }

    // 3. Duyệt hồ sơ
    @PatchMapping("/{id}/approve")
    public ResponseEntity<ApiResponse<VendorResponse>> approve(@PathVariable Long id) {
        return ApiResponse.success(vendorService.approve(id), "Đã duyệt nhà vườn");
    }

    // 4. Từ chối hồ sơ (bắt buộc có lý do)
    @PatchMapping("/{id}/reject")
    public ResponseEntity<ApiResponse<VendorResponse>> reject(
            @PathVariable Long id,
            @Valid @RequestBody VendorRejectRequest request) {
        return ApiResponse.success(vendorService.reject(id, request.getReason()), "Đã từ chối hồ sơ nhà vườn");
    }

    // 5. Khóa gian hàng
    @PatchMapping("/{id}/lock")
    public ResponseEntity<ApiResponse<VendorResponse>> lock(@PathVariable Long id) {
        return ApiResponse.success(vendorService.lock(id), "Đã khóa gian hàng");
    }

    // 6. Mở khóa gian hàng
    @PatchMapping("/{id}/unlock")
    public ResponseEntity<ApiResponse<VendorResponse>> unlock(@PathVariable Long id) {
        return ApiResponse.success(vendorService.unlock(id), "Đã mở khóa gian hàng");
    }
}
