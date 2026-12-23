package com.example.backend.service;

import com.example.backend.config.CacheConfig;
import org.springframework.cache.annotation.Cacheable;
import com.example.backend.dto.traceability.TraceabilityDtos.*;
import com.example.backend.entity.*;
import com.example.backend.enums.FarmingActivityType;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.mapper.CertificationMapper;
import com.example.backend.repository.*;
import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class TraceabilityService {

    static final String QR_PREFIX = "TRACE-";

    private static final Map<FarmingActivityType, String> ACTIVITY_LABELS = Map.of(
            FarmingActivityType.SOWING, "Gieo trồng",
            FarmingActivityType.WATERING, "Tưới nước",
            FarmingActivityType.FERTILIZING, "Bón phân",
            FarmingActivityType.PEST_CONTROL, "Phòng trừ sâu bệnh",
            FarmingActivityType.WEEDING, "Làm cỏ",
            FarmingActivityType.HARVESTING, "Thu hoạch",
            FarmingActivityType.PACKAGING, "Đóng gói");

    private final ProductBatchRepository batchRepository;
    private final TraceabilityRecordRepository recordRepository;
    private final FarmingLogRepository farmingLogRepository;
    private final CertificationMapper certificationMapper;

    @Value("${app.frontend-url:http://localhost:5173}")
    private String frontendUrl;

    @Transactional(readOnly = true)
    @Cacheable(cacheNames = CacheConfig.TRACE, key = "'code:' + #code", sync = true)
    public TraceResponse trace(String code) {
        TraceabilityRecord record = recordRepository.findByQrCode(code).orElse(null);
        ProductBatch batch;
        if (record != null) {
            batch = record.getBatch();
        } else {
            batch = batchRepository.findByBatchCode(code).orElseThrow(
                    () -> new ResourceNotFoundException("Không tìm thấy thông tin truy xuất cho mã: " + code));
            record = recordRepository.findByBatchId(batch.getId()).orElse(null);
        }
        if (batch.getProduct().isDeleted()) {
            throw new ResourceNotFoundException("Không tìm thấy thông tin truy xuất cho mã: " + code);
        }
        String qr = record != null && record.getQrCode() != null ? record.getQrCode()
                : QR_PREFIX + batch.getBatchCode();
        return buildTrace(batch, qr);
    }

    @Transactional(readOnly = true)
    @Cacheable(cacheNames = CacheConfig.TRACE, key = "'product:' + #productId", sync = true)
    public List<BatchSummary> batchesOfProduct(Long productId) {
        return batchRepository.findByProductId(productId).stream()
                .sorted(Comparator.comparing(ProductBatch::getHarvestDate,
                        Comparator.nullsLast(Comparator.reverseOrder())))
                .map(this::toSummary)
                .toList();
    }

    public String scanUrl(String qrCode) {
        return frontendUrl.replaceAll("/+$", "") + "/trace/" + qrCode;
    }

    @Transactional(readOnly = true)
    public byte[] qrImage(String code, int size) {
        TraceResponse trace = trace(code);
        int px = Math.max(120, Math.min(size, 1000));
        try {
            BitMatrix matrix = new QRCodeWriter().encode(trace.getScanUrl(), BarcodeFormat.QR_CODE, px, px,
                    Map.of(EncodeHintType.CHARACTER_SET, "UTF-8", EncodeHintType.MARGIN, 1,
                            EncodeHintType.ERROR_CORRECTION, ErrorCorrectionLevel.M));
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            MatrixToImageWriter.writeToStream(matrix, "PNG", out);
            return out.toByteArray();
        } catch (Exception e) {
            throw new IllegalStateException("Không thể tạo mã QR");
        }
    }

    // ===== Admin: chỉ xem lô hàng và nhật ký (nhà vườn tạo/sửa qua VendorTraceabilityService) =====

    @Transactional(readOnly = true)
    public List<BatchSummary> adminBatches(Long productId) {
        List<ProductBatch> list = productId != null ? batchRepository.findByProductIdWithProductAndVendor(productId)
                : batchRepository.findAllWithProductAndVendor();
        if (list.isEmpty()) return List.of();
        List<Long> ids = list.stream().map(ProductBatch::getId).toList();
        // Mã QR và số nhật ký của tất cả lô: mỗi loại 1 truy vấn thay vì từng lô
        Map<Long, String> qrByBatch = recordRepository.findByBatchIdIn(ids).stream()
                .filter(r -> r.getQrCode() != null)
                .collect(Collectors.toMap(r -> r.getBatch().getId(), TraceabilityRecord::getQrCode, (a, b) -> a));
        Map<Long, Long> logCounts = farmingLogRepository.countGroupByBatchIds(ids).stream()
                .collect(Collectors.toMap(row -> (Long) row[0], row -> (Long) row[1]));
        return list.stream()
                .map(b -> toSummary(b, qrByBatch.getOrDefault(b.getId(), QR_PREFIX + b.getBatchCode()),
                        logCounts.getOrDefault(b.getId(), 0L)))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<LogInfo> logs(Long batchId) {
        findBatch(batchId);
        return farmingLogRepository.findByBatchIdOrderByActivityDateAsc(batchId).stream().map(TraceabilityService::toLog).toList();
    }

    // ===== Helpers =====

    private TraceResponse buildTrace(ProductBatch batch, String qr) {
        Product p = batch.getProduct();
        Vendor v = p.getVendor();
        // Chỉ chứng nhận đã được xác minh cho đúng sản phẩm này
        List<CertInfo> certs = p.getProductCertifications().stream()
                .filter(ProductCertification::isPubliclyVisible)
                .map(pc -> toCert(pc.getVendorCertification())).toList();
        return TraceResponse.builder()
                .qrCode(qr).scanUrl(scanUrl(qr))
                .product(ProductInfo.builder().id(p.getId()).name(p.getName()).imageUrl(p.getPrimaryImageUrl())
                        .region(p.getRegion()).season(p.getSeason() != null ? p.getSeason().name() : null)
                        .cultivationProcess(p.getCultivationProcess()).freshnessNote(p.getFreshnessNote()).build())
                .batch(BatchInfo.builder().id(batch.getId()).batchCode(batch.getBatchCode())
                        .productionDate(batch.getProductionDate()).harvestDate(batch.getHarvestDate())
                        .expiryDate(batch.getExpiryDate()).quantity(batch.getQuantity())
                        .remainingQuantity(batch.getRemainingQuantity()).status(batch.getStatus()).build())
                .farm(v == null ? null
                        : FarmInfo.builder().id(v.getId()).name(v.getName())
                                .businessType(v.getBusinessType() != null ? v.getBusinessType().name() : null)
                                .province(v.getProvince()).district(v.getDistrict()).ward(v.getWard())
                                .address(v.getAddress()).latitude(v.getLatitude()).longitude(v.getLongitude())
                                .description(v.getDescription()).avatarUrl(v.getAvatarUrl()).build())
                .farmingLogs(farmingLogRepository.findByBatchIdOrderByActivityDateAsc(batch.getId()).stream()
                        .map(TraceabilityService::toLog).toList())
                .certifications(certs)
                .build();
    }

    private BatchSummary toSummary(ProductBatch b) {
        String qr = recordRepository.findByBatchId(b.getId()).map(TraceabilityRecord::getQrCode)
                .orElse(QR_PREFIX + b.getBatchCode());
        return toSummary(b, qr, null);
    }

    private BatchSummary toSummary(ProductBatch b, String qr, Long farmingLogCount) {
        Product p = b.getProduct();
        Vendor v = p != null ? p.getVendor() : null;
        return BatchSummary.builder().id(b.getId()).batchCode(b.getBatchCode()).qrCode(qr)
                .productId(p != null ? p.getId() : null).productName(p != null ? p.getName() : null)
                .vendorId(v != null ? v.getId() : null).vendorName(v != null ? v.getName() : null)
                .productionDate(b.getProductionDate()).harvestDate(b.getHarvestDate())
                .expiryDate(b.getExpiryDate()).quantity(b.getQuantity())
                .remainingQuantity(b.getRemainingQuantity()).status(b.getStatus())
                .farmingLogCount(farmingLogCount).build();
    }

    // Dùng chung với VendorTraceabilityService
    static LogInfo toLog(FarmingLog l) {
        return LogInfo.builder().id(l.getId()).activityDate(l.getActivityDate()).activityType(l.getActivityType())
                .activityLabel(ACTIVITY_LABELS.getOrDefault(l.getActivityType(), l.getActivityType().name()))
                .description(l.getDescription()).build();
    }

    private CertInfo toCert(VendorCertification c) {
        return certificationMapper.toCertInfo(c);
    }

    private ProductBatch findBatch(Long id) {
        return batchRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lô hàng với id: " + id));
    }
}
