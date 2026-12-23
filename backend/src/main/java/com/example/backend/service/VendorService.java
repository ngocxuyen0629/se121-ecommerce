package com.example.backend.service;

import com.example.backend.config.EvictPublicCaches;
import com.example.backend.dto.vendor.VendorRegisterRequest;
import com.example.backend.dto.vendor.VendorResponse;
import com.example.backend.dto.vendor.VendorUpdateRequest;
import com.example.backend.entity.User;
import com.example.backend.entity.Vendor;
import com.example.backend.enums.OrderStatus;
import com.example.backend.enums.Role;
import com.example.backend.enums.UploadType;
import com.example.backend.enums.VendorStatus;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.mapper.VendorMapper;
import com.example.backend.repository.UserRepository;
import com.example.backend.repository.VendorOrderRepository;
import com.example.backend.repository.VendorRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class VendorService {

    private final VendorRepository vendorRepository;
    private final UserRepository userRepository;
    private final VendorMapper vendorMapper;
    private final CloudinaryService cloudinaryService;
    private final VendorOrderRepository vendorOrderRepository;

    // Trạng thái đơn con còn đang xử lý: khóa gian hàng thì nhà vườn không xử lý tiếp được, admin phải xử lý thay
    static final Set<OrderStatus> OPEN_ORDER_STATUSES = Set.of(
            OrderStatus.PENDING, OrderStatus.CONFIRMED, OrderStatus.PROCESSING, OrderStatus.SHIPPING);

    // ===== Dùng chung =====

    public Vendor getVendor(Long vendorId) {
        return vendorRepository.findById(vendorId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy nhà vườn"));
    }

    // Gọi ở đầu các API nghiệp vụ của vendor (sản phẩm, lô hàng, đơn hàng...)
    public Vendor getApprovedVendor(Long vendorId) {
        Vendor vendor = getVendor(vendorId);
        if (vendor.getStatus() != VendorStatus.APPROVED) {
            throw new IllegalStateException("Gian hàng chưa được duyệt hoặc đã bị khóa");
        }
        return vendor;
    }

    // ===== Hồ sơ của tôi (customer chưa có gian hàng cũng gọi được) =====

    // Trả về null nếu tài khoản chưa từng nộp hồ sơ
    @Transactional(readOnly = true)
    public VendorResponse getMyProfile(Long userId) {
        return vendorRepository.findById(userId)
                .map(vendorMapper::toResponse)
                .orElse(null);
    }

    @Transactional
    public VendorResponse updateMyProfile(Long vendorId, VendorUpdateRequest request) {
        Vendor vendor = getVendor(vendorId);

        vendor.setName(request.getName());
        vendor.setDescription(request.getDescription());
        vendor.setAddress(request.getAddress());
        vendor.setAvatarUrl(request.getAvatarUrl());

        return vendorMapper.toResponse(vendorRepository.save(vendor));
    }

    // Nộp lần đầu / nộp lại hồ sơ mở gian hàng
    @Transactional
    public VendorResponse submitApplication(Long userId, VendorRegisterRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản"));

        Vendor vendor = vendorRepository.findById(userId).orElse(null);
        if (vendor == null) {
            vendor = Vendor.builder().user(user).build();
        } else if (vendor.getStatus() == VendorStatus.APPROVED) {
            throw new IllegalStateException("Gian hàng đã được duyệt, không cần nộp lại hồ sơ");
        } else if (vendor.getStatus() == VendorStatus.LOCKED) {
            throw new IllegalStateException("Gian hàng đã bị khóa, vui lòng liên hệ quản trị viên");
        }

        // Giấy tờ phải là file đã upload lên Cloudinary của hệ thống
        validateDocumentUrl(request.getBusinessLicenseUrl());
        validateDocumentUrl(request.getIdCardFrontUrl());
        validateDocumentUrl(request.getIdCardBackUrl());
        validateDocumentUrl(request.getLandUseCertUrl());

        vendor.setRepresentativeName(request.getRepresentativeName());
        vendor.setPhoneNumber(request.getPhoneNumber());
        vendor.setBusinessType(request.getBusinessType());
        vendor.setName(request.getName());
        vendor.setProvince(request.getProvince());
        vendor.setDistrict(request.getDistrict());
        vendor.setWard(request.getWard());
        vendor.setAddress(request.getAddress());
        vendor.setLatitude(request.getLatitude());
        vendor.setLongitude(request.getLongitude());
        vendor.setBusinessLicenseUrl(request.getBusinessLicenseUrl());
        vendor.setIdCardFrontUrl(request.getIdCardFrontUrl());
        vendor.setIdCardBackUrl(request.getIdCardBackUrl());
        vendor.setLandUseCertUrl(request.getLandUseCertUrl());
        vendor.setDescription(request.getDescription());
        if (request.getAvatarUrl() != null) {
            vendor.setAvatarUrl(request.getAvatarUrl());
        }

        vendor.setStatus(VendorStatus.PENDING_APPROVAL);
        vendor.setRejectionReason(null);
        return vendorMapper.toResponse(vendorRepository.save(vendor));
    }

    // ===== Admin quản lý nhà vườn =====

    @Transactional(readOnly = true)
    public List<VendorResponse> getVendorsForAdmin(VendorStatus status) {
        List<Vendor> vendors = status == null
                ? vendorRepository.findAllByOrderByCreatedAtDesc()
                : vendorRepository.findByStatusOrderByCreatedAtDesc(status);
        if (vendors.isEmpty()) {
            return List.of();
        }

        // Đếm đơn đang xử lý của cả danh sách bằng một truy vấn gom nhóm
        Map<Long, Long> openCounts = new HashMap<>();
        for (Object[] row : vendorOrderRepository.countByVendorIdsAndStatusIn(
                vendors.stream().map(Vendor::getId).toList(), OPEN_ORDER_STATUSES)) {
            openCounts.put((Long) row[0], ((Number) row[1]).longValue());
        }
        return vendors.stream().map(v -> {
            VendorResponse response = vendorMapper.toResponse(v);
            response.setOpenOrderCount(openCounts.getOrDefault(v.getId(), 0L));
            return response;
        }).toList();
    }

    @Transactional(readOnly = true)
    public VendorResponse getVendorForAdmin(Long vendorId) {
        return toAdminResponse(getVendor(vendorId));
    }

    // Response cho admin: kèm số đơn đang xử lý
    private VendorResponse toAdminResponse(Vendor vendor) {
        VendorResponse response = vendorMapper.toResponse(vendor);
        response.setOpenOrderCount(vendorOrderRepository.countByVendorIdAndStatusIn(vendor.getId(), OPEN_ORDER_STATUSES));
        return response;
    }

    @Transactional
    @EvictPublicCaches
    public VendorResponse approve(Long vendorId) {
        Vendor vendor = getVendor(vendorId);
        if (vendor.getStatus() != VendorStatus.PENDING_APPROVAL) {
            throw new IllegalStateException("Chỉ duyệt được hồ sơ đang chờ duyệt");
        }
        vendor.setStatus(VendorStatus.APPROVED);
        vendor.setRejectionReason(null);

        // Thêm role VENDOR, giữ nguyên CUSTOMER để vẫn mua hàng bình thường
        User user = vendor.getUser();
        user.addRole(Role.VENDOR);
        return toAdminResponse(vendorRepository.save(vendor));
    }

    @Transactional
    @EvictPublicCaches
    public VendorResponse reject(Long vendorId, String reason) {
        Vendor vendor = getVendor(vendorId);
        if (vendor.getStatus() != VendorStatus.PENDING_APPROVAL) {
            throw new IllegalStateException("Chỉ từ chối được hồ sơ đang chờ duyệt");
        }
        vendor.setStatus(VendorStatus.REJECTED);
        vendor.setRejectionReason(reason);
        return toAdminResponse(vendorRepository.save(vendor));
    }

    @Transactional
    @EvictPublicCaches
    public VendorResponse lock(Long vendorId) {
        Vendor vendor = getVendor(vendorId);
        if (vendor.getStatus() != VendorStatus.APPROVED) {
            throw new IllegalStateException("Chỉ khóa được gian hàng đang hoạt động");
        }
        vendor.setStatus(VendorStatus.LOCKED);
        return toAdminResponse(vendorRepository.save(vendor));
    }

    @Transactional
    @EvictPublicCaches
    public VendorResponse unlock(Long vendorId) {
        Vendor vendor = getVendor(vendorId);
        if (vendor.getStatus() != VendorStatus.LOCKED) {
            throw new IllegalStateException("Gian hàng này không bị khóa");
        }
        vendor.setStatus(VendorStatus.APPROVED);
        return toAdminResponse(vendorRepository.save(vendor));
    }

    private void validateDocumentUrl(String url) {
        if (url != null && !url.isBlank() && !cloudinaryService.isValidUrl(url, UploadType.VENDOR_DOCUMENT)) {
            throw new IllegalArgumentException("Đường dẫn tài liệu không hợp lệ");
        }
    }
}
