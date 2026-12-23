package com.example.backend.service;

import com.example.backend.dto.auth.LoginRequest;
import com.example.backend.dto.auth.RefreshTokenRequest;
import com.example.backend.dto.user.UserRegisterRequest;
import com.example.backend.dto.auth.AuthResponse;
import com.example.backend.entity.Customer;
import com.example.backend.entity.RefreshToken;
import com.example.backend.entity.User;
import com.example.backend.entity.Vendor;
import com.example.backend.enums.AuthProvider;
import com.example.backend.enums.Role;
import com.example.backend.enums.UserStatus;
import com.example.backend.repository.UserRepository;
import com.example.backend.security.JwtUtils;
import com.example.backend.service.AuthService;
import lombok.RequiredArgsConstructor;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtils jwtUtils;
    private final RefreshTokenService refreshTokenService;
    private final LoginAttemptService loginAttemptService;

    @Transactional
    public AuthResponse register(UserRegisterRequest request) {
        // Email lưu ở dạng chữ thường, không phân biệt hoa/thường khi kiểm tra trùng
        String email = request.getEmail().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new IllegalArgumentException("Email này đã được sử dụng!");
        }

        // Đăng ký công khai chỉ được tạo khách hàng hoặc nhà vườn; ADMIN chỉ do hệ thống/seed tạo (chống tự leo thang đặc quyền)
        Role requested = request.getRole() != null ? request.getRole() : Role.CUSTOMER;
        if (requested != Role.CUSTOMER && requested != Role.VENDOR) {
            throw new AccessDeniedException("Không được phép đăng ký tài khoản với vai trò này");
        }

        // 1. Tạo User với mật khẩu đã mã hóa BCrypt
        User user = User.builder()
                .email(email)
                .password(passwordEncoder.encode(request.getPassword()))
                .phoneNumber(request.getPhoneNumber())
                .authProvider(AuthProvider.LOCAL)
                .status(UserStatus.ACTIVE)
                .build();

        // 2. Ai cũng là khách mua hàng: luôn có role CUSTOMER + hồ sơ Customer
        user.addRole(Role.CUSTOMER);
        Customer customer = Customer.builder()
                .user(user)
                .name(request.getFullName())
                .build();
        user.setCustomer(customer);

        // Đăng ký nhà vườn: có thêm role VENDOR + hồ sơ Vendor
        if (requested == Role.VENDOR) {
            user.addRole(Role.VENDOR);
            Vendor vendor = Vendor.builder()
                    .user(user)
                    .name(request.getFullName())
                    .phoneNumber(request.getPhoneNumber())
                    .build();
            user.setVendor(vendor);
        }

        User savedUser = userRepository.save(user);

        // 3. Tạo Token và trả về thông tin đăng nhập thành công
        String accessToken = jwtUtils.generateToken(user);
        RefreshToken refreshToken = refreshTokenService.createRefreshToken(user.getId());
        return AuthResponse.builder()
                .accessToken(accessToken)
                .refreshToken(refreshToken.getToken())
                .userId(savedUser.getId())
                .email(user.getEmail())
                .fullName(request.getFullName())
                .role(user.getPrimaryRole())
                .roles(user.getRoles())
                .build();
    }

    public AuthResponse login(LoginRequest request) {
        // Chặn trước khi đụng tới DB/băm mật khẩu nếu email này đã sai quá nhiều lần
        loginAttemptService.checkAllowed(request.getEmail());

        User user = findByLoginEmail(request.getEmail().trim());
        // Email không tồn tại và sai mật khẩu cùng một lỗi (401) + cùng thông điệp để không lộ email nào đã đăng ký
        if (user == null || !passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            loginAttemptService.recordFailure(request.getEmail());
            throw new BadCredentialsException("Tài khoản hoặc mật khẩu không chính xác");
        }
        loginAttemptService.recordSuccess(request.getEmail());

        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new IllegalStateException("Tài khoản của bạn đã bị khóa hoặc chưa được kích hoạt");
        }

        String fullName = "";
        if (user.getCustomer() != null) {
            fullName = user.getCustomer().getName();
        } else if (user.getVendor() != null) {
            fullName = user.getVendor().getName();
        }

        String accessToken = jwtUtils.generateToken(user);
        RefreshToken refreshToken = refreshTokenService.createRefreshToken(user.getId());
        return AuthResponse.builder()
                .accessToken(accessToken)
                .refreshToken(refreshToken.getToken())
                .userId(user.getId())
                .email(user.getEmail())
                .fullName(fullName)
                .role(user.getPrimaryRole())
                .roles(user.getRoles())
                .build();
    }

    // Ưu tiên khớp chính xác; không có thì tìm không phân biệt hoa/thường và chỉ nhận khi có đúng 1 tài khoản
    private User findByLoginEmail(String email) {
        return userRepository.findByEmail(email).orElseGet(() -> {
            List<User> matches = userRepository.findAllByEmailIgnoreCase(email);
            return matches.size() == 1 ? matches.get(0) : null;
        });
    }

    public AuthResponse refreshToken(RefreshTokenRequest request) {
        return refreshTokenService.findByToken(request.getRefreshToken())
                .map(refreshTokenService::verifyExpiration)
                .map(RefreshToken::getUser)
                .map(user -> {
                    // Tài khoản bị khóa / chưa kích hoạt không được cấp access token mới
                    if (user.getStatus() != UserStatus.ACTIVE) {
                        throw new IllegalStateException("Tài khoản của bạn đã bị khóa hoặc chưa được kích hoạt");
                    }
                    String newAccessToken = jwtUtils.generateToken(user);
                    return AuthResponse.builder()
                            .accessToken(newAccessToken)
                            .refreshToken(request.getRefreshToken())
                            .userId(user.getId())
                            .email(user.getEmail())
                            .role(user.getPrimaryRole())
                            .roles(user.getRoles())
                            .build();
                })
                .orElseThrow(() -> new IllegalArgumentException("Refresh token không tồn tại trong hệ thống!"));
    }

    // Đăng xuất: thu hồi refresh token để không thể dùng nó cấp access token mới nữa
    @Transactional
    public void logout(RefreshTokenRequest request) {
        refreshTokenService.findByToken(request.getRefreshToken())
                .ifPresent(t -> refreshTokenService.deleteByUserId(t.getUser().getId()));
    }
}
