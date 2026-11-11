package com.example.backend.service;

import com.example.backend.dto.vendor.VendorRegisterRequest;
import com.example.backend.dto.vendor.VendorResponse;
import com.example.backend.dto.vendor.VendorUpdateRequest;
import com.example.backend.entity.Vendor;
import com.example.backend.enums.VendorStatus;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.mapper.VendorMapper;
import com.example.backend.repository.VendorRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class VendorService {

    private final VendorRepository vendorRepository;
    private final VendorMapper vendorMapper;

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

    // ===== Vendor tự quản lý hồ sơ =====

    @Transactional(readOnly = true)
    public VendorResponse getMyProfile(Long vendorId) {
        return vendorMapper.toResponse(getVendor(vendorId));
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

    // Nộp (hoặc nộp lại sau khi bị từ chối) hồ sơ mở gian hàng
    @Transactional
    public VendorResponse submitApplication(Long vendorId, VendorRegisterRequest request) {
        Vendor vendor = getVendor(vendorId);

        if (vendor.getStatus() == VendorStatus.APPROVED) {
            throw new IllegalStateException("Gian hàng đã được duyệt, không cần nộp lại hồ sơ");
        }
        if (vendor.getStatus() == VendorStatus.LOCKED) {
            throw new IllegalStateException("Gian hàng đã bị khóa, vui lòng liên hệ quản trị viên");
        }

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
        vendor.setAvatarUrl(request.getAvatarUrl());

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
        return vendors.stream().map(vendorMapper::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public VendorResponse getVendorForAdmin(Long vendorId) {
        return vendorMapper.toResponse(getVendor(vendorId));
    }

    @Transactional
    public VendorResponse approve(Long vendorId) {
        Vendor vendor = getVendor(vendorId);
        if (vendor.getStatus() != VendorStatus.PENDING_APPROVAL) {
            throw new IllegalStateException("Chỉ duyệt được hồ sơ đang chờ duyệt");
        }
        vendor.setStatus(VendorStatus.APPROVED);
        vendor.setRejectionReason(null);
        return vendorMapper.toResponse(vendorRepository.save(vendor));
    }

    @Transactional
    public VendorResponse reject(Long vendorId, String reason) {
        Vendor vendor = getVendor(vendorId);
        if (vendor.getStatus() != VendorStatus.PENDING_APPROVAL) {
            throw new IllegalStateException("Chỉ từ chối được hồ sơ đang chờ duyệt");
        }
        vendor.setStatus(VendorStatus.REJECTED);
        vendor.setRejectionReason(reason);
        return vendorMapper.toResponse(vendorRepository.save(vendor));
    }

    @Transactional
    public VendorResponse lock(Long vendorId) {
        Vendor vendor = getVendor(vendorId);
        if (vendor.getStatus() != VendorStatus.APPROVED) {
            throw new IllegalStateException("Chỉ khóa được gian hàng đang hoạt động");
        }
        vendor.setStatus(VendorStatus.LOCKED);
        return vendorMapper.toResponse(vendorRepository.save(vendor));
    }

    @Transactional
    public VendorResponse unlock(Long vendorId) {
        Vendor vendor = getVendor(vendorId);
        if (vendor.getStatus() != VendorStatus.LOCKED) {
            throw new IllegalStateException("Gian hàng này không bị khóa");
        }
        vendor.setStatus(VendorStatus.APPROVED);
        return vendorMapper.toResponse(vendorRepository.save(vendor));
    }
}
