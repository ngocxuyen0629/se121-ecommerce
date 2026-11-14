package com.example.backend.mapper;

import com.example.backend.dto.product.ProductResponse;
import com.example.backend.dto.product.ProductVariantDtos.VariantResponse;
import com.example.backend.entity.Product;
import com.example.backend.entity.ProductBatch;
import com.example.backend.entity.ProductCertification;
import com.example.backend.entity.ProductMedia;
import com.example.backend.enums.Certification;
import com.example.backend.enums.MediaType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class ProductMapper {

    private final CertificationMapper certificationMapper;

    /** Dùng cho API của nhà vườn: thêm toàn bộ liên kết chứng nhận kèm trạng thái xác minh */
    public ProductResponse toVendorResponse(Product product) {
        ProductResponse response = toResponse(product);
        if (response != null) {
            response.setCertificationLinks(product.getProductCertifications().stream()
                    .map(certificationMapper::toLinkInfo)
                    .toList());
        }
        return response;
    }

    // Phải gọi trong transaction vì category/vendor/collections là lazy
    public ProductResponse toResponse(Product product) {
        if (product == null)
            return null;

        List<String> imageUrls = new ArrayList<>();
        String videoUrl = null;

        if (product.getMediaList() != null) {
            for (ProductMedia media : product.getMediaList()) {
                if (media.getMediaType() == MediaType.VIDEO) {
                    if (videoUrl == null) {
                        videoUrl = media.getUrl();
                    }
                } else {
                    imageUrls.add(media.getUrl());
                }
            }
        }

        Set<Certification> certifications = new HashSet<>();
        if (product.getProductCertifications() != null) {
            // Người mua chỉ thấy chứng nhận đã được admin xác minh cho đúng sản phẩm này
            certifications = product.getProductCertifications().stream()
                    .filter(ProductCertification::isPubliclyVisible)
                    .filter(pc -> pc.getVendorCertification().getCertificationType() != null)
                    .map(pc -> pc.getVendorCertification().getCertificationType())
                    .collect(Collectors.toSet());
        }

        LocalDate harvestDate = null;
        LocalDate expiryDate = null;
        if (product.getBatches() != null && !product.getBatches().isEmpty()) {
            ProductBatch latestBatch = product.getBatches().get(0);
            harvestDate = latestBatch.getHarvestDate();
            expiryDate = latestBatch.getExpiryDate();
        }

        return ProductResponse.builder()
                .id(product.getId())
                .name(product.getName())
                .slug(product.getSlug())
                .description(product.getDescription())
                .categoryId(product.getCategory().getId())
                .categoryName(product.getCategory().getName())
                .vendorId(product.getVendor() != null ? product.getVendor().getId() : null)
                .vendorName(product.getVendor() != null ? product.getVendor().getName() : null)
                .price(product.getPrice())
                .variants(product.getActiveVariants().stream()
                        .map(v -> VariantResponse.builder()
                                .id(v.getId()).name(v.getName())
                                .price(v.getPrice()).originalPrice(v.getOriginalPrice())
                                .stockQuantity(v.getStockQuantity())
                                .build())
                        .toList())
                .stockQuantity(product.getStockQuantity())
                .unit(product.getUnit())
                .region(product.getRegion())
                .season(product.getSeason())
                .certifications(certifications)
                .cultivationProcess(product.getCultivationProcess())
                .harvestDate(harvestDate)
                .expiryDate(expiryDate)
                .freshnessNote(product.getFreshnessNote())
                .imageUrls(imageUrls)
                .videoUrl(videoUrl)
                .status(product.getStatus())
                .createdAt(product.getCreatedAt())
                .updatedAt(product.getUpdatedAt())
                .build();
    }
}
