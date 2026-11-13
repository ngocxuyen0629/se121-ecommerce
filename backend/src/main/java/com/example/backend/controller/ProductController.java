package com.example.backend.controller;

import com.example.backend.dto.ApiResponse;
import com.example.backend.dto.PageResponse;
import com.example.backend.dto.product.ProductFilter;
import com.example.backend.dto.product.ProductRequest;
import com.example.backend.dto.product.ProductResponse;
import com.example.backend.dto.product.ProductStatusRequest;
import com.example.backend.enums.Certification;
import com.example.backend.enums.ProductStatus;
import com.example.backend.enums.Season;
import com.example.backend.service.ProductService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class ProductController {

    private final ProductService productService;

    // ===== Public =====

    // sort: newest (mặc định) | price_asc | price_desc | name
    @GetMapping("/products")
    public ResponseEntity<ApiResponse<PageResponse<ProductResponse>>> search(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String region,
            @RequestParam(required = false) Season season,
            @RequestParam(required = false) Certification certification,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(defaultValue = "newest") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size) {
        ProductFilter filter = ProductFilter.builder()
                .keyword(keyword).categoryId(categoryId).region(region).season(season)
                .certification(certification).minPrice(minPrice).maxPrice(maxPrice)
                .build();
        return ApiResponse.success(productService.search(filter, sort, page, size),
                "Lấy danh sách sản phẩm thành công");
    }

    @GetMapping("/products/regions")
    public ResponseEntity<ApiResponse<java.util.List<String>>> regions() {
        return ApiResponse.success(productService.getRegions(), "Lấy danh sách vùng miền thành công");
    }

    @GetMapping("/products/{id}")
    public ResponseEntity<ApiResponse<ProductResponse>> getById(@PathVariable Long id) {
        return ApiResponse.success(productService.getPublicById(id), "Lấy chi tiết sản phẩm thành công");
    }

    // ===== Admin =====

    @GetMapping("/admin/products")
    public ResponseEntity<ApiResponse<PageResponse<ProductResponse>>> adminSearch(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String region,
            @RequestParam(required = false) Season season,
            @RequestParam(required = false) Certification certification,
            @RequestParam(required = false) ProductStatus status,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(defaultValue = "newest") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size) {
        ProductFilter filter = ProductFilter.builder()
                .keyword(keyword).categoryId(categoryId).region(region).season(season)
                .certification(certification).status(status).minPrice(minPrice).maxPrice(maxPrice)
                .build();
        return ApiResponse.success(productService.adminSearch(filter, sort, page, size),
                "Lấy danh sách sản phẩm thành công");
    }

    @GetMapping("/admin/products/{id}")
    public ResponseEntity<ApiResponse<ProductResponse>> adminGetById(@PathVariable Long id) {
        return ApiResponse.success(productService.getById(id), "Lấy chi tiết sản phẩm thành công");
    }

    @PostMapping("/admin/products")
    public ResponseEntity<ApiResponse<ProductResponse>> create(@Valid @RequestBody ProductRequest request) {
        return ApiResponse.created(productService.create(request));
    }

    @PutMapping("/admin/products/{id}")
    public ResponseEntity<ApiResponse<ProductResponse>> update(@PathVariable Long id,
            @Valid @RequestBody ProductRequest request) {
        return ApiResponse.success(productService.update(id, request), "Cập nhật sản phẩm thành công");
    }

    @PatchMapping("/admin/products/{id}/status")
    public ResponseEntity<ApiResponse<ProductResponse>> updateStatus(@PathVariable Long id,
            @Valid @RequestBody ProductStatusRequest request) {
        return ApiResponse.success(productService.updateStatus(id, request.getStatus()),
                "Cập nhật trạng thái sản phẩm thành công");
    }

    @DeleteMapping("/admin/products/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long id) {
        productService.delete(id);
        return ApiResponse.success(null, "Xóa sản phẩm thành công");
    }
}
