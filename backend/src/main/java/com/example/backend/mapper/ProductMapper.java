package com.example.backend.mapper;

import com.example.backend.dto.product.ProductResponse;
import com.example.backend.entity.Product;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.HashSet;

@Component
public class ProductMapper {

    // Phải gọi trong transaction vì category/vendor/collections là lazy
    public ProductResponse toResponse(Product product) {
        if (product == null)
            return null;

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
                .unit(product.getUnit())
                .region(product.getRegion())
                .season(product.getSeason())
                .certifications(new HashSet<>(product.getCertifications()))
                .cultivationProcess(product.getCultivationProcess())
                .harvestDate(product.getHarvestDate())
                .expiryDate(product.getExpiryDate())
                .freshnessNote(product.getFreshnessNote())
                .imageUrls(new ArrayList<>(product.getImageUrls()))
                .videoUrl(product.getVideoUrl())
                .status(product.getStatus())
                .createdAt(product.getCreatedAt())
                .updatedAt(product.getUpdatedAt())
                .build();
    }
}
