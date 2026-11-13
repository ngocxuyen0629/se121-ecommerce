package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.traceability.TraceabilityDtos.*;
import com.example.backend.service.TraceabilityService;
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

    // ===== Admin: chỉ xem (lô hàng, nhật ký do nhà vườn tạo qua /vendor/**) =====

    @GetMapping("/admin/batches")
    public ResponseEntity<ApiResponse<List<BatchSummary>>> adminBatches(
            @RequestParam(required = false) Long productId) {
        return ApiResponse.success(service.adminBatches(productId), "Lấy danh sách lô hàng thành công");
    }

    @GetMapping("/admin/batches/{batchId}/farming-logs")
    public ResponseEntity<ApiResponse<List<LogInfo>>> logs(@PathVariable Long batchId) {
        return ApiResponse.success(service.logs(batchId), "Lấy nhật ký canh tác thành công");
    }
}
