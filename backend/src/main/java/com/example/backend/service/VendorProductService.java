package com.example.backend.service;

import com.example.backend.config.EvictPublicCaches;
import com.example.backend.dto.PageResponse;
import com.example.backend.dto.certification.CertificationDtos.CertLinkRequest;
import com.example.backend.dto.product.ProductResponse;
import com.example.backend.dto.product.ProductVariantDtos.VariantRequest;
import com.example.backend.dto.product.VendorProductRequest;
import com.example.backend.entity.Product;
import com.example.backend.entity.ProductCertification;
import com.example.backend.entity.ProductVariant;
import com.example.backend.entity.Vendor;
import com.example.backend.entity.VendorCertification;
import com.example.backend.enums.CertificationStatus;
import com.example.backend.enums.ProductCertificationStatus;
import com.example.backend.enums.ProductStatus;
import com.example.backend.enums.UploadType;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.mapper.ProductMapper;
import com.example.backend.repository.ProductRepository;
import com.example.backend.repository.VendorCertificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;

/**
 * Nhà vườn quản lý sản phẩm của chính mình.
 * Sản phẩm đăng bán ngay; chứng nhận gắn vào sản phẩm phải chờ admin xác minh mới hiển thị cho người mua.
 */
@Service
@RequiredArgsConstructor
public class VendorProductService {

    private static final int MAX_PAGE_SIZE = 100;

    private final ProductRepository productRepository;
    private final VendorCertificationRepository certificationRepository;
    private final ProductService productService;
    private final VendorService vendorService;
    private final CloudinaryService cloudinaryService;
    private final ProductMapper productMapper;

