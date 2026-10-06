package com.example.backend.service;

import com.example.backend.dto.PageResponse;
import com.example.backend.dto.product.ProductFilter;
import com.example.backend.dto.product.ProductRequest;
import com.example.backend.dto.product.ProductResponse;
import com.example.backend.entity.Category;
import com.example.backend.entity.Product;
import com.example.backend.entity.Vendor;
import com.example.backend.enums.ProductStatus;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.mapper.ProductMapper;
import com.example.backend.repository.CategoryRepository;
import com.example.backend.repository.ProductRepository;
import com.example.backend.repository.VendorRepository;
import com.example.backend.util.SlugUtils;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class ProductService {
    private static final int MAX_PAGE_SIZE = 100;

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final VendorRepository vendorRepository;
    private final ProductMapper productMapper;

    // ===== Public / Client =====

    @Transactional(readOnly = true)
    public PageResponse<ProductResponse> search(ProductFilter filter, String sort, int page, int size) {
        // Khách hàng không thấy sản phẩm đã ẩn
        Specification<Product> spec = buildSpec(filter).and((root, query, cb) -> cb.notEqual(root.get("status"), ProductStatus.HIDDEN));
        return PageResponse.of(productRepository.findAll(spec, pageable(sort, page, size)), productMapper::toResponse);
    }

    @Transactional(readOnly = true)
    public ProductResponse getPublicById(Long id) {
        Product product = findOrThrow(id);
        if (product.getStatus() == ProductStatus.HIDDEN) {
            throw new ResourceNotFoundException("Không tìm thấy sản phẩm với id: " + id);
        }
        return productMapper.toResponse(product);
    }

    // ===== Admin =====

    @Transactional(readOnly = true)
    public PageResponse<ProductResponse> adminSearch(ProductFilter filter, String sort, int page, int size) {
        return PageResponse.of(productRepository.findAll(buildSpec(filter), pageable(sort, page, size)),
                productMapper::toResponse);
    }

    @Transactional(readOnly = true)
    public ProductResponse getById(Long id) {
        return productMapper.toResponse(findOrThrow(id));
    }

    @Transactional
    public ProductResponse create(ProductRequest request) {
        Product product = Product.builder()
                .name(request.getName().trim())
                .slug(uniqueSlug(request.getName()))
                .build();
        applyRequest(product, request);
        return productMapper.toResponse(productRepository.save(product));
    }

    @Transactional
    public ProductResponse update(Long id, ProductRequest request) {
        Product product = findOrThrow(id);
        String name = request.getName().trim();
        if (!name.equals(product.getName())) {
            product.setName(name);
            product.setSlug(uniqueSlug(name));
        }
        applyRequest(product, request);
        return productMapper.toResponse(productRepository.save(product));
    }

    @Transactional
    public void delete(Long id) {
        Product product = findOrThrow(id);
        product.setDeleted(true);
        productRepository.save(product);
    }

    // ===== Helpers =====

    private void applyRequest(Product product, ProductRequest request) {
        if (request.getExpiryDate() != null && request.getHarvestDate() != null
                && request.getExpiryDate().isBefore(request.getHarvestDate())) {
            throw new IllegalArgumentException("Hạn sử dụng không được trước ngày thu hoạch");
        }

        Category category = categoryRepository.findById(request.getCategoryId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy danh mục với id: " + request.getCategoryId()));
        Vendor vendor = null;
        if (request.getVendorId() != null) {
            vendor = vendorRepository.findById(request.getVendorId())
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Không tìm thấy nhà vườn với id: " + request.getVendorId()));
        }

        product.setName(request.getName().trim());
        product.setDescription(request.getDescription());
        product.setCategory(category);
        product.setVendor(vendor);
        product.setPrice(request.getPrice());
        product.setUnit(request.getUnit());
        product.setRegion(request.getRegion());
        product.setSeason(request.getSeason());
        product.setCertifications(request.getCertifications() != null
                ? new HashSet<>(request.getCertifications())
                : new HashSet<>());
        product.setCultivationProcess(request.getCultivationProcess());
        product.setHarvestDate(request.getHarvestDate());
        product.setExpiryDate(request.getExpiryDate());
        product.setFreshnessNote(request.getFreshnessNote());
        product.setImageUrls(request.getImageUrls() != null
                ? new ArrayList<>(request.getImageUrls())
                : new ArrayList<>());
        product.setVideoUrl(request.getVideoUrl());
        if (request.getStatus() != null) {
            product.setStatus(request.getStatus());
        }
    }

    private Product findOrThrow(Long id) {
        return productRepository.findByIdAndDeletedFalse(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm với id: " + id));
    }

    private String uniqueSlug(String name) {
        String base = SlugUtils.toSlug(name);
        String slug = base;
        int i = 2;
        while (productRepository.existsBySlug(slug)) {
            slug = base + "-" + i++;
        }
        return slug;
    }

    private Pageable pageable(String sort, int page, int size) {
        Sort order = switch (sort == null ? "newest" : sort) {
            case "price_asc" -> Sort.by("price").ascending();
            case "price_desc" -> Sort.by("price").descending();
            case "name" -> Sort.by("name").ascending();
            default -> Sort.by("createdAt").descending();
        };
        // Thêm id để thứ tự phân trang ổn định
        order = order.and(Sort.by("id").descending());
        return PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_PAGE_SIZE), order);
    }

    private Specification<Product> buildSpec(ProductFilter f) {
        return (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            p.add(cb.isFalse(root.get("deleted")));

            if (f.getKeyword() != null && !f.getKeyword().isBlank()) {
                String like = "%" + f.getKeyword().trim().toLowerCase(Locale.ROOT) + "%";
                p.add(cb.or(
                        cb.like(cb.lower(root.get("name")), like),
                        cb.like(cb.lower(root.get("region")), like)));
            }
            if (f.getCategoryId() != null) {
                p.add(cb.equal(root.get("category").get("id"), f.getCategoryId()));
            }
            if (f.getRegion() != null && !f.getRegion().isBlank()) {
                p.add(cb.equal(cb.lower(root.get("region")), f.getRegion().trim().toLowerCase(Locale.ROOT)));
            }
            if (f.getSeason() != null) {
                p.add(cb.equal(root.get("season"), f.getSeason()));
            }
            if (f.getCertification() != null) {
                p.add(cb.isMember(f.getCertification(), root.get("certifications")));
            }
            if (f.getStatus() != null) {
                p.add(cb.equal(root.get("status"), f.getStatus()));
            }
            if (f.getMinPrice() != null) {
                p.add(cb.greaterThanOrEqualTo(root.get("price"), f.getMinPrice()));
            }
            if (f.getMaxPrice() != null) {
                p.add(cb.lessThanOrEqualTo(root.get("price"), f.getMaxPrice()));
            }
            return cb.and(p.toArray(new Predicate[0]));
        };
    }
}
