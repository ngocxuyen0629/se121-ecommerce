package com.example.backend.service;

import com.example.backend.entity.CartItem;
import com.example.backend.entity.Vendor;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

/**
 * Tách giỏ hàng thành các nhóm theo nhà vườn, mỗi nhóm thành một đơn con.
 * - Phí vận chuyển tính riêng từng nhóm (mỗi nhà vườn giao một kiện riêng).
 * - Voucher của sàn áp trên tổng tiền hàng, được chia cho các nhóm theo tỉ lệ tiền hàng (làm tròn đến đồng);
 *   phần lẻ do làm tròn dồn vào nhóm có tiền hàng lớn nhất để tổng các phần đúng bằng số tiền giảm.
 */
final class OrderSplit {

    private OrderSplit() {
    }

    record Group(Vendor vendor, List<CartItem> items, BigDecimal subtotal, BigDecimal discount, BigDecimal shippingFee) {
        BigDecimal total() {
            return subtotal.subtract(discount).add(shippingFee);
        }

        Long vendorId() {
            return vendor != null ? vendor.getId() : null;
        }
    }

    static List<Group> split(List<CartItem> items, Function<CartItem, BigDecimal> lineTotal, BigDecimal discount,
            Function<BigDecimal, BigDecimal> shippingFee) {
        // Giữ thứ tự xuất hiện trong giỏ; null = sản phẩm của sàn (chưa gắn nhà vườn)
        Map<Long, List<CartItem>> byVendor = new LinkedHashMap<>();
        Map<Long, Vendor> vendors = new LinkedHashMap<>();
        for (CartItem i : items) {
            Vendor v = i.getProduct().getVendor();
            Long key = v != null ? v.getId() : null;
            byVendor.computeIfAbsent(key, k -> new ArrayList<>()).add(i);
            vendors.putIfAbsent(key, v);
        }

        List<BigDecimal> subtotals = new ArrayList<>();
        BigDecimal total = BigDecimal.ZERO;
        for (List<CartItem> groupItems : byVendor.values()) {
            BigDecimal s = groupItems.stream().map(lineTotal).reduce(BigDecimal.ZERO, BigDecimal::add);
            subtotals.add(s);
            total = total.add(s);
        }
        List<BigDecimal> discounts = allocate(discount == null ? BigDecimal.ZERO : discount, subtotals, total);

        List<Group> groups = new ArrayList<>();
        int idx = 0;
        for (Map.Entry<Long, List<CartItem>> e : byVendor.entrySet()) {
            BigDecimal s = subtotals.get(idx);
            groups.add(new Group(vendors.get(e.getKey()), e.getValue(), s, discounts.get(idx), shippingFee.apply(s)));
            idx++;
        }
        return groups;
    }

    // Chia số tiền giảm theo tỉ lệ; tổng các phần luôn bằng đúng discount
    static List<BigDecimal> allocate(BigDecimal discount, List<BigDecimal> subtotals, BigDecimal total) {
        List<BigDecimal> parts = new ArrayList<>();
        if (discount.signum() <= 0 || total.signum() <= 0) {
            subtotals.forEach(s -> parts.add(BigDecimal.ZERO));
            return parts;
        }
        int largest = subtotals.indexOf(subtotals.stream().max(Comparator.naturalOrder()).orElseThrow());
        BigDecimal allocated = BigDecimal.ZERO;
        for (int i = 0; i < subtotals.size(); i++) {
            BigDecimal part = i == largest ? BigDecimal.ZERO
                    : discount.multiply(subtotals.get(i)).divide(total, 0, RoundingMode.HALF_UP);
            parts.add(part);
            allocated = allocated.add(part);
        }
        parts.set(largest, discount.subtract(allocated));
        return parts;
    }
}
