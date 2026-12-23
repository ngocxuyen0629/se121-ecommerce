package com.example.backend.service;

import com.example.backend.config.EvictPublicCaches;
import com.example.backend.dto.traceability.TraceabilityDtos.FarmingLogRequest;
import com.example.backend.dto.traceability.TraceabilityDtos.LogInfo;
import com.example.backend.dto.traceability.TraceabilityDtos.VendorBatchRequest;
import com.example.backend.dto.traceability.TraceabilityDtos.VendorBatchResponse;
import com.example.backend.entity.*;
import com.example.backend.enums.BatchStatus;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.FarmingLogRepository;
import com.example.backend.repository.ProductBatchRepository;
import com.example.backend.repository.ProductRepository;
import com.example.backend.repository.TraceabilityRecordRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Nhà vườn tự quản lý lô hàng và nhật ký canh tác cho sản phẩm của mình (truy xuất nguồn gốc).
 * Lô chỉ phục vụ truy xuất, không trừ tồn kho / không gắn với đơn hàng.
 * Lô / nhật ký của gian hàng khác luôn trả 404 để không tiết lộ sự tồn tại.
 */
@Service
@RequiredArgsConstructor
public class VendorTraceabilityService {

    private static final String CODE_PATTERN = "[A-Z0-9-]{3,50}";
    private static final String CODE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    private static final DateTimeFormatter CODE_DATE = DateTimeFormatter.ofPattern("yyMMdd");
    private static final int MAX_CODE_ATTEMPTS = 20;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final ProductBatchRepository batchRepository;
    private final TraceabilityRecordRepository recordRepository;
    private final FarmingLogRepository farmingLogRepository;
    private final ProductRepository productRepository;
    private final VendorService vendorService;
    private final TraceabilityService traceabilityService;

    // ===== Lô hàng =====

