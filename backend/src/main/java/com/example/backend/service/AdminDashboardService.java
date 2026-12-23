package com.example.backend.service;

import com.example.backend.dto.admin.AdminDashboardDtos.AdminDashboardResponse;
import com.example.backend.dto.admin.AdminDashboardDtos.CategoryShare;
import com.example.backend.dto.admin.AdminDashboardDtos.Kpis;
import com.example.backend.dto.admin.AdminDashboardDtos.SeriesPoint;
import com.example.backend.dto.admin.AdminDashboardDtos.Snapshot;
import com.example.backend.dto.admin.AdminDashboardDtos.TopProduct;
import com.example.backend.dto.admin.AdminDashboardDtos.TopVendor;
import com.example.backend.dto.vendor.VendorRevenueDtos.GroupBy;
import com.example.backend.enums.CertificationStatus;
import com.example.backend.enums.OrderStatus;
import com.example.backend.enums.ProductCertificationStatus;
import com.example.backend.enums.ProductStatus;
import com.example.backend.enums.Role;
import com.example.backend.enums.VendorStatus;
import com.example.backend.repository.OrderItemRepository;
import com.example.backend.repository.OrderRepository;
import com.example.backend.repository.ProductCertificationRepository;
import com.example.backend.repository.ProductRepository;
import com.example.backend.repository.UserRepository;
import com.example.backend.repository.VendorCertificationRepository;
import com.example.backend.repository.VendorOrderRepository;
import com.example.backend.repository.VendorRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Trang "Tổng quan hệ thống" của admin: chỉ số toàn sàn trong một khoảng ngày + số liệu tức thời cần xử lý.
 *
 * Định nghĩa (giống báo cáo doanh thu của nhà vườn để số liệu khớp nhau):
 * - Doanh thu = subtotal − discountAmount của các đơn con DELIVERED, xếp theo deliveredAt; không gồm phí vận chuyển.
 *   Đơn cũ chưa tách theo nhà vườn (không có đơn con, không có ngày giao) không được tính.
 * - Đơn mới / tỉ lệ hủy tính trên đơn của khách (đơn cha) theo createdAt.
 * - Khách hàng mới = tài khoản có role CUSTOMER tạo trong khoảng.
 * - Khoảng [from, to] tính trọn ngày theo giờ Việt Nam; mặc định 7 ngày gần nhất.
 */
@Service
@RequiredArgsConstructor
public class AdminDashboardService {

    static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    static final int DEFAULT_DAYS = 7;
    // Khoảng dài hơn thì biểu đồ gom theo tháng
    static final int MAX_DAYS_BY_DAY = 62;
    static final int MAX_YEARS = 5;
    static final int TOP_LIMIT = 5;

    private final VendorOrderRepository vendorOrderRepository;
    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final UserRepository userRepository;
    private final VendorRepository vendorRepository;
    private final VendorCertificationRepository certificationRepository;
    private final ProductCertificationRepository productCertificationRepository;
    private final ProductRepository productRepository;

    // Đồng hồ để tính "hôm nay" khi không truyền khoảng ngày; test thay bằng đồng hồ cố định
    private Clock clock = Clock.system(ZONE);

