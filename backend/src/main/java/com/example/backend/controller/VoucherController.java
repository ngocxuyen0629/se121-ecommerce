package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.voucher.VoucherDtos.*;
import com.example.backend.security.CustomUserDetails;
import com.example.backend.service.CartService;
import com.example.backend.service.VoucherService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class VoucherController {

    private final VoucherService voucherService;
    private final CartService cartService;

    // ===== Customer: kiểm tra/áp dụng voucher lên giỏ hàng hiện tại =====

    @PostMapping("/vouchers/apply")
    public ResponseEntity<ApiResponse<ApplyResponse>> apply(@AuthenticationPrincipal CustomUserDetails user,
            @Valid @RequestBody ApplyRequest request) {
        var subtotal = cartService.getCart(user.getId()).getSubtotal();
        return ApiResponse.success(voucherService.apply(request.getCode(), subtotal), "Áp dụng mã giảm giá thành công");
    }

    // ===== Admin (bảo vệ bởi /api/v1/admin/** ở SecurityConfig) =====

    @GetMapping("/admin/vouchers")
    public ResponseEntity<ApiResponse<List<VoucherResponse>>> getAll() {
        return ApiResponse.success(voucherService.getAll(), "Lấy danh sách voucher thành công");
    }

    @PostMapping("/admin/vouchers")
    public ResponseEntity<ApiResponse<VoucherResponse>> create(@Valid @RequestBody VoucherRequest request) {
        return ApiResponse.created(voucherService.create(request));
    }

    @PutMapping("/admin/vouchers/{id}")
    public ResponseEntity<ApiResponse<VoucherResponse>> update(@PathVariable Long id,
            @Valid @RequestBody VoucherRequest request) {
        return ApiResponse.success(voucherService.update(id, request), "Cập nhật voucher thành công");
    }

    @DeleteMapping("/admin/vouchers/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long id) {
        voucherService.delete(id);
        return ApiResponse.success(null, "Xóa voucher thành công");
    }
}
