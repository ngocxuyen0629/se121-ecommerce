package com.example.backend.service;

import com.example.backend.dto.product.ProductRequest;
import com.example.backend.entity.Category;
import com.example.backend.entity.Product;
import com.example.backend.enums.CategoryStatus;
import com.example.backend.enums.ProductUnit;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.mapper.ProductMapper;
import com.example.backend.repository.CategoryRepository;
import com.example.backend.repository.ProductRepository;
import com.example.backend.repository.VendorRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

// Danh mục tạm ngưng: không nhận sản phẩm mới, sản phẩm của nó bị ẩn khỏi cửa hàng
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ProductServiceCategoryStatusTest {

    @Mock
    private ProductRepository productRepository;
    @Mock
    private CategoryRepository categoryRepository;
    @Mock
    private VendorRepository vendorRepository;
    @Mock
    private ProductMapper productMapper;

    @InjectMocks
    private ProductService service;

    private Category active;
    private Category inactive;

    @BeforeEach
    void setUp() {
        active = Category.builder().id(1L).name("Rau").build();
        inactive = Category.builder().id(2L).name("Trái cây").status(CategoryStatus.INACTIVE).build();
        when(categoryRepository.findById(1L)).thenReturn(Optional.of(active));
        when(categoryRepository.findById(2L)).thenReturn(Optional.of(inactive));
        when(productRepository.save(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    private ProductRequest request(Long categoryId) {
        return ProductRequest.builder().name("Xoài cát").categoryId(categoryId)
                .price(new BigDecimal("50000")).unit(ProductUnit.values()[0]).build();
    }

    @Test
    void createInActiveCategorySucceeds() {
        Product p = service.createEntity(request(1L));
        assertSame(active, p.getCategory());
    }

    @Test
    void createInInactiveCategoryIsRejected() {
        assertThrows(IllegalArgumentException.class, () -> service.createEntity(request(2L)));
        verify(productRepository, never()).save(any());
    }

    @Test
    void moveProductIntoInactiveCategoryIsRejected() {
        Product existing = Product.builder().id(5L).name("Xoài cát").category(active).build();
        assertThrows(IllegalArgumentException.class, () -> service.updateEntity(existing, request(2L)));
    }

    @Test
    void editProductAlreadyInInactiveCategoryIsAllowed() {
        Product existing = Product.builder().id(5L).name("Xoài cát").category(inactive).build();
        Product saved = service.updateEntity(existing, request(2L));
        assertSame(inactive, saved.getCategory());
    }

    @Test
    void publicDetailHidesProductOfInactiveCategory() {
        Product p = Product.builder().id(7L).name("Xoài").category(inactive).build();
        when(productRepository.findByIdAndDeletedFalse(7L)).thenReturn(Optional.of(p));
        assertThrows(ResourceNotFoundException.class, () -> service.getPublicById(7L));
    }
}
