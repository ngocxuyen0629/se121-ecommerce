package com.example.backend.service;

import com.example.backend.config.CacheConfig;
import com.example.backend.config.EvictPublicCaches;
import org.springframework.cache.annotation.Cacheable;
import com.example.backend.dto.category.CategoryRequest;
import com.example.backend.dto.category.CategoryResponse;
import com.example.backend.entity.Category;
import com.example.backend.enums.CategoryStatus;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.mapper.CategoryMapper;
import com.example.backend.repository.CategoryRepository;
import com.example.backend.repository.ProductRepository;
import com.example.backend.util.SlugUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CategoryService {
    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final CategoryMapper categoryMapper;

    @Transactional(readOnly = true)
    @Cacheable(cacheNames = CacheConfig.CATEGORIES, key = "'all'", sync = true)
    public List<CategoryResponse> getAll() {
        java.util.Map<Long, Long> counts = toCountMap(productRepository.countPublicByCategory());
        // Khách hàng không thấy danh mục tạm ngưng
        return categoryRepository.findAll(Sort.by("name")).stream()
                .filter(c -> c.getStatus() != CategoryStatus.INACTIVE)
                .map(categoryMapper::toResponse)
                .peek(c -> c.setProductCount(counts.getOrDefault(c.getId(), 0L)))
                .toList();
    }

    // Admin: tất cả danh mục (kể cả tạm ngưng) kèm số sản phẩm
    @Transactional(readOnly = true)
    public List<CategoryResponse> getAllForAdmin() {
        java.util.Map<Long, Long> counts = visibleCounts();
        return categoryRepository.findAll(Sort.by("name")).stream()
                .map(categoryMapper::toResponse)
                .peek(c -> c.setProductCount(counts.getOrDefault(c.getId(), 0L)))
                .toList();
    }

    @Transactional(readOnly = true)
    public CategoryResponse getById(Long id) {
        Category category = findOrThrow(id);
        if (category.getStatus() == CategoryStatus.INACTIVE) {
            throw new ResourceNotFoundException("Không tìm thấy danh mục với id: " + id);
        }
        return categoryMapper.toResponse(category);
    }

    @Transactional
    @EvictPublicCaches
    public CategoryResponse create(CategoryRequest request) {
        String name = request.getName().trim();
        if (categoryRepository.existsByNameIgnoreCase(name)) {
            throw new IllegalArgumentException("Danh mục đã tồn tại: " + name);
        }

        Category category = Category.builder()
                .name(name)
                .slug(uniqueSlug(name))
                .description(request.getDescription())
                .imageUrl(request.getImageUrl())
                .status(request.getStatus() != null ? request.getStatus() : CategoryStatus.ACTIVE)
                .build();
        return categoryMapper.toResponse(categoryRepository.save(category));
    }

    @Transactional
    @EvictPublicCaches
    public CategoryResponse update(Long id, CategoryRequest request) {
        Category category = findOrThrow(id);
        String name = request.getName().trim();
        if (categoryRepository.existsByNameIgnoreCaseAndIdNot(name, id)) {
            throw new IllegalArgumentException("Danh mục đã tồn tại: " + name);
        }

        if (!name.equals(category.getName())) {
            category.setName(name);
            category.setSlug(uniqueSlug(name));
        }
        category.setDescription(request.getDescription());
        if (request.getImageUrl() != null) {
            category.setImageUrl(request.getImageUrl());
        }
        if (request.getStatus() != null) {
            category.setStatus(request.getStatus());
        }
        return categoryMapper.toResponse(categoryRepository.save(category));
    }

    // Admin bật / tắt danh mục
    @Transactional
    @EvictPublicCaches
    public CategoryResponse updateStatus(Long id, CategoryStatus status) {
        if (status == null) {
            throw new IllegalArgumentException("Trạng thái danh mục không được để trống");
        }
        Category category = findOrThrow(id);
        category.setStatus(status);
        return categoryMapper.toResponse(categoryRepository.save(category));
    }

    @Transactional
    @EvictPublicCaches
    public void delete(Long id) {
        Category category = findOrThrow(id);
        if (productRepository.existsByCategoryIdAndDeletedFalse(id)) {
            throw new IllegalStateException("Không thể xóa danh mục đang có sản phẩm");
        }
        // Sản phẩm xóa mềm vẫn tham chiếu danh mục (khóa ngoại), xóa cứng sẽ vi phạm ràng buộc
        if (productRepository.existsByCategoryId(id)) {
            throw new IllegalStateException("Không thể xóa danh mục vì còn sản phẩm đã xóa tham chiếu tới nó (dữ liệu lịch sử đơn hàng)");
        }
        categoryRepository.delete(category);
    }

    // Số sản phẩm đang bán theo danh mục
    private java.util.Map<Long, Long> visibleCounts() {
        return toCountMap(productRepository.countVisibleByCategory());
    }

    private static java.util.Map<Long, Long> toCountMap(List<Object[]> rows) {
        java.util.Map<Long, Long> counts = new java.util.HashMap<>();
        for (Object[] row : rows) {
            counts.put((Long) row[0], (Long) row[1]);
        }
        return counts;
    }

    private Category findOrThrow(Long id) {
        return categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy danh mục với id: " + id));
    }

    private String uniqueSlug(String name) {
        String base = SlugUtils.toSlug(name);
        String slug = base;
        int i = 2;
        while (categoryRepository.existsBySlug(slug)) {
            slug = base + "-" + i++;
        }
        return slug;
    }
}
