package com.example.backend.service;

import com.example.backend.dto.category.CategoryRequest;
import com.example.backend.dto.category.CategoryResponse;
import com.example.backend.entity.Category;
import com.example.backend.enums.CategoryStatus;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.mapper.CategoryMapper;
import com.example.backend.repository.CategoryRepository;
import com.example.backend.repository.ProductRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.data.domain.Sort;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class CategoryServiceTest {

    @Mock
    private CategoryRepository categoryRepository;
    @Mock
    private ProductRepository productRepository;
    @Spy
    private CategoryMapper categoryMapper = new CategoryMapper();

    @InjectMocks
    private CategoryService service;

    private Category rau;
    private Category traiCay;

    @BeforeEach
    void setUp() {
        rau = Category.builder().id(1L).name("Rau").slug("rau").build();
        traiCay = Category.builder().id(2L).name("Trái cây").slug("trai-cay").status(CategoryStatus.INACTIVE).build();
        when(categoryRepository.findAll(any(Sort.class))).thenReturn(List.of(rau, traiCay));
        when(categoryRepository.findById(1L)).thenReturn(Optional.of(rau));
        when(categoryRepository.findById(2L)).thenReturn(Optional.of(traiCay));
        when(categoryRepository.save(any(Category.class))).thenAnswer(inv -> inv.getArgument(0));
        when(productRepository.countVisibleByCategory()).thenReturn(List.<Object[]>of(new Object[] { 1L, 5L }));
        when(productRepository.countPublicByCategory()).thenReturn(List.<Object[]>of(new Object[] { 1L, 5L }));
    }

    @Test
    void defaultStatusIsActive() {
        assertEquals(CategoryStatus.ACTIVE, rau.getStatus());
    }

    @Test
    void publicListHidesInactiveCategories() {
        List<CategoryResponse> list = service.getAll();
        assertEquals(1, list.size());
        assertEquals(1L, list.get(0).getId());
        assertEquals(5L, list.get(0).getProductCount());
        assertEquals(CategoryStatus.ACTIVE, list.get(0).getStatus());
    }

    @Test
    void adminListIncludesInactiveCategories() {
        List<CategoryResponse> list = service.getAllForAdmin();
        assertEquals(2, list.size());
        assertEquals(CategoryStatus.INACTIVE, list.get(1).getStatus());
        assertEquals(0L, list.get(1).getProductCount());
    }

    @Test
    void publicGetByIdHidesInactiveCategory() {
        assertThrows(ResourceNotFoundException.class, () -> service.getById(2L));
        assertEquals("Rau", service.getById(1L).getName());
    }

    @Test
    void createDefaultsToActive() {
        CategoryResponse res = service.create(CategoryRequest.builder().name("Nấm").build());
        assertEquals(CategoryStatus.ACTIVE, res.getStatus());
    }

    @Test
    void createRespectsRequestedStatus() {
        CategoryResponse res = service.create(
                CategoryRequest.builder().name("Nấm").status(CategoryStatus.INACTIVE).build());
        assertEquals(CategoryStatus.INACTIVE, res.getStatus());
    }

    @Test
    void updateKeepsStatusWhenNotProvided() {
        service.update(2L, CategoryRequest.builder().name("Trái cây").build());
        assertEquals(CategoryStatus.INACTIVE, traiCay.getStatus());

        service.update(2L, CategoryRequest.builder().name("Trái cây").status(CategoryStatus.ACTIVE).build());
        assertEquals(CategoryStatus.ACTIVE, traiCay.getStatus());
    }

    @Test
    void updateKeepsImageWhenNotProvided() {
        rau.setImageUrl("https://cdn/rau.jpg");

        CategoryResponse res = service.update(1L, CategoryRequest.builder().name("Rau").build());
        assertEquals("https://cdn/rau.jpg", rau.getImageUrl());
        assertEquals("https://cdn/rau.jpg", res.getImageUrl());

        service.update(1L, CategoryRequest.builder().name("Rau").imageUrl("https://cdn/moi.jpg").build());
        assertEquals("https://cdn/moi.jpg", rau.getImageUrl());
    }

    @Test
    void updateStatusPersistsNewStatus() {
        CategoryResponse res = service.updateStatus(1L, CategoryStatus.INACTIVE);
        assertEquals(CategoryStatus.INACTIVE, res.getStatus());
        assertEquals(CategoryStatus.INACTIVE, rau.getStatus());
    }

    @Test
    void updateStatusRejectsNullAndMissingCategory() {
        assertThrows(IllegalArgumentException.class, () -> service.updateStatus(1L, null));
        assertThrows(ResourceNotFoundException.class, () -> service.updateStatus(99L, CategoryStatus.ACTIVE));
    }
}
