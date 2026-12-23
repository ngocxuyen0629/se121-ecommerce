package com.example.backend.service;

import com.example.backend.dto.address.AddressResponse;
import com.example.backend.dto.user.ChangePasswordRequest;
import com.example.backend.dto.user.ChangePasswordResponse;
import com.example.backend.dto.user.UpdateProfileRequest;
import com.example.backend.dto.user.UserProfileResponse;
import com.example.backend.entity.Customer;
import com.example.backend.entity.User;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.mapper.AddressMapper;
import com.example.backend.repository.AddressRepository;
import com.example.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class UserService {

    private final UserRepository userRepository;
    private final AddressRepository addressRepository;
    private final AddressMapper addressMapper;
    private final PasswordEncoder passwordEncoder;
    private final RefreshTokenService refreshTokenService;

    @Transactional(readOnly = true)
    public UserProfileResponse getMyProfile(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng với id: " + userId));

        Customer customer = user.getCustomer();

        List<AddressResponse> addressResponses = addressRepository.findByCustomerId(userId).stream()
                .map(addressMapper::toResponse)
                .collect(Collectors.toList());

        return UserProfileResponse.builder()
                .id(user.getId())
                .email(user.getEmail())
                .phoneNumber(user.getPhoneNumber())
                .role(user.getPrimaryRole())
                .roles(user.getRoles())
                .status(user.getStatus())
                .authProvider(user.getAuthProvider())
                .createdAt(user.getCreatedAt())
                .updatedAt(user.getUpdatedAt())
                .name(customer != null && customer.getName() != null ? customer.getName() : user.getEmail())
                .avatarUrl(customer != null ? customer.getAvatarUrl() : null)
                .dateOfBirth(customer != null ? customer.getDateOfBirth() : null)
                .gender(customer != null ? customer.getGender() : null)
                .loyaltyPoints(customer != null && customer.getLoyaltyPoints() != null ? customer.getLoyaltyPoints() : 0)
                .tier(customer != null ? customer.getTier() : null)
                .totalSpent(customer != null ? customer.getTotalSpent() : null)
                .addresses(addressResponses)
                .build();
    }

    @Transactional
    public UserProfileResponse updateMyProfile(Long userId, UpdateProfileRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng với id: " + userId));

        if (request.getPhoneNumber() != null && !request.getPhoneNumber().isBlank()) {
            user.setPhoneNumber(request.getPhoneNumber().trim());
        }

        Customer customer = user.getCustomer();
        if (customer == null) {
            customer = Customer.builder()
                    .user(user)
                    .name(request.getName() != null ? request.getName() : user.getEmail())
                    .build();
            user.setCustomer(customer);
        }

        if (request.getName() != null && !request.getName().isBlank()) {
            customer.setName(request.getName().trim());
        }
        if (request.getAvatarUrl() != null) {
            customer.setAvatarUrl(request.getAvatarUrl().trim());
        }
        if (request.getDateOfBirth() != null) {
            customer.setDateOfBirth(request.getDateOfBirth());
        }
        if (request.getGender() != null) {
            customer.setGender(request.getGender());
        }

        userRepository.save(user);

        return getMyProfile(userId);
    }

    // Đổi mật khẩu thu hồi refresh token cũ (các thiết bị khác phải đăng nhập lại) và trả token mới cho thiết bị hiện tại
    @Transactional
    public ChangePasswordResponse changeMyPassword(Long userId, ChangePasswordRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng với id: " + userId));

        // Tài khoản đăng nhập bằng Google/Facebook không có mật khẩu cục bộ
        if (user.getPassword() == null || user.getPassword().isBlank()) {
            throw new IllegalArgumentException("Tài khoản đăng nhập bằng mạng xã hội không thể đổi mật khẩu");
        }
        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPassword())) {
            throw new IllegalArgumentException("Mật khẩu hiện tại không chính xác");
        }
        if (request.getNewPassword().equals(request.getCurrentPassword())) {
            throw new IllegalArgumentException("Mật khẩu mới phải khác mật khẩu hiện tại");
        }

        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);
        return new ChangePasswordResponse(refreshTokenService.createRefreshToken(userId).getToken());
    }
}
