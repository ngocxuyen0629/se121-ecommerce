package com.example.backend.service;

import com.example.backend.dto.cart.CartDtos.AddItemRequest;
import com.example.backend.dto.cart.CartDtos.CartResponse;
import com.example.backend.entity.*;
import com.example.backend.enums.ProductStatus;
import com.example.backend.enums.ProductUnit;
import com.example.backend.repository.CartRepository;
import com.example.backend.repository.CustomerRepository;
import com.example.backend.repository.ProductRepository;
import org.junit.jupiter.api.BeforeEach;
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
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class CartServiceVariantTest {

    @Mock
    private CartRepository cartRepository;
    @Mock
    private CustomerRepository customerRepository;
    @Mock
    private ProductRepository productRepository;

    @InjectMocks
    private CartService service;

    private Cart cart;
    private Product product;
    private ProductVariant small;
    private ProductVariant large;

    @BeforeEach
    void setUp() {
        cart = Cart.builder().id(1L).items(new ArrayList<>()).build();
        product = Product.builder().id(4L).name("Dâu tây").price(new BigDecimal("38000"))
                .unit(ProductUnit.BOX).status(ProductStatus.AVAILABLE).build();
        small = ProductVariant.builder().id(11L).product(product).name("Hộp 500g").price(new BigDecimal("38000")).build();
        large = ProductVariant.builder().id(12L).product(product).name("Hộp 1kg").price(new BigDecimal("72000")).build();
        product.getVariants().add(small);
        product.getVariants().add(large);

        when(cartRepository.findByCustomerId(7L)).thenReturn(Optional.of(cart));
        when(cartRepository.save(any(Cart.class))).thenAnswer(inv -> inv.getArgument(0));
        when(productRepository.findByIdAndDeletedFalse(4L)).thenReturn(Optional.of(product));
    }

    private AddItemRequest add(Long variantId, String qty) {
        AddItemRequest r = new AddItemRequest();
        r.setProductId(4L);
        r.setVariantId(variantId);
        r.setQuantity(new BigDecimal(qty));
        return r;
    }

    @Test
    void addItem_usesVariantPrice_andKeepsVariantsOnSeparateLines() {
        service.addItem(7L, add(12L, "2"));
        service.addItem(7L, add(11L, "1"));
        CartResponse res = service.addItem(7L, add(12L, "1"));

        assertEquals(2, res.getItems().size());
        var largeLine = res.getItems().stream().filter(i -> i.getVariantId() == 12L).findFirst().orElseThrow();
        assertEquals("Hộp 1kg", largeLine.getVariantName());
        assertEquals(new BigDecimal("72000"), largeLine.getUnitPrice());
        assertEquals(0, new BigDecimal("216000").compareTo(largeLine.getLineTotal()));
        assertEquals(0, new BigDecimal("254000").compareTo(res.getSubtotal()));
    }

    @Test
    void addItem_productWithVariants_requiresVariant() {
        assertThrows(IllegalArgumentException.class, () -> service.addItem(7L, add(null, "1")));
    }

    @Test
    void addItem_deletedVariant_isRejected() {
        large.setDeleted(true);
        assertThrows(IllegalArgumentException.class, () -> service.addItem(7L, add(12L, "1")));
    }

    @Test
    void cartLine_becomesUnavailable_whenVendorRemovesVariant() {
        service.addItem(7L, add(12L, "1"));
        large.setDeleted(true);

        CartResponse res = service.getCart(7L);

        assertFalse(res.getItems().get(0).isAvailable());
        assertEquals(0, BigDecimal.ZERO.compareTo(res.getSubtotal()));
    }
}
