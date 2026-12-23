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

    // ===== API theo dòng (productId, variantId): FE cập nhật localStorage trước rồi gọi ngầm =====

    // Đặt số lượng tuyệt đối (chưa có thì thêm). Gửi lại nhiều lần vẫn cùng kết quả
    @PutMapping("/lines")
    public ResponseEntity<ApiResponse<CartResponse>> setLine(@AuthenticationPrincipal CustomUserDetails user,
            @Valid @RequestBody LineRequest request) {
        return ApiResponse.success(cartService.setLine(user.getId(), request), "Đã cập nhật giỏ hàng");
    }

    // DELETE /cart/lines?productId=1&variantId=2 (bỏ variantId nếu sản phẩm không có phân loại)
    @DeleteMapping("/lines")
    public ResponseEntity<ApiResponse<CartResponse>> removeLine(@AuthenticationPrincipal CustomUserDetails user,
            @RequestParam Long productId, @RequestParam(required = false) Long variantId) {
        return ApiResponse.success(cartService.removeLine(user.getId(), productId, variantId), "Đã xóa khỏi giỏ hàng");
    }

    // Thay toàn bộ giỏ bằng giỏ ở client: dùng để đối soát khi gọi ngầm bị lỗi, hoặc ngay sau đăng nhập
    @PutMapping
    public ResponseEntity<ApiResponse<CartResponse>> replace(@AuthenticationPrincipal CustomUserDetails user,
            @Valid @RequestBody SyncRequest request) {
        return ApiResponse.success(cartService.replace(user.getId(), request.getItems()), "Đã đồng bộ giỏ hàng");
    }

    @DeleteMapping
    public ResponseEntity<ApiResponse<CartResponse>> clear(@AuthenticationPrincipal CustomUserDetails user) {
        return ApiResponse.success(cartService.clear(user.getId()), "Đã xóa toàn bộ giỏ hàng");
    }
}
