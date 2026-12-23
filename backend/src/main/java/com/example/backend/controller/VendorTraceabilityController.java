package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.traceability.TraceabilityDtos.FarmingLogRequest;
import com.example.backend.dto.traceability.TraceabilityDtos.LogInfo;
import com.example.backend.dto.traceability.TraceabilityDtos.VendorBatchRequest;
import com.example.backend.dto.traceability.TraceabilityDtos.VendorBatchResponse;
import com.example.backend.security.CustomUserDetails;
import com.example.backend.service.VendorTraceabilityService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

// Nhà vườn quản lý lô hàng + nhật ký canh tác (truy xuất nguồn gốc) của sản phẩm mình.
// /api/v1/vendor/** yêu cầu role VENDOR (SecurityConfig); service kiểm tra gian hàng đã duyệt và quyền sở hữu
@RestController
@RequestMapping("/api/v1/vendor")
@RequiredArgsConstructor
public class VendorTraceabilityController {

    private final VendorTraceabilityService service;

    // ===== Lô hàng =====

    @GetMapping("/batches")
    public ResponseEntity<ApiResponse<List<VendorBatchResponse>>> listBatches(
            @AuthenticationPrincipal CustomUserDetails user,
            @RequestParam(required = false) Long productId) {
        return ApiResponse.success(service.listBatches(user.getId(), productId), "Lấy danh sách lô hàng thành công");
    }

    @GetMapping("/batches/{id}")
    public ResponseEntity<ApiResponse<VendorBatchResponse>> getBatch(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long id) {
        return ApiResponse.success(service.getBatch(user.getId(), id), "Lấy chi tiết lô hàng thành công");
    }

    @PostMapping("/batches")
    public ResponseEntity<ApiResponse<VendorBatchResponse>> createBatch(
            @AuthenticationPrincipal CustomUserDetails user,
            @Valid @RequestBody VendorBatchRequest request) {
        return ApiResponse.created(service.createBatch(user.getId(), request));
    }

    @PutMapping("/batches/{id}")
    public ResponseEntity<ApiResponse<VendorBatchResponse>> updateBatch(
            @AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long id, @Valid @RequestBody VendorBatchRequest request) {
        return ApiResponse.success(service.updateBatch(user.getId(), id, request), "Cập nhật lô hàng thành công");
    }

    @DeleteMapping("/batches/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteBatch(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long id) {
        service.deleteBatch(user.getId(), id);
        return ApiResponse.success(null, "Xóa lô hàng thành công");
    }

    // ===== Nhật ký canh tác =====

    @GetMapping("/batches/{batchId}/farming-logs")
    public ResponseEntity<ApiResponse<List<LogInfo>>> listLogs(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long batchId) {
        return ApiResponse.success(service.listLogs(user.getId(), batchId), "Lấy nhật ký canh tác thành công");
    }

    @PostMapping("/batches/{batchId}/farming-logs")
    public ResponseEntity<ApiResponse<LogInfo>> addLog(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long batchId, @Valid @RequestBody FarmingLogRequest request) {
        return ApiResponse.created(service.addLog(user.getId(), batchId, request));
    }

    @PutMapping("/farming-logs/{id}")
    public ResponseEntity<ApiResponse<LogInfo>> updateLog(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long id, @Valid @RequestBody FarmingLogRequest request) {
        return ApiResponse.success(service.updateLog(user.getId(), id, request), "Cập nhật nhật ký thành công");
    }

    @DeleteMapping("/farming-logs/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteLog(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long id) {
        service.deleteLog(user.getId(), id);
        return ApiResponse.success(null, "Xóa nhật ký thành công");
    }
}
