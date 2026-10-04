package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.address.AddressRequest;
import com.example.backend.dto.address.AddressResponse;
import com.example.backend.security.CustomUserDetails;
import com.example.backend.service.AddressService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/addresses")
@RequiredArgsConstructor
public class AddressController {

    private final AddressService addressService;

    // 1. Lấy danh sách sổ địa chỉ của tôi
    @GetMapping
    public ResponseEntity<ApiResponse<List<AddressResponse>>> getMyAddresses(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        List<AddressResponse> responses = addressService.getMyAddresses(userDetails.getId());
        return ApiResponse.success(responses, "Lấy danh sách địa chỉ thành công");
    }

    // 2. Lấy địa chỉ mặc định
    @GetMapping("/default")
    public ResponseEntity<ApiResponse<AddressResponse>> getDefaultAddress(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        AddressResponse response = addressService.getDefaultAddress(userDetails.getId());
        return ApiResponse.success(response, "Lấy địa chỉ mặc định thành công");
    }

    // 3. Thêm mới một địa chỉ
    @PostMapping
    public ResponseEntity<ApiResponse<AddressResponse>> createAddress(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody AddressRequest request) {
        AddressResponse response = addressService.createAddress(userDetails.getId(), request);
        return ApiResponse.created(response);
    }

    // 4. Sửa địa chỉ
    @PutMapping("/{addressId}")
    public ResponseEntity<ApiResponse<AddressResponse>> updateAddress(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long addressId,
            @Valid @RequestBody AddressRequest request) {
        AddressResponse response = addressService.updateAddress(userDetails.getId(), addressId, request);
        return ApiResponse.success(response, "Cập nhật địa chỉ thành công");
    }

    // 5. Xóa địa chỉ
    @DeleteMapping("/{addressId}")
    public ResponseEntity<ApiResponse<Void>> deleteAddress(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long addressId) {
        addressService.deleteAddress(userDetails.getId(), addressId);
        return ApiResponse.success(null, "Xóa địa chỉ thành công");
    }

    // 6. Đặt một địa chỉ làm mặc định
    @PatchMapping("/{addressId}/default")
    public ResponseEntity<ApiResponse<AddressResponse>> setDefaultAddress(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @PathVariable Long addressId) {
        AddressResponse response = addressService.setDefaultAddress(userDetails.getId(), addressId);
        return ApiResponse.success(response, "Đặt địa chỉ mặc định thành công");
    }
}