    @Transactional(readOnly = true)
    public PageResponse<ProductResponse> list(Long userId, ProductStatus status, int page, int size) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        Specification<Product> spec = (root, query, cb) -> cb.and(
                cb.equal(root.get("vendor").get("id"), vendor.getId()),
                cb.isFalse(root.get("deleted")),
                status != null ? cb.equal(root.get("status"), status) : cb.conjunction());
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_PAGE_SIZE),
                Sort.by("updatedAt").descending().and(Sort.by("id").descending()));
        return PageResponse.of(productRepository.findAll(spec, pageable), productMapper::toVendorResponse);
    }

    @Transactional(readOnly = true)
    public ProductResponse get(Long userId, Long productId) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        return productMapper.toVendorResponse(findOwned(vendor, productId));
    }

    @Transactional
    @EvictPublicCaches
    public ProductResponse create(Long userId, VendorProductRequest req) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        validateMedia(req, Set.of());
        Map<Long, VendorCertification> certs = loadLinkableCerts(vendor, req.getCertificationLinks());
        validateStock(req.getStockQuantity(), "Tồn kho không được âm");
        validateVariants(req.getVariants());
        Product product = productService.createEntity(req.toProductRequest(vendor.getId()));
        syncCertificationLinks(product, req.getCertificationLinks(), certs);
        syncVariants(product, req.getVariants());
        return productMapper.toVendorResponse(productRepository.save(product));
    }

    @Transactional
    @EvictPublicCaches
    public ProductResponse update(Long userId, Long productId, VendorProductRequest req) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        Product product = findOwned(vendor, productId);
        Set<String> currentUrls = new HashSet<>();
        product.getMediaList().forEach(m -> currentUrls.add(m.getUrl()));
        validateMedia(req, currentUrls);
        Map<Long, VendorCertification> certs = loadLinkableCerts(vendor, req.getCertificationLinks());
        validateStock(req.getStockQuantity(), "Tồn kho không được âm");
        validateVariants(req.getVariants());
        req.setStockQuantity(resolveStock(product.getName(), product.getStockQuantity(), req.getStockQuantity(),
                req.getLoadedStockSent(), req.getLoadedStockQuantity()));
        productService.updateEntity(product, req.toProductRequest(vendor.getId()));
        syncCertificationLinks(product, req.getCertificationLinks(), certs);
        syncVariants(product, req.getVariants());
        return productMapper.toVendorResponse(productRepository.save(product));
    }

    @Transactional
    @EvictPublicCaches
    public ProductResponse updateStatus(Long userId, Long productId, ProductStatus status) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        Product product = findOwned(vendor, productId);
        product.setStatus(status);
        return productMapper.toVendorResponse(productRepository.save(product));
    }

    // Xóa mềm để không làm vỡ dữ liệu đơn hàng cũ
    @Transactional
    @EvictPublicCaches
    public void delete(Long userId, Long productId) {
        Vendor vendor = vendorService.getApprovedVendor(userId);
        Product product = findOwned(vendor, productId);
        product.setDeleted(true);
        productRepository.save(product);
    }

    // ===== Helpers =====

    private Product findOwned(Vendor vendor, Long productId) {
        Product product = productRepository.findByIdAndDeletedFalse(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm"));
        // Không tiết lộ sản phẩm của gian hàng khác: trả 404 thay vì 403
        if (product.getVendor() == null || !product.getVendor().getId().equals(vendor.getId())) {
            throw new ResourceNotFoundException("Không tìm thấy sản phẩm");
        }
        return product;
    }

    // Ảnh mới phải là file đã upload lên Cloudinary của hệ thống (ảnh vốn có của sản phẩm thì được giữ lại)
    private void validateMedia(VendorProductRequest req, Set<String> currentUrls) {
        if (req.getImageUrls() != null) {
            for (String url : req.getImageUrls()) {
                if (!currentUrls.contains(url) && !cloudinaryService.isValidUrl(url, UploadType.PRODUCT_IMAGE)) {
                    throw new IllegalArgumentException("Đường dẫn ảnh sản phẩm không hợp lệ");
                }
            }
        }
        String video = req.getVideoUrl();
        if (video != null && !video.isBlank() && !video.trim().matches("(?i)^https?://\\S+$")) {
            throw new IllegalArgumentException("Link video phải bắt đầu bằng http:// hoặc https://");
        }
    }

    /**
     * Kiểm tra trước khi lưu: chứng nhận phải của chính gian hàng, đã duyệt, còn hạn,
     * và dòng sản phẩm chọn phải nằm trong danh sách ghi trên giấy.
     */
    private Map<Long, VendorCertification> loadLinkableCerts(Vendor vendor, List<CertLinkRequest> links) {
        if (links == null || links.isEmpty()) {
            return Map.of();
        }
        Set<Long> ids = new HashSet<>();
        for (CertLinkRequest l : links) {
            if (!ids.add(l.getVendorCertificationId())) {
                throw new IllegalArgumentException("Mỗi chứng nhận chỉ gắn một lần cho sản phẩm");
            }
        }
        Map<Long, VendorCertification> certs = new HashMap<>();
        certificationRepository.findAllById(ids).forEach(c -> certs.put(c.getId(), c));
        LocalDate today = LocalDate.now();
        for (CertLinkRequest l : links) {
            VendorCertification c = certs.get(l.getVendorCertificationId());
            if (c == null || !c.getVendor().getId().equals(vendor.getId())) {
                throw new ResourceNotFoundException("Không tìm thấy chứng nhận");
            }
            if (c.getStatus() != CertificationStatus.APPROVED) {
                throw new IllegalArgumentException("Chứng nhận " + c.getCertificateCode() + " chưa được duyệt");
            }
            if (c.getExpiryDate() != null && c.getExpiryDate().isBefore(today)) {
                throw new IllegalArgumentException("Chứng nhận " + c.getCertificateCode() + " đã hết hạn");
            }
            if (findScopeItem(c, l.getScopeItem()) == null) {
                throw new IllegalArgumentException("\"" + l.getScopeItem() + "\" không có trong giấy chứng nhận "
                        + c.getCertificateCode());
            }
        }
        return certs;
    }

    /**
     * Đồng bộ liên kết chứng nhận:
     * - Cùng chứng nhận + cùng dòng sản phẩm như trước → giữ nguyên trạng thái xác minh
     * - Gắn mới hoặc đổi dòng sản phẩm → PENDING (admin phải xác minh lại)
     * - Bỏ chọn → xóa liên kết
     */
    private void syncCertificationLinks(Product product, List<CertLinkRequest> links,
            Map<Long, VendorCertification> certs) {
        List<CertLinkRequest> wanted = links != null ? links : List.of();
        Map<Long, ProductCertification> existing = new HashMap<>();
        product.getProductCertifications().forEach(pc -> existing.put(pc.getVendorCertification().getId(), pc));

        Set<Long> keep = new HashSet<>();
        for (CertLinkRequest l : wanted) {
            VendorCertification cert = certs.get(l.getVendorCertificationId());
            String scopeItem = findScopeItem(cert, l.getScopeItem());
            keep.add(cert.getId());
            ProductCertification pc = existing.get(cert.getId());
            if (pc == null) {
                product.addCertification(ProductCertification.builder()
                        .vendorCertification(cert).scopeItem(scopeItem)
                        .status(ProductCertificationStatus.PENDING).build());
            } else if (!scopeItem.equals(pc.getScopeItem())) {
                pc.setScopeItem(scopeItem);
                pc.setStatus(ProductCertificationStatus.PENDING);
                pc.setRejectionReason(null);
                pc.setReviewedAt(null);
            }
        }
        existing.forEach((certId, pc) -> {
            if (!keep.contains(certId)) {
                product.removeCertification(pc);
            }
        });
    }

    /** Tên phân loại không trùng nhau, giá gốc (nếu có) phải lớn hơn giá bán */
    private void validateVariants(List<VariantRequest> variants) {
        if (variants == null || variants.isEmpty()) {
            return;
        }
        Set<String> names = new HashSet<>();
        Set<Long> ids = new HashSet<>();
        for (VariantRequest v : variants) {
            String name = normalizeName(v.getName());
            if (!names.add(name.toLowerCase(Locale.ROOT))) {
                throw new IllegalArgumentException("Phân loại \"" + name + "\" bị trùng tên");
            }
            if (v.getId() != null && !ids.add(v.getId())) {
                throw new IllegalArgumentException("Phân loại bị gửi trùng");
            }
            if (v.getOriginalPrice() != null && v.getOriginalPrice().compareTo(v.getPrice()) <= 0) {
                throw new IllegalArgumentException("Giá gốc của phân loại \"" + name + "\" phải lớn hơn giá bán");
            }
            validateStock(v.getStockQuantity(), "Tồn kho của phân loại \"" + name + "\" không được âm");
        }
    }

    /**
     * Đồng bộ phân loại theo danh sách nhà vườn gửi lên:
     * - Có id của phân loại đang bán → cập nhật tên / giá
     * - Không có id → thêm mới
     * - Phân loại cũ không còn trong danh sách → xóa mềm (giỏ hàng chứa nó sẽ báo không còn bán)
     * Có phân loại thì giá sản phẩm = giá thấp nhất, để trang danh sách / lọc theo giá hiển thị đúng.
     */
    private void syncVariants(Product product, List<VariantRequest> variants) {
        List<VariantRequest> wanted = variants != null ? variants : List.of();
        Map<Long, ProductVariant> existing = new HashMap<>();
        product.getActiveVariants().forEach(v -> existing.put(v.getId(), v));

        Set<Long> keep = new HashSet<>();
        int order = 0;
        for (VariantRequest req : wanted) {
            ProductVariant variant;
            if (req.getId() != null) {
                variant = existing.get(req.getId());
                if (variant == null) {
                    throw new IllegalArgumentException("Phân loại không tồn tại hoặc đã bị xóa, vui lòng tải lại trang");
                }
                keep.add(variant.getId());
            } else {
                variant = ProductVariant.builder().product(product).build();
                product.getVariants().add(variant);
            }
            variant.setName(normalizeName(req.getName()));
            variant.setPrice(req.getPrice());
            variant.setOriginalPrice(req.getOriginalPrice());
            variant.setStockQuantity(variant.getId() == null
                    ? req.getStockQuantity()
                    : resolveStock(variant.getName() + " (" + product.getName() + ")", variant.getStockQuantity(),
                            req.getStockQuantity(), req.getLoadedStockSent(), req.getLoadedStockQuantity()));
            variant.setDisplayOrder(order++);
        }
        existing.forEach((id, v) -> {
            if (!keep.contains(id)) {
                v.setDeleted(true);
            }
        });

        product.getActiveVariants().stream()
                .map(ProductVariant::getPrice)
                .min(Comparator.naturalOrder())
                .ifPresent(product::setPrice);
    }

    /**
     * Tránh form sửa cũ ghi đè tồn kho đã bị đơn hàng trừ: nhà vườn mở form lúc còn 10, khách mua 3, bấm lưu
     * thì không được đưa tồn kho về 10.
     */
    private static java.math.BigDecimal resolveStock(String label, java.math.BigDecimal current,
                                                     java.math.BigDecimal requested, Boolean loadedSent,
                                                     java.math.BigDecimal loaded) {
        if (!Boolean.TRUE.equals(loadedSent) || sameStock(requested, loaded)) {
            return Boolean.TRUE.equals(loadedSent) ? current : requested;
        }
        if (!sameStock(current, loaded)) {
            throw new com.example.backend.exception.ConflictException("Tồn kho của \"" + label
                    + "\" đã thay đổi (hiện còn " + (current == null ? "không giới hạn" : current.stripTrailingZeros().toPlainString())
                    + ") kể từ khi bạn mở form. Vui lòng tải lại trang rồi nhập lại tồn kho.");
        }
        return requested;
    }

    private static boolean sameStock(java.math.BigDecimal a, java.math.BigDecimal b) {
        return a == null ? b == null : b != null && a.compareTo(b) == 0;
    }

    // Tồn kho: để trống (null) = không giới hạn, có nhập thì phải >= 0
    private static void validateStock(java.math.BigDecimal stock, String message) {
        if (stock != null && stock.signum() < 0) {
            throw new IllegalArgumentException(message);
        }
    }

    private static String normalizeName(String name) {
        return name == null ? "" : name.trim().replaceAll("\\s+", " ");
    }

    /** Trả về đúng chuỗi lưu trên giấy (so sánh bỏ khoảng trắng thừa, không phân biệt hoa thường) */
    private static String findScopeItem(VendorCertification cert, String requested) {
        if (requested == null) return null;
        String key = requested.trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
        return cert.getScopeItems().stream()
                .filter(s -> s.toLowerCase(Locale.ROOT).equals(key))
                .findFirst().orElse(null);
    }
}
