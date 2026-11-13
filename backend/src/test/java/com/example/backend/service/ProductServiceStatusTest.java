package com.example.backend.service;

import com.example.backend.entity.Category;
import com.example.backend.entity.Product;
import com.example.backend.entity.Vendor;
import com.example.backend.enums.ProductStatus;
import com.example.backend.enums.ProductUnit;
import com.example.backend.enums.Season;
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

import java.math.BigDecimal;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProductServiceStatusTest {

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

    private Vendor vendor;
    private Category category;
    private Product product;

    @BeforeEach
    void setUp() {
        vendor = Vendor.builder().id(3L).name("HTX Rau sạch").build();
        category = Category.builder().id(2L).name("Rau củ").build();
        product = Product.builder().id(4L).name("Cà chua bi").slug("ca-chua-bi")
                .description("Cà chua bi Đà Lạt").category(category).vendor(vendor)
                .price(new BigDecimal("45000")).unit(ProductUnit.BOX).region("Lâm Đồng")
                .season(Season.SUMMER).cultivationProcess("VietGAP").freshnessNote("Hái trong ngày")
                .status(ProductStatus.AVAILABLE).build();
    }

    @Test
    void updateStatus_onlyChangesStatus() {
        when(productRepository.findByIdAndDeletedFalse(4L)).thenReturn(Optional.of(product));
        when(productRepository.save(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));

        service.updateStatus(4L, ProductStatus.HIDDEN);

        assertEquals(ProductStatus.HIDDEN, product.getStatus());
        // Các trường khác giữ nguyên
        assertSame(vendor, product.getVendor());
        assertSame(category, product.getCategory());
        assertEquals("Cà chua bi", product.getName());
        assertEquals("ca-chua-bi", product.getSlug());
        assertEquals("Cà chua bi Đà Lạt", product.getDescription());
        assertEquals(new BigDecimal("45000"), product.getPrice());
        assertEquals(ProductUnit.BOX, product.getUnit());
        assertEquals("Lâm Đồng", product.getRegion());
        assertEquals(Season.SUMMER, product.getSeason());
        assertEquals("VietGAP", product.getCultivationProcess());
        assertEquals("Hái trong ngày", product.getFreshnessNote());
        verify(productRepository).save(product);
        verify(productMapper).toResponse(product);
        verifyNoInteractions(categoryRepository, vendorRepository);
    }

    @Test
    void updateStatus_deletedProduct_throwsNotFound() {
        when(productRepository.findByIdAndDeletedFalse(9L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.updateStatus(9L, ProductStatus.HIDDEN));
        verify(productRepository, never()).save(any());
    }
}
