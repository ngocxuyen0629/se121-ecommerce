package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.cart.CartDtos.*;
import com.example.backend.security.CustomUserDetails;
import com.example.backend.service.CartService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/cart")
@RequiredArgsConstructor
public class CartController {

    private final CartService cartService;

    @GetMapping
    public ResponseEntity<ApiResponse<CartResponse>> getCart(@AuthenticationPrincipal CustomUserDetails user) {
        return ApiResponse.success(cartService.getCart(user.getId()), "Lấy giỏ hàng thành công");
    }

    @PostMapping("/items")
    public ResponseEntity<ApiResponse<CartResponse>> addItem(@AuthenticationPrincipal CustomUserDetails user,
            @Valid @RequestBody AddItemRequest request) {
        return ApiResponse.success(cartService.addItem(user.getId(), request), "Đã thêm vào giỏ hàng");
    }

    @PutMapping("/items/{itemId}")
    public ResponseEntity<ApiResponse<CartResponse>> updateQuantity(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long itemId, @Valid @RequestBody UpdateItemRequest request) {
        return ApiResponse.success(cartService.updateQuantity(user.getId(), itemId, request),
                "Cập nhật số lượng thành công");
    }

    @DeleteMapping("/items/{itemId}")
    public ResponseEntity<ApiResponse<CartResponse>> removeItem(@AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long itemId) {
        return ApiResponse.success(cartService.removeItem(user.getId(), itemId), "Đã xóa khỏi giỏ hàng");
    }

    @DeleteMapping
    public ResponseEntity<ApiResponse<CartResponse>> clear(@AuthenticationPrincipal CustomUserDetails user) {
        return ApiResponse.success(cartService.clear(user.getId()), "Đã xóa toàn bộ giỏ hàng");
    }
}
