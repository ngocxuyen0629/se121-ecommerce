package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.traceability.TraceabilityDtos.*;
import com.example.backend.service.TraceabilityService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.concurrent.TimeUnit;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class TraceabilityController {

    private final TraceabilityService service;

    // ===== Public (mã QR trỏ tới trang frontend gọi các API này) =====

    @GetMapping("/traceability/{code}")
    public ResponseEntity<ApiResponse<TraceResponse>> trace(@PathVariable String code) {
        return ApiResponse.success(service.trace(code), "Truy xuất nguồn gốc thành công");
    }

    @GetMapping("/traceability/products/{productId}")
    public ResponseEntity<ApiResponse<List<BatchSummary>>> batchesOfProduct(@PathVariable Long productId) {
        return ApiResponse.success(service.batchesOfProduct(productId), "Lấy danh sách lô hàng thành công");
    }

    @GetMapping(value = "/traceability/{code}/qr.png", produces = MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<byte[]> qr(@PathVariable String code, @RequestParam(defaultValue = "320") int size) {
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(1, TimeUnit.HOURS).cachePublic())
                .contentType(MediaType.IMAGE_PNG).body(service.qrImage(code, size));
    }

    // ===== Admin: lô hàng =====

    @GetMapping("/admin/batches")
    public ResponseEntity<ApiResponse<List<BatchSummary>>> adminBatches(
            @RequestParam(required = false) Long productId) {
        return ApiResponse.success(service.adminBatches(productId), "Lấy danh sách lô hàng thành công");
    }

    @PostMapping("/admin/batches")
    public ResponseEntity<ApiResponse<BatchSummary>> createBatch(@Valid @RequestBody BatchRequest request) {
        return ApiResponse.created(service.createBatch(request));
    }

    @PutMapping("/admin/batches/{id}")
    public ResponseEntity<ApiResponse<BatchSummary>> updateBatch(@PathVariable Long id,
            @Valid @RequestBody BatchRequest request) {
        return ApiResponse.success(service.updateBatch(id, request), "Cập nhật lô hàng thành công");
    }

    // ===== Admin: nhật ký canh tác =====

    @GetMapping("/admin/batches/{batchId}/farming-logs")
    public ResponseEntity<ApiResponse<List<LogInfo>>> logs(@PathVariable Long batchId) {
        return ApiResponse.success(service.logs(batchId), "Lấy nhật ký canh tác thành công");
    }

    @PostMapping("/admin/batches/{batchId}/farming-logs")
    public ResponseEntity<ApiResponse<LogInfo>> addLog(@PathVariable Long batchId,
            @Valid @RequestBody FarmingLogRequest request) {
        return ApiResponse.created(service.addLog(batchId, request));
    }

    @PutMapping("/admin/farming-logs/{id}")
    public ResponseEntity<ApiResponse<LogInfo>> updateLog(@PathVariable Long id,
            @Valid @RequestBody FarmingLogRequest request) {
        return ApiResponse.success(service.updateLog(id, request), "Cập nhật nhật ký thành công");
    }

    @DeleteMapping("/admin/farming-logs/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteLog(@PathVariable Long id) {
        service.deleteLog(id);
        return ApiResponse.success(null, "Xóa nhật ký thành công");
    }

    // ===== Admin: chứng nhận =====

    @GetMapping("/admin/vendors/{vendorId}/certifications")
    public ResponseEntity<ApiResponse<List<CertInfo>>> certs(@PathVariable Long vendorId) {
        return ApiResponse.success(service.vendorCertifications(vendorId), "Lấy danh sách chứng nhận thành công");
    }

    @PostMapping("/admin/vendors/{vendorId}/certifications")
    public ResponseEntity<ApiResponse<CertInfo>> addCert(@PathVariable Long vendorId,
            @Valid @RequestBody CertificationRequest request) {
        return ApiResponse.created(service.addCertification(vendorId, request));
    }

    @PutMapping("/admin/certifications/{id}")
    public ResponseEntity<ApiResponse<CertInfo>> updateCert(@PathVariable Long id,
            @Valid @RequestBody CertificationRequest request) {
        return ApiResponse.success(service.updateCertification(id, request), "Cập nhật chứng nhận thành công");
    }

    @PutMapping("/admin/products/{productId}/certifications")
    public ResponseEntity<ApiResponse<List<CertInfo>>> linkCerts(@PathVariable Long productId,
            @Valid @RequestBody LinkCertificationsRequest request) {
        return ApiResponse.success(service.linkProductCertifications(productId, request.getVendorCertificationIds()),
                "Gán chứng nhận cho sản phẩm thành công");
    }
}
