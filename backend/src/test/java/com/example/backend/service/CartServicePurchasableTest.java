package com.example.backend.service;

import com.example.backend.dto.cart.CartDtos.AddItemRequest;
import com.example.backend.entity.Cart;
import com.example.backend.entity.Category;
import com.example.backend.entity.Product;
import com.example.backend.entity.Vendor;
import com.example.backend.enums.CategoryStatus;
import com.example.backend.enums.ProductStatus;
import com.example.backend.enums.ProductUnit;
import com.example.backend.enums.VendorStatus;
import com.example.backend.repository.CartRepository;
import com.example.backend.repository.CustomerRepository;
import com.example.backend.repository.ProductRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

// Sản phẩm của nhà vườn bị khóa / chưa duyệt, hoặc thuộc danh mục tạm ngưng thì không mua được
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class CartServicePurchasableTest {

    @Mock
    private CartRepository cartRepository;
    @Mock
    private CustomerRepository customerRepository;
    @Mock
    private ProductRepository productRepository;

    @InjectMocks
    private CartService service;

    private static Product product(Vendor vendor, CategoryStatus categoryStatus) {
        Category category = Category.builder().id(1L).name("Rau").status(categoryStatus).build();
        return Product.builder().id(4L).name("Cải ngọt").price(new BigDecimal("20000")).unit(ProductUnit.values()[0])
                .status(ProductStatus.AVAILABLE).category(category).vendor(vendor).build();
    }

    private static Vendor vendor(VendorStatus status) {
        return Vendor.builder().id(9L).name("Vườn A").status(status).build();
    }

    @Test
    void approvedVendorAndActiveCategoryIsPurchasable() {
        assertTrue(service.isPurchasable(product(vendor(VendorStatus.APPROVED), CategoryStatus.ACTIVE)));
    }

    @Test
    void platformProductWithoutVendorIsPurchasable() {
        assertTrue(service.isPurchasable(product(null, CategoryStatus.ACTIVE)));
    }

    @Test
    void lockedVendorIsNotPurchasable() {
        assertFalse(service.isPurchasable(product(vendor(VendorStatus.LOCKED), CategoryStatus.ACTIVE)));
    }

    @Test
    void pendingOrRejectedVendorIsNotPurchasable() {
        assertFalse(service.isPurchasable(product(vendor(VendorStatus.PENDING_APPROVAL), CategoryStatus.ACTIVE)));
        assertFalse(service.isPurchasable(product(vendor(VendorStatus.REJECTED), CategoryStatus.ACTIVE)));
    }

    @Test
    void inactiveCategoryIsNotPurchasable() {
        assertFalse(service.isPurchasable(product(vendor(VendorStatus.APPROVED), CategoryStatus.INACTIVE)));
        assertFalse(service.isPurchasable(product(null, CategoryStatus.INACTIVE)));
    }

    @Test
    void addItemFromLockedVendorIsRejected() {
        Cart cart = Cart.builder().id(1L).items(new ArrayList<>()).build();
        when(cartRepository.findByCustomerId(7L)).thenReturn(Optional.of(cart));
        when(productRepository.findByIdAndDeletedFalse(4L))
                .thenReturn(Optional.of(product(vendor(VendorStatus.LOCKED), CategoryStatus.ACTIVE)));
        AddItemRequest r = new AddItemRequest();
        r.setProductId(4L);
        r.setQuantity(BigDecimal.ONE);

        assertThrows(IllegalArgumentException.class, () -> service.addItem(7L, r));
        verify(cartRepository, never()).save(any());
    }
}