    @Transactional(readOnly = true)
    public List<VendorBatchResponse> listBatches(Long userId, Long productId) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        List<ProductBatch> batches = productId != null
                ? batchRepository.findByProductIdAndProductVendorIdAndProductDeletedFalseOrderByCreatedAtDescIdDesc(
                        productId, vendor.getId())
                : batchRepository.findByProductVendorIdAndProductDeletedFalseOrderByCreatedAtDescIdDesc(vendor.getId());
        if (batches.isEmpty()) {
            return List.of();
        }
        // Lấy mã QR và số nhật ký của cả danh sách trong 2 truy vấn (tránh N+1)
        List<Long> ids = batches.stream().map(ProductBatch::getId).toList();
        Map<Long, String> qrByBatch = new HashMap<>();
        recordRepository.findByBatchIdIn(ids).forEach(r -> qrByBatch.putIfAbsent(r.getBatch().getId(), r.getQrCode()));
        Map<Long, Long> logCounts = new HashMap<>();
        farmingLogRepository.countGroupByBatchIds(ids)
                .forEach(row -> logCounts.put((Long) row[0], ((Number) row[1]).longValue()));
        return batches.stream()
                .map(b -> toResponse(b, qrByBatch.get(b.getId()), logCounts.getOrDefault(b.getId(), 0L)))
                .toList();
    }

    @Transactional(readOnly = true)
    public VendorBatchResponse getBatch(Long userId, Long batchId) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        return toResponse(findOwnedBatch(vendor, batchId));
    }

    @Transactional
    @EvictPublicCaches
    public VendorBatchResponse createBatch(Long userId, VendorBatchRequest req) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        Product product = findOwnedProduct(vendor, req.getProductId());
        validateBatch(req);

        String code;
        if (req.getBatchCode() == null || req.getBatchCode().isBlank()) {
            code = generateBatchCode(vendor.getId());
        } else {
            code = normalizeCode(req.getBatchCode());
            if (batchRepository.existsByBatchCode(code)) {
                throw new IllegalArgumentException("Mã lô đã tồn tại");
            }
        }

        ProductBatch batch = batchRepository.save(ProductBatch.builder()
                .product(product).batchCode(code)
                .productionDate(req.getProductionDate()).harvestDate(req.getHarvestDate())
                .expiryDate(req.getExpiryDate()).quantity(req.getQuantity())
                .remainingQuantity(req.getRemainingQuantity() != null ? req.getRemainingQuantity() : req.getQuantity())
                .status(req.getStatus() != null ? req.getStatus() : BatchStatus.PLANTED)
                .build());
        // Mỗi lô có đúng một bản ghi QR (giống luồng admin)
        String qrCode = TraceabilityService.QR_PREFIX + code;
        recordRepository.save(TraceabilityRecord.builder().batch(batch).qrCode(qrCode)
                .description("Truy xuất nguồn gốc lô " + code + " - " + product.getName()).build());
        return toResponse(batch, qrCode, 0L);
    }

    @Transactional
    @EvictPublicCaches
    public VendorBatchResponse updateBatch(Long userId, Long batchId, VendorBatchRequest req) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        ProductBatch batch = findOwnedBatch(vendor, batchId);
        // Mã QR đã phát hành theo sản phẩm + mã lô nên không cho đổi
        if (!batch.getProduct().getId().equals(req.getProductId())) {
            throw new IllegalArgumentException("Không thể đổi sản phẩm của lô vì mã QR đã được phát hành");
        }
        if (req.getBatchCode() != null && !req.getBatchCode().isBlank()
                && !normalizeCode(req.getBatchCode()).equals(batch.getBatchCode())) {
            throw new IllegalArgumentException("Không thể đổi mã lô vì mã QR đã được phát hành");
        }
        validateBatch(req);

        batch.setProductionDate(req.getProductionDate());
        batch.setHarvestDate(req.getHarvestDate());
        batch.setExpiryDate(req.getExpiryDate());
        batch.setQuantity(req.getQuantity());
        batch.setRemainingQuantity(req.getRemainingQuantity());
        if (req.getStatus() != null) batch.setStatus(req.getStatus());
        return toResponse(batchRepository.save(batch));
    }

    @Transactional
    @EvictPublicCaches
    public void deleteBatch(Long userId, Long batchId) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        ProductBatch batch = findOwnedBatch(vendor, batchId);
        if (farmingLogRepository.countByBatchId(batch.getId()) > 0) {
            throw new IllegalArgumentException("Lô đã có nhật ký canh tác, không thể xóa");
        }
        recordRepository.deleteByBatchId(batch.getId());
        // Gỡ khỏi collection của sản phẩm (cascade ALL) để Hibernate không lưu lại lô vừa xóa
        batch.getProduct().getBatches().remove(batch);
        batchRepository.delete(batch);
    }

    // ===== Nhật ký canh tác =====

    @Transactional(readOnly = true)
    public List<LogInfo> listLogs(Long userId, Long batchId) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        ProductBatch batch = findOwnedBatch(vendor, batchId);
        return farmingLogRepository.findByBatchIdOrderByActivityDateAsc(batch.getId()).stream()
                .map(TraceabilityService::toLog).toList();
    }

    @Transactional
    @EvictPublicCaches
    public LogInfo addLog(Long userId, Long batchId, FarmingLogRequest req) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        ProductBatch batch = findOwnedBatch(vendor, batchId);
        validateLog(req);
        return TraceabilityService.toLog(farmingLogRepository.save(FarmingLog.builder().batch(batch)
                .activityDate(req.getActivityDate()).activityType(req.getActivityType())
                .description(normalizeDescription(req.getDescription())).build()));
    }

    @Transactional
    @EvictPublicCaches
    public LogInfo updateLog(Long userId, Long logId, FarmingLogRequest req) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        FarmingLog log = findOwnedLog(vendor, logId);
        validateLog(req);
        log.setActivityDate(req.getActivityDate());
        log.setActivityType(req.getActivityType());
        log.setDescription(normalizeDescription(req.getDescription()));
        return TraceabilityService.toLog(farmingLogRepository.save(log));
    }

    @Transactional
    @EvictPublicCaches
    public void deleteLog(Long userId, Long logId) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        farmingLogRepository.delete(findOwnedLog(vendor, logId));
    }

    // ===== Helpers =====

    private Product findOwnedProduct(Vendor vendor, Long productId) {
        Product product = productRepository.findByIdAndDeletedFalse(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm"));
        if (!isOwnedBy(product, vendor)) {
            throw new ResourceNotFoundException("Không tìm thấy sản phẩm");
        }
        return product;
    }

    private ProductBatch findOwnedBatch(Vendor vendor, Long batchId) {
        ProductBatch batch = batchRepository.findById(batchId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lô hàng"));
        // Lô của gian hàng khác hoặc của sản phẩm đã xóa: trả 404 thay vì 403
        if (!isOwnedBy(batch.getProduct(), vendor)) {
            throw new ResourceNotFoundException("Không tìm thấy lô hàng");
        }
        return batch;
    }

    private FarmingLog findOwnedLog(Vendor vendor, Long logId) {
        FarmingLog log = farmingLogRepository.findById(logId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy nhật ký canh tác"));
        if (log.getBatch() == null || !isOwnedBy(log.getBatch().getProduct(), vendor)) {
            throw new ResourceNotFoundException("Không tìm thấy nhật ký canh tác");
        }
        return log;
    }

    private static boolean isOwnedBy(Product product, Vendor vendor) {
        return product != null && !product.isDeleted() && product.getVendor() != null
                && product.getVendor().getId().equals(vendor.getId());
    }

    /** Ngày sản xuất <= thu hoạch <= hết hạn; số lượng không âm và còn lại không vượt sản lượng */
    private static void validateBatch(VendorBatchRequest req) {
        LocalDate production = req.getProductionDate();
        LocalDate harvest = req.getHarvestDate();
        LocalDate expiry = req.getExpiryDate();
        if (production != null && harvest != null && production.isAfter(harvest)) {
            throw new IllegalArgumentException("Ngày sản xuất không được sau ngày thu hoạch");
        }
        if (harvest != null && expiry != null && harvest.isAfter(expiry)) {
            throw new IllegalArgumentException("Ngày thu hoạch không được sau ngày hết hạn");
        }
        if (production != null && expiry != null && production.isAfter(expiry)) {
            throw new IllegalArgumentException("Ngày sản xuất không được sau ngày hết hạn");
        }
        BigDecimal quantity = req.getQuantity();
        BigDecimal remaining = req.getRemainingQuantity();
        if (quantity != null && quantity.signum() < 0) {
            throw new IllegalArgumentException("Sản lượng không được âm");
        }
        if (remaining != null && remaining.signum() < 0) {
            throw new IllegalArgumentException("Số lượng còn lại không được âm");
        }
        if (quantity != null && remaining != null && remaining.compareTo(quantity) > 0) {
            throw new IllegalArgumentException("Số lượng còn lại không được lớn hơn sản lượng");
        }
    }

    private static void validateLog(FarmingLogRequest req) {
        if (req.getActivityDate() != null && req.getActivityDate().isAfter(LocalDate.now())) {
            throw new IllegalArgumentException("Ngày thực hiện không được ở tương lai");
        }
    }

    private static String normalizeCode(String raw) {
        String code = raw.trim().toUpperCase();
        if (!code.matches(CODE_PATTERN)) {
            throw new IllegalArgumentException("Mã lô chỉ gồm chữ in hoa, số, dấu gạch ngang và dài 3-50 ký tự");
        }
        return code;
    }

    private static String normalizeDescription(String description) {
        if (description == null) return null;
        String trimmed = description.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    // Mã tự sinh: LO{vendorId}-{yyMMdd}-{4 ký tự ngẫu nhiên}, thử lại nếu trùng
    private String generateBatchCode(Long vendorId) {
        String prefix = "LO" + vendorId + "-" + LocalDate.now().format(CODE_DATE) + "-";
        for (int i = 0; i < MAX_CODE_ATTEMPTS; i++) {
            StringBuilder sb = new StringBuilder(prefix);
            for (int j = 0; j < 4; j++) {
                sb.append(CODE_CHARS.charAt(RANDOM.nextInt(CODE_CHARS.length())));
            }
            String code = sb.toString();
            if (!batchRepository.existsByBatchCode(code)) {
                return code;
            }
        }
        throw new IllegalStateException("Không thể tạo mã lô, vui lòng thử lại");
    }

    private VendorBatchResponse toResponse(ProductBatch b) {
        String qr = recordRepository.findByBatchId(b.getId()).map(TraceabilityRecord::getQrCode).orElse(null);
        return toResponse(b, qr, farmingLogRepository.countByBatchId(b.getId()));
    }

    private VendorBatchResponse toResponse(ProductBatch b, String qrCode, long logCount) {
        String qr = qrCode != null ? qrCode : TraceabilityService.QR_PREFIX + b.getBatchCode();
        Product p = b.getProduct();
        return VendorBatchResponse.builder()
                .id(b.getId()).batchCode(b.getBatchCode())
                .qrCode(qr).scanUrl(traceabilityService.scanUrl(qr))
                .productId(p.getId()).productName(p.getName()).productImageUrl(p.getPrimaryImageUrl())
                .unit(p.getUnit() != null ? p.getUnit().name() : null)
                .productionDate(b.getProductionDate()).harvestDate(b.getHarvestDate()).expiryDate(b.getExpiryDate())
                .quantity(b.getQuantity()).remainingQuantity(b.getRemainingQuantity()).status(b.getStatus())
                .farmingLogCount(logCount)
                .createdAt(b.getCreatedAt()).updatedAt(b.getUpdatedAt())
                .build();
    }
}
