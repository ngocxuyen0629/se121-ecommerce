package com.example.backend.service;

import com.example.backend.entity.Category;
import com.example.backend.entity.Product;
import com.example.backend.entity.Vendor;
import com.example.backend.enums.VendorStatus;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.mapper.ProductMapper;
import com.example.backend.repository.CategoryRepository;
import com.example.backend.repository.ProductRepository;
import com.example.backend.repository.VendorRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

// Sản phẩm của nhà vườn chưa duyệt / bị khóa bị ẩn khỏi trang chi tiết công khai; admin vẫn xem được
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ProductServiceVendorStatusTest {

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

    private Product stub(Vendor vendor) {
        Product p = Product.builder().id(7L).name("Xoài").category(Category.builder().id(1L).name("Trái cây").build())
                .vendor(vendor).build();
        when(productRepository.findByIdAndDeletedFalse(7L)).thenReturn(Optional.of(p));
        return p;
    }

    private static Vendor vendor(VendorStatus status) {
        return Vendor.builder().id(9L).name("Vườn A").status(status).build();
    }

    @Test
    void publicDetailHidesProductOfLockedVendor() {
        stub(vendor(VendorStatus.LOCKED));
        assertThrows(ResourceNotFoundException.class, () -> service.getPublicById(7L));
    }

    @Test
    void publicDetailHidesProductOfUnapprovedVendor() {
        stub(vendor(VendorStatus.PENDING_APPROVAL));
        assertThrows(ResourceNotFoundException.class, () -> service.getPublicById(7L));
    }

    @Test
    void publicDetailShowsProductOfApprovedVendor() {
        Product p = stub(vendor(VendorStatus.APPROVED));
        service.getPublicById(7L);
        verify(productMapper).toResponse(p);
    }

    @Test
    void publicDetailShowsPlatformProductWithoutVendor() {
        Product p = stub(null);
        service.getPublicById(7L);
        verify(productMapper).toResponse(p);
    }

    @Test
    void adminDetailStillSeesProductOfLockedVendor() {
        Product p = stub(vendor(VendorStatus.LOCKED));
        service.getById(7L);
        verify(productMapper).toResponse(p);
    }
}
