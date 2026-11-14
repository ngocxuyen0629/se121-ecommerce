package com.example.backend.dto.product;

import com.example.backend.dto.certification.CertificationDtos.CertLinkInfo;
import com.example.backend.dto.product.ProductVariantDtos.VariantResponse;
import com.example.backend.enums.Certification;
import com.example.backend.enums.ProductStatus;
import com.example.backend.enums.ProductUnit;
import com.example.backend.enums.Season;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductResponse {
    private Long id;
    private String name;
    private String slug;
    private String description;
    private Long categoryId;
    private String categoryName;
    private Long vendorId;
    private String vendorName;
    // Có phân loại thì là giá thấp nhất trong các phân loại
    private BigDecimal price;
    // Phân loại đang bán (rỗng = bán theo giá chung)
    private List<VariantResponse> variants;
    // Tồn kho của sản phẩm không có phân loại (null = không giới hạn); có phân loại thì xem từng phân loại
    private BigDecimal stockQuantity;
    private ProductUnit unit;
    private String region;
    private Season season;
    // Chỉ các chứng nhận đã được xác minh (hiển thị cho người mua)
    private Set<Certification> certifications;
    // Mọi liên kết chứng nhận kèm trạng thái xác minh: chỉ có trong API của nhà vườn sở hữu (công khai = null)
    private List<CertLinkInfo> certificationLinks;
    private String cultivationProcess;
    private LocalDate harvestDate;
    private LocalDate expiryDate;
    private String freshnessNote;
    private List<String> imageUrls;
    private String videoUrl;
    private ProductStatus status;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