    void setClock(Clock clock) {
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public AdminDashboardResponse getDashboard(LocalDate from, LocalDate to) {
        Range range = resolve(from, to);
        Range previous = new Range(range.from().minusDays(range.days()), range.from().minusDays(1));
        GroupBy groupBy = range.days() <= MAX_DAYS_BY_DAY ? GroupBy.DAY : GroupBy.MONTH;

        return AdminDashboardResponse.builder()
                .from(range.from()).to(range.to())
                .previousFrom(previous.from()).previousTo(previous.to())
                .groupBy(groupBy)
                .kpis(kpis(range, previous))
                .snapshot(snapshot())
                .series(series(range, groupBy))
                .categories(categories(range))
                .topProducts(topProducts(range))
                .topVendors(topVendors(range))
                .build();
    }

    // ===== Các phần của trang =====

    private Kpis kpis(Range cur, Range prev) {
        Object[] d = firstRow(vendorOrderRepository.sumDeliveredAll(cur.start(), cur.end()), 3);
        Object[] pd = firstRow(vendorOrderRepository.sumDeliveredAll(prev.start(), prev.end()), 3);
        long delivered = toLong(d[0]);
        BigDecimal gross = toDecimal(d[1]);
        BigDecimal discount = toDecimal(d[2]);
        BigDecimal revenue = gross.subtract(discount);
        BigDecimal prevRevenue = toDecimal(pd[1]).subtract(toDecimal(pd[2]));
        BigDecimal aov = average(revenue, delivered);
        BigDecimal prevAov = average(prevRevenue, toLong(pd[0]));

        Object[] o = firstRow(orderRepository.countCreatedAndCancelled(cur.start(), cur.end()), 2);
        Object[] po = firstRow(orderRepository.countCreatedAndCancelled(prev.start(), prev.end()), 2);
        long newOrders = toLong(o[0]);
        long cancelled = toLong(o[1]);

        long newCustomers = userRepository.countByRoleCreatedBetween(Role.CUSTOMER, cur.start(), cur.end());
        long prevCustomers = userRepository.countByRoleCreatedBetween(Role.CUSTOMER, prev.start(), prev.end());

        return Kpis.builder()
                .revenue(revenue)
                .revenueChange(VendorRevenueService.percentChange(revenue, prevRevenue))
                .grossSales(gross)
                .discount(discount)
                .deliveredOrders(delivered)
                .averageOrderValue(aov)
                .averageOrderValueChange(VendorRevenueService.percentChange(aov, prevAov))
                .newOrders(newOrders)
                .newOrdersChange(VendorRevenueService.percentChange(BigDecimal.valueOf(newOrders),
                        BigDecimal.valueOf(toLong(po[0]))))
                .cancelledOrders(cancelled)
                .cancellationRate(newOrders == 0 ? null : round1(cancelled * 100.0 / newOrders))
                .newCustomers(newCustomers)
                .newCustomersChange(VendorRevenueService.percentChange(BigDecimal.valueOf(newCustomers),
                        BigDecimal.valueOf(prevCustomers)))
                .build();
    }

    private Snapshot snapshot() {
        Map<OrderStatus, Long> orders = toEnumMap(OrderStatus.class, orderRepository.countGroupByStatus());
        Map<ProductStatus, Long> products = toEnumMap(ProductStatus.class, productRepository.countGroupByStatus());
        return Snapshot.builder()
                .totalCustomers(userRepository.countByRole(Role.CUSTOMER))
                .approvedVendors(vendorRepository.countByStatus(VendorStatus.APPROVED))
                .pendingVendors(vendorRepository.countByStatus(VendorStatus.PENDING_APPROVAL))
                .lockedVendors(vendorRepository.countByStatus(VendorStatus.LOCKED))
                .pendingCertifications(certificationRepository.countByStatus(CertificationStatus.PENDING))
                .pendingProductCertifications(productCertificationRepository
                        .countByProductDeletedFalseAndStatus(ProductCertificationStatus.PENDING))
                .activeProducts(products.get(ProductStatus.AVAILABLE))
                .totalProducts(products.values().stream().mapToLong(Long::longValue).sum())
                .ordersByStatus(orders)
                .ordersNeedingAction(orders.get(OrderStatus.PENDING) + orders.get(OrderStatus.CONFIRMED)
                        + orders.get(OrderStatus.PROCESSING))
                .build();
    }

    private List<SeriesPoint> series(Range range, GroupBy groupBy) {
        // Tạo sẵn mọi kỳ với giá trị 0 để biểu đồ không bị hụt cột
        Map<String, Bucket> buckets = new LinkedHashMap<>();
        if (groupBy == GroupBy.DAY) {
            for (LocalDate d = range.from(); !d.isAfter(range.to()); d = d.plusDays(1)) {
                buckets.put(d.toString(), new Bucket());
            }
        } else {
            YearMonth end = YearMonth.from(range.to());
            for (YearMonth m = YearMonth.from(range.from()); !m.isAfter(end); m = m.plusMonths(1)) {
                buckets.put(m.toString(), new Bucket());
            }
        }

        // Gom nhóm ở Java để không phụ thuộc hàm xử lý ngày riêng của từng DB
        for (Object[] row : vendorOrderRepository.findDeliveredRevenueRowsAll(range.start(), range.end())) {
            Bucket b = row[0] == null ? null : buckets.get(key((LocalDateTime) row[0], groupBy));
            if (b != null) {
                b.revenue = b.revenue.add(toDecimal(row[1]));
                b.delivered++;
            }
        }
        for (LocalDateTime createdAt : orderRepository.findCreatedAtBetween(range.start(), range.end())) {
            Bucket b = createdAt == null ? null : buckets.get(key(createdAt, groupBy));
            if (b != null) {
                b.newOrders++;
            }
        }

        List<SeriesPoint> points = new ArrayList<>(buckets.size());
        buckets.forEach((period, b) -> points.add(SeriesPoint.builder()
                .period(period).revenue(b.revenue).deliveredOrders(b.delivered).newOrders(b.newOrders).build()));
        return points;
    }

    private List<CategoryShare> categories(Range range) {
        List<Object[]> rows = orderItemRepository.sumRevenueByCategory(range.start(), range.end());
        BigDecimal total = rows.stream().map(r -> toDecimal(r[2])).reduce(BigDecimal.ZERO, BigDecimal::add);
        List<CategoryShare> result = new ArrayList<>(rows.size());
        for (Object[] row : rows) {
            BigDecimal revenue = toDecimal(row[2]);
            double percent = total.signum() == 0 ? 0
                    : revenue.multiply(BigDecimal.valueOf(100)).divide(total, 1, RoundingMode.HALF_UP).doubleValue();
            result.add(CategoryShare.builder()
                    .categoryId(row[0] == null ? null : ((Number) row[0]).longValue())
                    .categoryName((String) row[1])
                    .revenue(revenue)
                    .percent(percent)
                    .build());
        }
        return result;
    }

    private List<TopProduct> topProducts(Range range) {
        List<TopProduct> result = new ArrayList<>();
        for (Object[] row : orderItemRepository.findTopProductsAll(range.start(), range.end(),
                PageRequest.of(0, TOP_LIMIT))) {
            result.add(TopProduct.builder()
                    .productId(((Number) row[0]).longValue())
                    .productName((String) row[1])
                    .imageUrl((String) row[2])
                    .vendorName((String) row[3])
                    .quantitySold(toDecimal(row[4]))
                    .revenue(toDecimal(row[5]))
                    .build());
        }
        return result;
    }

    private List<TopVendor> topVendors(Range range) {
        List<TopVendor> result = new ArrayList<>();
        for (Object[] row : vendorOrderRepository.findTopVendors(range.start(), range.end(),
                PageRequest.of(0, TOP_LIMIT))) {
            Long vendorId = row[0] == null ? null : ((Number) row[0]).longValue();
            String name = (String) row[1];
            result.add(TopVendor.builder()
                    .vendorId(vendorId)
                    .vendorName(vendorId == null ? "Sàn tự bán" : (name == null ? "Nhà vườn #" + vendorId : name))
                    .deliveredOrders(toLong(row[2]))
                    .revenue(toDecimal(row[3]))
                    .build());
        }
        return result;
    }

    // ===== Nội bộ =====

    /**
     * Chuẩn hóa khoảng ngày: thiếu to → hôm nay; thiếu from → 7 ngày tính đến to.
     * Kiểm tra from ≤ to và tối đa 5 năm.
     */
    Range resolve(LocalDate from, LocalDate to) {
        LocalDate t = to != null ? to : LocalDate.now(clock);
        LocalDate f = from != null ? from : t.minusDays(DEFAULT_DAYS - 1);
        if (f.isAfter(t)) {
            throw new IllegalArgumentException("Ngày bắt đầu phải trước hoặc bằng ngày kết thúc");
        }
        if (!f.plusYears(MAX_YEARS).isAfter(t)) {
            throw new IllegalArgumentException("Khoảng thời gian tối đa " + MAX_YEARS + " năm");
        }
        return new Range(f, t);
    }

    private static String key(LocalDateTime at, GroupBy groupBy) {
        LocalDate day = at.toLocalDate();
        return groupBy == GroupBy.DAY ? day.toString() : YearMonth.from(day).toString();
    }

    private static BigDecimal average(BigDecimal total, long count) {
        return count == 0 ? BigDecimal.ZERO : total.divide(BigDecimal.valueOf(count), 0, RoundingMode.HALF_UP);
    }

    private static double round1(double v) {
        return BigDecimal.valueOf(v).setScale(1, RoundingMode.HALF_UP).doubleValue();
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

    // Truy vấn tổng hợp không group by luôn trả đúng 1 dòng; phòng trường hợp rỗng thì coi như toàn 0
    private static Object[] firstRow(List<Object[]> rows, int width) {
        if (rows == null || rows.isEmpty() || rows.get(0) == null) {
            return new Object[width];
        }
        return rows.get(0);
    }

    private static long toLong(Object o) {
        return o == null ? 0L : ((Number) o).longValue();
    }

    private static BigDecimal toDecimal(Object o) {
        if (o == null) {
            return BigDecimal.ZERO;
        }
        if (o instanceof BigDecimal b) {
            return b;
        }
        if (o instanceof Long || o instanceof Integer) {
            return BigDecimal.valueOf(((Number) o).longValue());
        }
        return new BigDecimal(o.toString());
    }

    record Range(LocalDate from, LocalDate to) {
        long days() {
            return ChronoUnit.DAYS.between(from, to) + 1;
        }

        LocalDateTime start() {
            return from.atStartOfDay();
        }

        LocalDateTime end() {
            return to.plusDays(1).atStartOfDay();
        }
    }

    private static final class Bucket {
        private BigDecimal revenue = BigDecimal.ZERO;
        private long delivered;
        private long newOrders;
    }
}
