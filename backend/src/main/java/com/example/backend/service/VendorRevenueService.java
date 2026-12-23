package com.example.backend.service;

import com.example.backend.dto.vendor.VendorRevenueDtos.GroupBy;
import com.example.backend.dto.vendor.VendorRevenueDtos.RevenueChange;
import com.example.backend.dto.vendor.VendorRevenueDtos.RevenueMetrics;
import com.example.backend.dto.vendor.VendorRevenueDtos.RevenuePoint;
import com.example.backend.dto.vendor.VendorRevenueDtos.RevenueSummary;
import com.example.backend.dto.vendor.VendorRevenueDtos.TopProduct;
import com.example.backend.entity.Vendor;
import com.example.backend.repository.OrderItemRepository;
import com.example.backend.repository.VendorOrderRepository;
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
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Báo cáo doanh thu của nhà vườn (tab "Doanh thu" ở kênh người bán).
 *
 * Định nghĩa:
 * - Chỉ tính đơn con (VendorOrder) ở trạng thái DELIVERED, xếp vào ngày theo deliveredAt.
 * - Doanh thu của một đơn con = subtotal − discountAmount: tiền hàng sau khi trừ phần voucher sàn được chia
 *   cho đơn con đó (OrderSplit chia voucher theo tỉ lệ tiền hàng), KHÔNG gồm phí vận chuyển.
 * - Tỉ lệ hủy = số đơn con bị hủy / tổng đơn con được tạo trong khoảng (cả hai theo createdAt).
 * - Hoàn tiền (Refund) không bị trừ: Refund chỉ gắn với đơn cha + payment, không gắn với đơn con nên không biết
 *   thuộc nhà vườn nào; hoàn tiền tự động chỉ phát sinh khi đơn con bị hủy (đơn hủy vốn không được tính doanh thu).
 * - Khoảng ngày [from, to] tính trọn ngày, theo giờ Việt Nam.
 */
@Service
@RequiredArgsConstructor
public class VendorRevenueService {

    static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    static final int DEFAULT_DAYS = 30;
    static final int MAX_DAYS_BY_DAY = 366;
    static final int MAX_YEARS = 5;
    static final int DEFAULT_TOP_LIMIT = 5;
    static final int MAX_TOP_LIMIT = 20;

    private final VendorService vendorService;
    private final VendorOrderRepository vendorOrderRepository;
    private final OrderItemRepository orderItemRepository;

    // Đồng hồ để tính "hôm nay" khi không truyền khoảng ngày; test thay bằng đồng hồ cố định
    private Clock clock = Clock.system(ZONE);

    void setClock(Clock clock) {
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public RevenueSummary summary(Long userId, LocalDate from, LocalDate to) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        Range range = resolve(from, to, GroupBy.MONTH);
        // Kỳ trước: cùng số ngày, kết thúc ngay trước from
        LocalDate prevTo = range.from().minusDays(1);
        LocalDate prevFrom = range.from().minusDays(range.days());

        RevenueMetrics current = metrics(vendor.getId(), range.from(), range.to());
        RevenueMetrics previous = metrics(vendor.getId(), prevFrom, prevTo);
        RevenueChange change = RevenueChange.builder()
                .revenue(percentChange(current.getRevenue(), previous.getRevenue()))
                .deliveredOrders(percentChange(BigDecimal.valueOf(current.getDeliveredOrders()),
                        BigDecimal.valueOf(previous.getDeliveredOrders())))
                .averageOrderValue(percentChange(current.getAverageOrderValue(), previous.getAverageOrderValue()))
                .itemsSold(percentChange(current.getItemsSold(), previous.getItemsSold()))
                .cancellationRate(current.getCancellationRate() == null || previous.getCancellationRate() == null
                        ? null
                        : round1(current.getCancellationRate() - previous.getCancellationRate()))
                .build();
        return RevenueSummary.builder()
                .from(range.from()).to(range.to()).previousFrom(prevFrom).previousTo(prevTo)
                .current(current).previous(previous).change(change)
                .build();
    }

    @Transactional(readOnly = true)
    public List<RevenuePoint> series(Long userId, LocalDate from, LocalDate to, GroupBy groupBy) {
        GroupBy g = groupBy == null ? GroupBy.DAY : groupBy;
        Vendor vendor = vendorService.getApprovedVendor(userId);
        Range range = resolve(from, to, g);

        // Tạo sẵn mọi kỳ trong khoảng với giá trị 0 để biểu đồ không bị hụt cột
        Map<String, Bucket> buckets = new LinkedHashMap<>();
        if (g == GroupBy.DAY) {
            for (LocalDate d = range.from(); !d.isAfter(range.to()); d = d.plusDays(1)) {
                buckets.put(d.toString(), new Bucket());
            }
        } else {
            YearMonth end = YearMonth.from(range.to());
            for (YearMonth m = YearMonth.from(range.from()); !m.isAfter(end); m = m.plusMonths(1)) {
                buckets.put(m.toString(), new Bucket());
            }
        }

        // Gom nhóm theo ngày/tháng ở Java để không phụ thuộc hàm xử lý ngày riêng của từng DB
        for (Object[] row : vendorOrderRepository.findDeliveredRevenueRows(vendor.getId(), range.start(), range.end())) {
            if (row[0] == null) {
                continue;
            }
            LocalDate day = ((LocalDateTime) row[0]).toLocalDate();
            String key = g == GroupBy.DAY ? day.toString() : YearMonth.from(day).toString();
            Bucket b = buckets.get(key);
            if (b != null) {
                b.revenue = b.revenue.add(toDecimal(row[1]));
                b.orders++;
            }
        }

        List<RevenuePoint> points = new ArrayList<>(buckets.size());
        buckets.forEach((period, b) -> points.add(RevenuePoint.builder()
                .period(period).revenue(b.revenue).orders(b.orders).build()));
        return points;
    }

