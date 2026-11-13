package com.example.backend.service;

import com.example.backend.entity.Product;
import com.example.backend.entity.Vendor;
import com.example.backend.enums.CategoryStatus;
import com.example.backend.enums.ProductStatus;
import com.example.backend.enums.VendorStatus;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import org.springframework.data.jpa.domain.Specification;

/**
 * Quy tắc hiển thị / mua được của sản phẩm phía khách hàng (dùng chung cho tìm kiếm, chi tiết, giỏ hàng, đặt hàng).
 * Sản phẩm bị ẩn khỏi cửa hàng nếu: đã ẩn, thuộc danh mục tạm ngưng, hoặc nhà vườn chưa được duyệt / đã bị khóa.
 * Sản phẩm không có nhà vườn (của sàn) vẫn hiển thị bình thường. Admin không áp dụng các quy tắc này.
 */
public final class ProductVisibility {

    private ProductVisibility() {
    }

    /** Danh mục còn hoạt động (null-safe) */
    public static boolean categoryActive(Product p) {
        return p.getCategory() == null || p.getCategory().getStatus() != CategoryStatus.INACTIVE;
    }

    /** Nhà vườn đang được mở bán, hoặc sản phẩm của sàn (không có nhà vườn) */
    public static boolean vendorActive(Product p) {
        Vendor v = p.getVendor();
        return v == null || v.getStatus() == VendorStatus.APPROVED;
    }

    /** Khách hàng được xem sản phẩm (trang chi tiết / danh sách) */
    public static boolean isPubliclyVisible(Product p) {
        return !p.isDeleted() && p.getStatus() != ProductStatus.HIDDEN && categoryActive(p) && vendorActive(p);
    }

    /** Điều kiện tương ứng cho truy vấn danh sách công khai (left join nhà vườn để giữ sản phẩm của sàn) */
    public static Specification<Product> publicSpec() {
        return (root, query, cb) -> {
            Join<Product, Vendor> vendor = root.join("vendor", JoinType.LEFT);
            return cb.and(
                    cb.isFalse(root.get("deleted")),
                    cb.notEqual(root.get("status"), ProductStatus.HIDDEN),
                    cb.notEqual(root.get("category").get("status"), CategoryStatus.INACTIVE),
                    cb.or(cb.isNull(vendor.get("id")), cb.equal(vendor.get("status"), VendorStatus.APPROVED)));
        };
    }
}
