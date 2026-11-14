package com.example.backend.dto.vendor;

import com.example.backend.enums.BusinessType;
import com.example.backend.enums.VendorStatus;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VendorResponse {
    private Long id;
    private String email;
    private String representativeName;
    private String phoneNumber;
    private BusinessType businessType;
    private String name;
    private String province;
    private String district;
    private String ward;
    private String address;
    private BigDecimal latitude;
    private BigDecimal longitude;
    private String businessLicenseUrl;
    private String idCardFrontUrl;
    private String idCardBackUrl;
    private String landUseCertUrl;
    private String description;
    private String avatarUrl;
    private VendorStatus status;
    private String rejectionReason;
    private LocalDateTime createdAt;
    // Số đơn con còn đang xử lý (chỉ điền ở API admin; null ở các API khác)
    private Long openOrderCount;
}
