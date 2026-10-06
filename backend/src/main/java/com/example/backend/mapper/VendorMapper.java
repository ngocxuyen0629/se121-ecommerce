package com.example.backend.mapper;

import com.example.backend.dto.vendor.VendorRegisterRequest;
import com.example.backend.dto.vendor.VendorResponse;
import com.example.backend.entity.User;
import com.example.backend.entity.Vendor;
import com.example.backend.enums.VendorStatus;
import org.springframework.stereotype.Component;

@Component
public class VendorMapper {

    public Vendor toEntity(VendorRegisterRequest request, User user) {
        if (request == null)
            return null;

        return Vendor.builder()
                .user(user)
                .representativeName(request.getRepresentativeName())
                .phoneNumber(request.getPhoneNumber())
                .businessType(request.getBusinessType())
                .name(request.getName())
                .province(request.getProvince())
                .district(request.getDistrict())
                .ward(request.getWard())
                .address(request.getAddress())
                .latitude(request.getLatitude())
                .longitude(request.getLongitude())
                .businessLicenseUrl(request.getBusinessLicenseUrl())
                .idCardFrontUrl(request.getIdCardFrontUrl())
                .idCardBackUrl(request.getIdCardBackUrl())
                .landUseCertUrl(request.getLandUseCertUrl())
                .description(request.getDescription())
                .avatarUrl(request.getAvatarUrl())
                .status(VendorStatus.PENDING_APPROVAL)
                .build();
    }

    public VendorResponse toResponse(Vendor vendor) {
        if (vendor == null)
            return null;

        return VendorResponse.builder()
                .id(vendor.getId())
                .email(vendor.getUser() != null ? vendor.getUser().getEmail() : null)
                .representativeName(vendor.getRepresentativeName())
                .phoneNumber(vendor.getPhoneNumber())
                .businessType(vendor.getBusinessType())
                .name(vendor.getName())
                .province(vendor.getProvince())
                .district(vendor.getDistrict())
                .ward(vendor.getWard())
                .address(vendor.getAddress())
                .latitude(vendor.getLatitude())
                .longitude(vendor.getLongitude())
                .businessLicenseUrl(vendor.getBusinessLicenseUrl())
                .idCardFrontUrl(vendor.getIdCardFrontUrl())
                .idCardBackUrl(vendor.getIdCardBackUrl())
                .landUseCertUrl(vendor.getLandUseCertUrl())
                .description(vendor.getDescription())
                .avatarUrl(vendor.getAvatarUrl())
                .status(vendor.getStatus())
                .rejectionReason(vendor.getRejectionReason())
                .createdAt(vendor.getCreatedAt())
                .build();
    }
}