    @Transactional(readOnly = true)
    public List<TopProduct> topProducts(Long userId, LocalDate from, LocalDate to, Integer limit) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        Range range = resolve(from, to, GroupBy.MONTH);
        int size = limit == null ? DEFAULT_TOP_LIMIT : Math.min(Math.max(limit, 1), MAX_TOP_LIMIT);
        List<TopProduct> result = new ArrayList<>();
        for (Object[] row : orderItemRepository.findTopProducts(vendor.getId(), range.start(), range.end(),
                PageRequest.of(0, size))) {
            result.add(TopProduct.builder()
                    .productId(((Number) row[0]).longValue())
                    .productName((String) row[1])
                    .imageUrl((String) row[2])
                    .quantitySold(toDecimal(row[3]))
                    .revenue(toDecimal(row[4]))
                    .build());
        }
        return result;
    }

    // ===== Nội bộ =====

    private RevenueMetrics metrics(Long vendorId, LocalDate from, LocalDate to) {
        LocalDateTime start = from.atStartOfDay();
        LocalDateTime end = to.plusDays(1).atStartOfDay();

        Object[] delivered = firstRow(vendorOrderRepository.sumDelivered(vendorId, start, end), 3);
        long deliveredOrders = toLong(delivered[0]);
        BigDecimal gross = toDecimal(delivered[1]);
        BigDecimal discount = toDecimal(delivered[2]);
        BigDecimal revenue = gross.subtract(discount);
        BigDecimal aov = deliveredOrders == 0 ? BigDecimal.ZERO
                : revenue.divide(BigDecimal.valueOf(deliveredOrders), 0, RoundingMode.HALF_UP);

        Object[] created = firstRow(vendorOrderRepository.countCreatedAndCancelled(vendorId, start, end), 2);
        long total = toLong(created[0]);
        long cancelled = toLong(created[1]);
        Double rate = total == 0 ? null : round1(cancelled * 100.0 / total);

        return RevenueMetrics.builder()
                .revenue(revenue).grossSales(gross).discount(discount)
                .deliveredOrders(deliveredOrders).averageOrderValue(aov)
                .itemsSold(toDecimal(orderItemRepository.sumDeliveredQuantity(vendorId, start, end)))
                .totalOrders(total).cancelledOrders(cancelled).cancellationRate(rate)
                .build();
    }

    /**
     * Chuẩn hóa khoảng ngày: thiếu to → hôm nay; thiếu from → 30 ngày tính đến to.
     * Kiểm tra from ≤ to, tối đa 366 ngày khi xem theo ngày, tối đa 5 năm trong mọi trường hợp.
     */
    Range resolve(LocalDate from, LocalDate to, GroupBy groupBy) {
        LocalDate t = to != null ? to : LocalDate.now(clock);
        LocalDate f = from != null ? from : t.minusDays(DEFAULT_DAYS - 1);
        if (f.isAfter(t)) {
            throw new IllegalArgumentException("Ngày bắt đầu phải trước hoặc bằng ngày kết thúc");
        }
        long days = ChronoUnit.DAYS.between(f, t) + 1;
        if (groupBy == GroupBy.DAY && days > MAX_DAYS_BY_DAY) {
            throw new IllegalArgumentException(
                    "Xem theo ngày tối đa " + MAX_DAYS_BY_DAY + " ngày, hãy chọn xem theo tháng");
        }
        if (!f.plusYears(MAX_YEARS).isAfter(t)) {
            throw new IllegalArgumentException("Khoảng thời gian tối đa " + MAX_YEARS + " năm");
        }
        return new Range(f, t);
    }

    // % thay đổi làm tròn 1 chữ số; null khi kỳ trước bằng 0 (không so sánh được, giao diện hiện "—")
    static Double percentChange(BigDecimal current, BigDecimal previous) {
        if (previous == null || previous.signum() == 0) {
            return null;
        }
        BigDecimal cur = current == null ? BigDecimal.ZERO : current;
        return cur.subtract(previous).multiply(BigDecimal.valueOf(100))
                .divide(previous.abs(), 1, RoundingMode.HALF_UP).doubleValue();
    }

    private static double round1(double v) {
        return BigDecimal.valueOf(v).setScale(1, RoundingMode.HALF_UP).doubleValue();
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
        private long orders;
    }
}
