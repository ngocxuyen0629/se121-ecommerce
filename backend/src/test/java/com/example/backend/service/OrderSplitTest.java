package com.example.backend.service;

import com.example.backend.entity.CartItem;
import com.example.backend.entity.Product;
import com.example.backend.entity.Vendor;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.function.Function;

import static org.junit.jupiter.api.Assertions.*;

class OrderSplitTest {

    private static final Vendor A = Vendor.builder().id(1L).name("Vườn A").build();
    private static final Vendor B = Vendor.builder().id(2L).name("Vườn B").build();

    private static CartItem line(Vendor v, long price, long qty) {
        Product p = Product.builder().id(price * 10 + qty).name("SP").vendor(v).price(BigDecimal.valueOf(price)).build();
        return CartItem.builder().product(p).quantity(BigDecimal.valueOf(qty)).build();
    }

    private static final Function<CartItem, BigDecimal> LINE_TOTAL = i -> i.getProduct().getPrice().multiply(i.getQuantity());

    private static List<OrderSplit.Group> split(List<CartItem> items, long discount) {
        return OrderSplit.split(items, LINE_TOTAL, BigDecimal.valueOf(discount), OrderService::shippingFee);
    }

    @Test
    void groupsByVendorKeepingCartOrderAndPlatformItemsTogether() {
        List<OrderSplit.Group> groups = split(List.of(line(B, 50_000, 1), line(A, 20_000, 2), line(null, 10_000, 1),
                line(B, 30_000, 1)), 0);

        assertEquals(3, groups.size());
        assertEquals(2L, groups.get(0).vendorId());
        assertEquals(2, groups.get(0).items().size());
        assertEquals(0, groups.get(0).subtotal().compareTo(BigDecimal.valueOf(80_000)));
        assertEquals(1L, groups.get(1).vendorId());
        assertNull(groups.get(2).vendorId());
    }

    @Test
    void shippingIsChargedPerVendorWithFreeThresholdPerVendor() {
        List<OrderSplit.Group> groups = split(List.of(line(A, 300_000, 1), line(B, 100_000, 1)), 0);

        assertEquals(0, groups.get(0).shippingFee().signum());
        assertEquals(0, groups.get(1).shippingFee().compareTo(OrderService.SHIPPING_FEE));
    }

    @Test
    void discountIsSplitProportionallyAndAddsUpExactly() {
        // 100k + 200k + 33.333k, giảm 10.000đ: các phần làm tròn đến đồng, tổng phải đúng 10.000
        List<OrderSplit.Group> groups = split(List.of(line(A, 100_000, 1), line(B, 200_000, 1), line(null, 33_333, 1)),
                10_000);

        BigDecimal sum = groups.stream().map(OrderSplit.Group::discount).reduce(BigDecimal.ZERO, BigDecimal::add);
        assertEquals(0, sum.compareTo(BigDecimal.valueOf(10_000)));
        assertEquals(0, groups.get(0).discount().compareTo(BigDecimal.valueOf(3_000)));
        assertEquals(0, groups.get(2).discount().compareTo(BigDecimal.valueOf(1_000)));
        // phần lẻ dồn vào nhóm tiền hàng lớn nhất
        assertEquals(0, groups.get(1).discount().compareTo(BigDecimal.valueOf(6_000)));
        groups.forEach(g -> assertEquals(0, g.total().compareTo(g.subtotal().subtract(g.discount()).add(g.shippingFee()))));
    }

    @Test
    void singleVendorGetsWholeDiscountAndMatchesOldSingleOrderTotals() {
        List<OrderSplit.Group> groups = split(List.of(line(A, 120_000, 2)), 15_000);

        assertEquals(1, groups.size());
        assertEquals(0, groups.get(0).discount().compareTo(BigDecimal.valueOf(15_000)));
        // 240k >= 300k? không: vẫn tính phí ship như đơn cũ
        assertEquals(0, groups.get(0).total().compareTo(BigDecimal.valueOf(240_000 - 15_000 + 30_000)));
    }
}
