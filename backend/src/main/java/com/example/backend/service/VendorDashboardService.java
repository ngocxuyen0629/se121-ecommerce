package com.example.backend.service;

import com.example.backend.dto.vendor.VendorDashboardDtos.BatchSummary;
import com.example.backend.dto.vendor.VendorDashboardDtos.CertificationSummary;
import com.example.backend.dto.vendor.VendorDashboardDtos.OrderSummary;
import com.example.backend.dto.vendor.VendorDashboardDtos.ProductSummary;
import com.example.backend.dto.vendor.VendorDashboardDtos.VendorDashboardResponse;
import com.example.backend.entity.Vendor;
import com.example.backend.enums.BatchStatus;
import com.example.backend.enums.CertificationStatus;
import com.example.backend.enums.OrderStatus;
import com.example.backend.enums.ProductCertificationStatus;
import com.example.backend.enums.ProductStatus;
import com.example.backend.repository.ProductBatchRepository;
import com.example.backend.repository.ProductCertificationRepository;
import com.example.backend.repository.ProductRepository;
import com.example.backend.repository.VendorCertificationRepository;
import com.example.backend.repository.VendorOrderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;

/**
 * Trang "Tổng quan" của kênh người bán: gom số liệu đơn hàng, sản phẩm, chứng nhận, lô hàng.
 * Mỗi nhóm 1 truy vấn group-by theo trạng thái (cộng vài truy vấn count), không nạp entity nào.
 */
@Service
@RequiredArgsConstructor
public class VendorDashboardService {

    static final int CERT_EXPIRY_WARNING_DAYS = 30;
    static final int BATCH_EXPIRY_WARNING_DAYS = 7;

    private final VendorService vendorService;
    private final VendorOrderRepository vendorOrderRepository;
    private final ProductRepository productRepository;
    private final VendorCertificationRepository certificationRepository;
    private final ProductCertificationRepository productCertificationRepository;
    private final ProductBatchRepository batchRepository;

    @Transactional(readOnly = true)
    public VendorDashboardResponse getDashboard(Long userId) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        Long vendorId = vendor.getId();
        LocalDate today = LocalDate.now();

        Map<OrderStatus, Long> orders = toEnumMap(OrderStatus.class, vendorOrderRepository.countByStatus(vendorId));
        Map<ProductStatus, Long> products = toEnumMap(ProductStatus.class,
                productRepository.countByVendorGroupByStatus(vendorId));
        Map<CertificationStatus, Long> certs = toEnumMap(CertificationStatus.class,
                certificationRepository.countByVendorGroupByStatus(vendorId));
        Map<BatchStatus, Long> batches = toEnumMap(BatchStatus.class,
                batchRepository.countByVendorGroupByStatus(vendorId));

        return VendorDashboardResponse.builder()
                .orders(OrderSummary.builder()
                        .total(sum(orders))
                        .byStatus(orders)
                        .needsAction(orders.get(OrderStatus.PENDING) + orders.get(OrderStatus.CONFIRMED))
                        .build())
                .products(ProductSummary.builder()
                        .total(sum(products))
                        .byStatus(products)
                        .build())
                .certifications(CertificationSummary.builder()
                        .total(sum(certs))
                        .byStatus(certs)
                        .expiringSoon(certificationRepository.countByVendorIdAndStatusAndExpiryDateBetween(
                                vendorId, CertificationStatus.APPROVED, today,
                                today.plusDays(CERT_EXPIRY_WARNING_DAYS)))
                        .pendingProductLinks(productCertificationRepository
                                .countByProductVendorIdAndProductDeletedFalseAndStatus(
                                        vendorId, ProductCertificationStatus.PENDING))
                        .build())
                .batches(BatchSummary.builder()
                        .total(sum(batches))
                        .byStatus(batches)
                        .growing(batches.get(BatchStatus.PLANTED) + batches.get(BatchStatus.GROWING))
                        .expiringSoon(batchRepository
                                .countByProductVendorIdAndProductDeletedFalseAndStatusInAndExpiryDateBetween(
                                        vendorId, EnumSet.of(BatchStatus.IN_STOCK, BatchStatus.HARVESTED),
                                        today, today.plusDays(BATCH_EXPIRY_WARNING_DAYS)))
                        .build())
                .build();
    }

    // Kết quả group-by [enum, count] -> map đủ mọi giá trị enum (trạng thái không có dòng nào = 0)
    private static <E extends Enum<E>> Map<E, Long> toEnumMap(Class<E> type, List<Object[]> rows) {
        Map<E, Long> map = new EnumMap<>(type);
        for (E e : type.getEnumConstants()) {
            map.put(e, 0L);
        }
        for (Object[] row : rows) {
            if (row[0] != null) {
                map.put(type.cast(row[0]), ((Number) row[1]).longValue());
            }
        }
        return map;
    }

    private static long sum(Map<?, Long> map) {
        return map.values().stream().mapToLong(Long::longValue).sum();
    }
}
