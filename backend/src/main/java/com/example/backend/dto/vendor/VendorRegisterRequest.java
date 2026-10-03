package com.example.backend.dto.vendor;

import com.example.backend.enums.BusinessType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.*;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VendorRegisterRequest {

    @NotBlank(message = "Tên người đại diện không được để trống")
    private String representativeName;

    @NotBlank(message = "Số điện thoại liên hệ không được để trống")
    private String phoneNumber;

    @NotNull(message = "Vui lòng chọn loại hình tổ chức")
    private BusinessType businessType;

    @NotBlank(message = "Tên nhà vườn / thương hiệu không được để trống")
    private String name;

    @NotBlank(message = "Tỉnh/Thành phố không được để trống")
    private String province;

    @NotBlank(message = "Quận/Huyện không được để trống")
    private String district;

    @NotBlank(message = "Phường/Xã không được để trống")
    private String ward;

    @NotBlank(message = "Địa chỉ chi tiết không được để trống")
    private String address;

    private BigDecimal latitude;
    private BigDecimal longitude;

    private String businessLicenseUrl;
    private String idCardFrontUrl;
    private String idCardBackUrl;
    private String landUseCertUrl;

    private String description;
    private String avatarUrl;
}
