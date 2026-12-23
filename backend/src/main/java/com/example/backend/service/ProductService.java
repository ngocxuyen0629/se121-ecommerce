package com.example.backend.service;

import com.example.backend.config.CacheConfig;
import com.example.backend.config.EvictPublicCaches;
import org.springframework.cache.annotation.Cacheable;
import com.example.backend.dto.PageResponse;
import com.example.backend.dto.product.ProductFilter;
import com.example.backend.dto.product.ProductRequest;
import com.example.backend.dto.product.ProductResponse;
import com.example.backend.entity.*;
import com.example.backend.enums.BatchStatus;
import com.example.backend.enums.CategoryStatus;
import com.example.backend.enums.CertificationStatus;
import com.example.backend.enums.MediaType;
import com.example.backend.enums.ProductCertificationStatus;
import com.example.backend.enums.ProductStatus;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.mapper.ProductMapper;
import com.example.backend.repository.CategoryRepository;
import com.example.backend.repository.ProductRepository;
import com.example.backend.repository.VendorRepository;
import com.example.backend.util.RegionResolver;
import com.example.backend.util.SlugUtils;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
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

    // Khóa cache cho kết quả tìm kiếm công khai (ProductFilter không có equals/hashCode nên tự ghép từ các trường)
    public static String searchKey(ProductFilter f, String sort, int page, int size) {
        return String.join("|", String.valueOf(f.getKeyword()), String.valueOf(f.getCategoryId()), String.valueOf(f.getRegion()),
                String.valueOf(f.getSeason()), String.valueOf(f.getCertification()), String.valueOf(f.getMinPrice()),
                String.valueOf(f.getMaxPrice()), String.valueOf(sort), String.valueOf(page), String.valueOf(size));
    }

    // ===== Public / Client =====

    @Transactional(readOnly = true)
    @Cacheable(cacheNames = CacheConfig.REGIONS, sync = true)
    public java.util.List<String> getRegions() {
        return productRepository.findDistinctPublicRegions();
    }

    @Transactional(readOnly = true)
    @Cacheable(cacheNames = CacheConfig.PRODUCTS, key = "T(com.example.backend.service.ProductService).searchKey(#filter, #sort, #page, #size)", sync = true)
    public PageResponse<ProductResponse> search(ProductFilter filter, String sort, int page, int size) {
        // Khách hàng không thấy sản phẩm đã ẩn, thuộc danh mục tạm ngưng hoặc của nhà vườn chưa duyệt / bị khóa
        Specification<Product> spec = buildSpec(filter).and(ProductVisibility.publicSpec());
        return PageResponse.of(productRepository.findAll(spec, pageable(sort, page, size)), productMapper::toResponse);
    }

    @Transactional(readOnly = true)
    @Cacheable(cacheNames = CacheConfig.PRODUCT, key = "#id", sync = true)
    public ProductResponse getPublicById(Long id) {
        Product product = findOrThrow(id);
        if (!ProductVisibility.isPubliclyVisible(product)) {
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
    @EvictPublicCaches
    public ProductResponse create(ProductRequest request) {
        return productMapper.toResponse(createEntity(request));
    }

    @Transactional
    @EvictPublicCaches
    public ProductResponse update(Long id, ProductRequest request) {
        return productMapper.toResponse(updateEntity(findOrThrow(id), request));
    }

    // Chỉ đổi trạng thái (ẩn/hiện), không ghi đè các trường khác của sản phẩm
    @Transactional
    @EvictPublicCaches
    public ProductResponse updateStatus(Long id, ProductStatus status) {
        Product product = findOrThrow(id);
        product.setStatus(status);
        return productMapper.toResponse(productRepository.save(product));
    }

    // ===== Dùng chung cho admin và nhà vườn (VendorProductService) — gọi trong transaction =====

    public Product createEntity(ProductRequest request) {
        Product product = Product.builder()
                .name(request.getName().trim())
                .slug(uniqueSlug(request.getName()))
                .build();
        applyRequest(product, request);
        return productRepository.save(product);
    }

    public Product updateEntity(Product product, ProductRequest request) {
        String name = request.getName().trim();
        if (!name.equals(product.getName())) {
            product.setName(name);
            product.setSlug(uniqueSlug(name));
        }
        applyRequest(product, request);
        return productRepository.save(product);
    }

    @Transactional
    @EvictPublicCaches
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
        // Không cho tạo / chuyển sản phẩm vào danh mục tạm ngưng (sản phẩm cũ giữ nguyên danh mục thì vẫn sửa được)
        boolean sameCategory = product.getCategory() != null && category.getId() != null
                && category.getId().equals(product.getCategory().getId());
        if (category.getStatus() == CategoryStatus.INACTIVE && !sameCategory) {
            throw new IllegalArgumentException("Danh mục \"" + category.getName() + "\" đang tạm ngưng, không thể thêm sản phẩm");
        }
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
        // Sản phẩm có phân loại: giá chung luôn là giá thấp nhất của các phân loại
        product.getActiveVariants().stream()
                .map(com.example.backend.entity.ProductVariant::getPrice)
                .min(java.util.Comparator.naturalOrder())
                .ifPresent(product::setPrice);
        // Tồn kho (null = không giới hạn); chỉ có tác dụng khi sản phẩm không có phân loại
        product.setStockQuantity(request.getStockQuantity());
        product.setUnit(request.getUnit());
        product.setRegion(request.getRegion());
        product.setSeason(request.getSeason());
        product.setCultivationProcess(request.getCultivationProcess());
        product.setFreshnessNote(request.getFreshnessNote());

        // Xử lý media (hình ảnh / video)
        if (request.getImageUrls() != null) {
            product.getMediaList().clear();
            int order = 0;
            for (String url : request.getImageUrls()) {
                product.addMedia(ProductMedia.builder()
                        .url(url)
                        .mediaType(MediaType.IMAGE)
                        .isPrimary(order == 0)
                        .displayOrder(order++)
                        .build());
            }
            if (request.getVideoUrl() != null && !request.getVideoUrl().isBlank()) {
                product.addMedia(ProductMedia.builder()
                        .url(request.getVideoUrl())
                        .mediaType(MediaType.VIDEO)
                        .isPrimary(false)
                        .displayOrder(order++)
                        .build());
            }
        }

        // Xử lý lô hàng mặc định khi có thông tin ngày thu hoạch / hạn sử dụng
        if (request.getHarvestDate() != null || request.getExpiryDate() != null) {
            ProductBatch batch;
            if (product.getBatches() == null || product.getBatches().isEmpty()) {
                batch = ProductBatch.builder()
                        .batchCode("BATCH-" + System.currentTimeMillis())
                        .status(BatchStatus.IN_STOCK)
                        .build();
                product.addBatch(batch);
            } else {
                batch = product.getBatches().get(0);
            }
            batch.setHarvestDate(request.getHarvestDate());
            batch.setExpiryDate(request.getExpiryDate());
        }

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
        // Người dùng/AI có thể nhập địa danh ("Đà Lạt") thay vì tên tỉnh lưu trong DB ("Lâm Đồng"): ánh xạ về giá trị vùng thật
        boolean hasRegion = f.getRegion() != null && !f.getRegion().isBlank();
        List<String> regions = hasRegion
                ? RegionResolver.resolve(f.getRegion(), productRepository.findDistinctRegions())
                : List.of();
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
            if (hasRegion) {
                if (regions.isEmpty()) {
                    p.add(cb.equal(cb.lower(root.get("region")), f.getRegion().trim().toLowerCase(Locale.ROOT)));
                } else {
                    p.add(root.get("region").in(regions));
                }
            }
            if (f.getSeason() != null) {
                p.add(cb.equal(root.get("season"), f.getSeason()));
            }
            if (f.getCertification() != null) {
                if (query != null) {
                    query.distinct(true);
                }
                // Chỉ tính chứng nhận đã được xác minh cho sản phẩm và giấy chứng nhận còn được duyệt, còn hạn
                Join<Product, ProductCertification> pc = root.join("productCertifications");
                Join<ProductCertification, VendorCertification> vc = pc.join("vendorCertification");
                p.add(cb.equal(vc.get("certificationType"), f.getCertification()));
                p.add(cb.equal(vc.get("status"), CertificationStatus.APPROVED));
                p.add(cb.equal(pc.get("status"), ProductCertificationStatus.APPROVED));
                p.add(cb.or(cb.isNull(vc.get("expiryDate")),
                        cb.greaterThanOrEqualTo(vc.get("expiryDate"), VendorCertification.today())));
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
