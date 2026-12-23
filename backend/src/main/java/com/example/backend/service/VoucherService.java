package com.example.backend.service;

import com.example.backend.dto.voucher.VoucherDtos.*;
import com.example.backend.entity.Voucher;
import com.example.backend.enums.DiscountType;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.OrderRepository;
import com.example.backend.repository.VoucherRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class VoucherService {

    private final VoucherRepository voucherRepository;
    private final OrderRepository orderRepository;

    // ===== Admin =====

    @Transactional(readOnly = true)
    public List<VoucherResponse> getAll() {
        return voucherRepository.findAll().stream().map(this::toResponse).toList();
    }

    @Transactional
    public VoucherResponse create(VoucherRequest request) {
        String code = request.getCode().trim().toUpperCase();
        if (voucherRepository.existsByCodeIgnoreCase(code)) {
            throw new IllegalArgumentException("Mã voucher đã tồn tại");
        }
        Voucher voucher = Voucher.builder().code(code).build();
        applyRequest(voucher, request);
        return toResponse(voucherRepository.save(voucher));
    }

    @Transactional
    public VoucherResponse update(Long id, VoucherRequest request) {
        Voucher voucher = voucherRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy voucher với id: " + id));
        String code = request.getCode().trim().toUpperCase();
        if (!voucher.getCode().equalsIgnoreCase(code) && voucherRepository.existsByCodeIgnoreCase(code)) {
            throw new IllegalArgumentException("Mã voucher đã tồn tại");
        }
        // Đơn hàng lưu voucher_code dạng chuỗi: đổi mã của voucher đã dùng sẽ làm đơn cũ mất liên kết
        if (!voucher.getCode().equalsIgnoreCase(code) && isUsed(voucher)) {
            throw new IllegalStateException("Mã đã được sử dụng, không thể đổi mã. Hãy tạo mã mới nếu cần.");
        }
        voucher.setCode(code);
        applyRequest(voucher, request);
        return toResponse(voucherRepository.save(voucher));
    }

    @Transactional
    public void delete(Long id) {
        Voucher voucher = voucherRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy voucher với id: " + id));
        // Giữ lịch sử đơn hàng và tránh mã bị tái sử dụng cho voucher khác
        if (isUsed(voucher)) {
            throw new IllegalStateException("Mã đã được sử dụng, không thể xóa. Hãy tạm dừng mã thay vì xóa.");
        }
        voucherRepository.delete(voucher);
    }

    private boolean isUsed(Voucher voucher) {
        return (voucher.getUsedCount() != null && voucher.getUsedCount() > 0)
                || orderRepository.existsByVoucherCodeIgnoreCase(voucher.getCode());
    }

    // ===== Customer =====

    @Transactional(readOnly = true)
    public ApplyResponse apply(String code, BigDecimal subtotal) {
        Voucher voucher = voucherRepository.findByCodeIgnoreCase(code.trim())
                .orElseThrow(() -> new IllegalArgumentException("Mã giảm giá không tồn tại"));
        BigDecimal discount = calculateDiscount(voucher, subtotal);
        return ApplyResponse.builder()
                .code(voucher.getCode())
                .description(voucher.getDescription())
                .subtotal(subtotal)
                .discountAmount(discount)
                .build();
    }

    /**
     * Validate voucher (active, thời hạn, lượt dùng, đơn tối thiểu) và trả về số tiền giảm.
     * Số tiền giảm không bao giờ vượt quá subtotal.
     */
    public BigDecimal calculateDiscount(Voucher voucher, BigDecimal subtotal) {
        LocalDateTime now = LocalDateTime.now();
        if (!voucher.isActive()) {
            throw new IllegalArgumentException("Mã giảm giá đã bị vô hiệu hóa");
        }
        if (voucher.getStartDate() != null && now.isBefore(voucher.getStartDate())) {
            throw new IllegalArgumentException("Mã giảm giá chưa đến thời gian áp dụng");
        }
        if (voucher.getExpiryDate() != null && now.isAfter(voucher.getExpiryDate())) {
            throw new IllegalArgumentException("Mã giảm giá đã hết hạn");
        }
        Integer usageLimit = positiveOrNull(voucher.getUsageLimit());
        if (usageLimit != null && voucher.getUsedCount() >= usageLimit) {
            throw new IllegalArgumentException("Mã giảm giá đã hết lượt sử dụng");
        }
        if (voucher.getMinOrderAmount() != null && subtotal.compareTo(voucher.getMinOrderAmount()) < 0) {
            throw new IllegalArgumentException("Đơn hàng chưa đạt giá trị tối thiểu "
                    + voucher.getMinOrderAmount().setScale(0, RoundingMode.HALF_UP).toPlainString()
                    + "đ để áp dụng mã này");
        }

        BigDecimal discount;
        if (voucher.getDiscountType() == DiscountType.PERCENT) {
            discount = subtotal.multiply(voucher.getDiscountValue())
                    .divide(BigDecimal.valueOf(100), 0, RoundingMode.DOWN);
        } else {
            discount = voucher.getDiscountValue();
        }
        BigDecimal maxDiscount = positiveOrNull(voucher.getMaxDiscountAmount());
        if (maxDiscount != null && discount.compareTo(maxDiscount) > 0) {
            discount = maxDiscount;
        }
        return discount.min(subtotal).max(BigDecimal.ZERO);
    }

    // Giới hạn <= 0 nghĩa là không giới hạn: form admin từng gửi 0 khi bỏ trống nên trong DB còn các dòng như vậy
    private static BigDecimal positiveOrNull(BigDecimal limit) {
        return limit != null && limit.signum() > 0 ? limit : null;
    }

    private static Integer positiveOrNull(Integer limit) {
        return limit != null && limit > 0 ? limit : null;
    }

    private void applyRequest(Voucher v, VoucherRequest r) {
        if (r.getDiscountType() == DiscountType.PERCENT && r.getDiscountValue().compareTo(BigDecimal.valueOf(100)) > 0) {
            throw new IllegalArgumentException("Phần trăm giảm không được vượt quá 100");
        }
        if (r.getStartDate() != null && r.getExpiryDate() != null && r.getExpiryDate().isBefore(r.getStartDate())) {
            throw new IllegalArgumentException("Ngày hết hạn phải sau ngày bắt đầu");
        }
        v.setDescription(r.getDescription());
        v.setDiscountType(r.getDiscountType());
        v.setDiscountValue(r.getDiscountValue());
        v.setMinOrderAmount(r.getMinOrderAmount());
        v.setMaxDiscountAmount(positiveOrNull(r.getMaxDiscountAmount()));
        v.setStartDate(r.getStartDate());
        v.setExpiryDate(r.getExpiryDate());
        v.setUsageLimit(positiveOrNull(r.getUsageLimit()));
        if (r.getActive() != null) {
            v.setActive(r.getActive());
        }
    }

    private VoucherResponse toResponse(Voucher v) {
        return VoucherResponse.builder()
                .id(v.getId()).code(v.getCode()).description(v.getDescription())
                .discountType(v.getDiscountType()).discountValue(v.getDiscountValue())
                .minOrderAmount(v.getMinOrderAmount()).maxDiscountAmount(v.getMaxDiscountAmount())
                .startDate(v.getStartDate()).expiryDate(v.getExpiryDate())
                .usageLimit(v.getUsageLimit()).usedCount(v.getUsedCount()).active(v.isActive())
                .build();
    }
}
