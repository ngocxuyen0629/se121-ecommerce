package com.example.backend.dto.product;

import com.example.backend.dto.certification.CertificationDtos.CertLinkRequest;
import com.example.backend.dto.product.ProductVariantDtos.VariantRequest;
import com.example.backend.enums.ProductStatus;
import com.example.backend.enums.ProductUnit;
import com.example.backend.enums.Season;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * Nhà vườn tạo / sửa sản phẩm của chính mình.
 * Không có vendorId (lấy từ tài khoản đăng nhập) và không gắn chứng nhận tự do:
 * chỉ gắn qua certificationLinks, mỗi liên kết mới phải chờ admin xác minh.
 */
@Getter
@Setter
@NoArgsConstructor
public class VendorProductRequest {

    @NotBlank(message = "Tên sản phẩm không được để trống")
    @Size(max = 255, message = "Tên sản phẩm tối đa 255 ký tự")
    private String name;

    private String description;

    @NotNull(message = "Danh mục không được để trống")
    private Long categoryId;

    @NotNull(message = "Giá không được để trống")
    @DecimalMin(value = "0.0", inclusive = false, message = "Giá phải lớn hơn 0")
    private BigDecimal price;

    @NotNull(message = "Đơn vị tính không được để trống")
    private ProductUnit unit;

    // Tồn kho khi sản phẩm không có phân loại (có phân loại thì khai ở từng phân loại); null = không giới hạn
    @DecimalMin(value = "0.0", message = "Tồn kho không được âm")
    @Digits(integer = 13, fraction = 2, message = "Tồn kho không hợp lệ")
    private BigDecimal stockQuantity;

    /**
     * Khi sửa: tồn kho form đã tải lúc mở (loadedStockSent = true để phân biệt "null = không giới hạn" với "không gửi").
     * Không đổi so với lúc mở thì server giữ nguyên tồn kho hiện tại (có thể đã bị đơn hàng trừ);
     * đổi mà tồn kho hiện tại khác lúc mở thì báo xung đột.
     */
    private Boolean loadedStockSent;
    private BigDecimal loadedStockQuantity;

    @Size(max = 255, message = "Vùng trồng tối đa 255 ký tự")
    private String region;

    private Season season;

    private String cultivationProcess;

    private LocalDate harvestDate;

    private LocalDate expiryDate;

    @Size(max = 255, message = "Ghi chú bảo quản tối đa 255 ký tự")
    private String freshnessNote;

    @Size(max = 6, message = "Tối đa 6 ảnh")
    private List<String> imageUrls;

    @Size(max = 500)
    private String videoUrl;

    private ProductStatus status;

    @Valid
    @Size(max = 10, message = "Tối đa 10 chứng nhận")
    private List<CertLinkRequest> certificationLinks;

    /** Phân loại (giá riêng từng loại). Rỗng = sản phẩm bán theo giá chung ở trên. */
    @Valid
    @Size(max = 20, message = "Tối đa 20 phân loại")
    private List<VariantRequest> variants;

    /** Chuyển sang ProductRequest để dùng chung logic lưu sản phẩm, gán đúng nhà vườn đang đăng nhập */
    public ProductRequest toProductRequest(Long vendorId) {
        return ProductRequest.builder()
                .name(name).description(description).categoryId(categoryId).vendorId(vendorId)
                .price(price).stockQuantity(stockQuantity).unit(unit).region(region).season(season)
                .cultivationProcess(cultivationProcess).harvestDate(harvestDate).expiryDate(expiryDate)
                .freshnessNote(freshnessNote).imageUrls(imageUrls).videoUrl(videoUrl).status(status)
                .build();
    }
}
