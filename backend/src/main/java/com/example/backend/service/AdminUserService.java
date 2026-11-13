package com.example.backend.service;

import com.example.backend.config.CacheConfig;
import com.example.backend.dto.admin.AdminUserDtos.AdminUserResponse;
import com.example.backend.entity.Customer;
import com.example.backend.entity.User;
import com.example.backend.entity.Vendor;
import com.example.backend.enums.AuthProvider;
import com.example.backend.enums.Role;
import com.example.backend.enums.UserStatus;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.RefreshTokenRepository;
import com.example.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Quản lý người dùng cho admin: danh sách tài khoản kèm thống kê mua hàng và khóa / mở khóa.
 *
 * Định nghĩa số liệu:
 * - ordersCount = số đơn của khách (đơn cha) ở mọi trạng thái — phản ánh mức độ hoạt động.
 * - totalSpent = tiền hàng − voucher của các đơn con DELIVERED, không gồm phí vận chuyển. Đây đúng là định nghĩa
 *   doanh thu của AdminDashboardService, nên tổng chi tiêu của mọi khách khớp với doanh thu toàn sàn.
 *   (Customer.totalSpent trong DB không được cập nhật khi giao hàng nên không dùng.)
 *
 * Khóa tài khoản = status BANNED: không đăng nhập, không làm mới token được (AuthService), access token đang có
 * bị từ chối ở JwtAuthenticationFilter; refresh token bị thu hồi và cache UserDetails bị xóa ngay khi khóa.
 */
@Service
@RequiredArgsConstructor
public class AdminUserService {

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final CacheManager cacheManager;

    @Transactional(readOnly = true)
    public List<AdminUserResponse> getUsers() {
        Map<Long, Set<Role>> roles = new HashMap<>();
        for (Object[] row : userRepository.findAllUserRoles()) {
            roles.computeIfAbsent(toLong(row[0]), k -> EnumSet.noneOf(Role.class)).add((Role) row[1]);
        }
        Map<Long, Long> orders = new HashMap<>();
        for (Object[] row : userRepository.countOrdersByCustomer()) {
            orders.put(toLong(row[0]), toLong(row[1]));
        }
        Map<Long, BigDecimal> spent = new HashMap<>();
        for (Object[] row : userRepository.sumDeliveredSpentByCustomer()) {
            spent.put(toLong(row[0]), toDecimal(row[1]));
        }

        List<Object[]> rows = userRepository.findAdminUserRows();
        List<AdminUserResponse> result = new ArrayList<>(rows.size());
        for (Object[] r : rows) {
            Long id = toLong(r[0]);
            String customerName = (String) r[7];
            String customerAvatar = (String) r[8];
            String vendorName = (String) r[9];
            String representative = (String) r[10];
            String vendorAvatar = (String) r[11];
            List<Role> userRoles = sortedRoles(roles.getOrDefault(id, Set.of()));
            result.add(AdminUserResponse.builder()
                    .id(id)
                    .email((String) r[1])
                    .phoneNumber((String) r[2])
                    .authProvider((AuthProvider) r[3])
                    .status((UserStatus) r[4])
                    .createdAt((LocalDateTime) r[5])
                    .updatedAt((LocalDateTime) r[6])
                    .fullName(firstNonBlank(customerName, representative, vendorName))
                    .avatarUrl(firstNonBlank(customerAvatar, vendorAvatar))
                    .vendorName(vendorName)
                    .roles(userRoles)
                    .primaryRole(userRoles.isEmpty() ? Role.CUSTOMER : userRoles.get(0))
                    .ordersCount(orders.getOrDefault(id, 0L))
                    .totalSpent(spent.getOrDefault(id, BigDecimal.ZERO))
                    .build());
        }
        return result;
    }

    /**
     * Khóa (BANNED) / mở khóa (ACTIVE) tài khoản. Không được tự khóa mình và không được khóa / mở khóa admin khác.
     */
    @Transactional
    public AdminUserResponse updateStatus(Long userId, UserStatus status, Long currentAdminId) {
        if (status != UserStatus.ACTIVE && status != UserStatus.BANNED) {
            throw new IllegalArgumentException("Trạng thái không hợp lệ, chỉ được chọn ACTIVE (mở khóa) hoặc BANNED (khóa)");
        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng id: " + userId));
        if (user.getId().equals(currentAdminId)) {
            throw new IllegalStateException("Bạn không thể thay đổi trạng thái tài khoản của chính mình");
        }
        if (user.hasRole(Role.ADMIN)) {
            throw new IllegalStateException("Không thể khóa hoặc mở khóa tài khoản quản trị viên");
        }

        if (user.getStatus() != status) {
            user.setStatus(status);
            user = userRepository.save(user);
        }
        if (status == UserStatus.BANNED) {
            // Thu hồi phiên: không làm mới access token được nữa
            refreshTokenRepository.deleteByUser(user);
        }
        // Xóa UserDetails đã cache để JwtAuthenticationFilter thấy trạng thái mới ngay
        Cache cache = cacheManager.getCache(CacheConfig.USER_DETAILS);
        if (cache != null && user.getEmail() != null) {
            cache.evict(user.getEmail());
        }
        return toResponse(user);
    }

    // Phản hồi cho một tài khoản sau khi đổi trạng thái (một tài khoản nên đọc trực tiếp từ entity)
    private AdminUserResponse toResponse(User user) {
        Customer customer = user.getCustomer();
        Vendor vendor = user.getVendor();
        List<Role> userRoles = sortedRoles(user.getRoles());
        BigDecimal spent = userRepository.sumDeliveredSpentOfCustomer(user.getId());
        return AdminUserResponse.builder()
                .id(user.getId())
                .email(user.getEmail())
                .phoneNumber(user.getPhoneNumber())
                .authProvider(user.getAuthProvider())
                .status(user.getStatus())
                .createdAt(user.getCreatedAt())
                .updatedAt(user.getUpdatedAt())
                .fullName(firstNonBlank(customer == null ? null : customer.getName(),
                        vendor == null ? null : vendor.getRepresentativeName(),
                        vendor == null ? null : vendor.getName()))
                .avatarUrl(firstNonBlank(customer == null ? null : customer.getAvatarUrl(),
                        vendor == null ? null : vendor.getAvatarUrl()))
                .vendorName(vendor == null ? null : vendor.getName())
                .roles(userRoles)
                .primaryRole(userRoles.isEmpty() ? Role.CUSTOMER : userRoles.get(0))
                .ordersCount(userRepository.countOrdersOfCustomer(user.getId()))
                .totalSpent(spent == null ? BigDecimal.ZERO : spent)
                .build();
    }

    private static List<Role> sortedRoles(Set<Role> roles) {
        return roles.stream().sorted(Comparator.comparingInt(Role::ordinal)).toList();
    }

    private static String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) {
                return v;
            }
        }
        return null;
    }

    private static long toLong(Object o) {
        return o == null ? 0L : ((Number) o).longValue();
    }

    private static BigDecimal toDecimal(Object o) {
        if (o == null) {
            return BigDecimal.ZERO;
        }
        if (o instanceof BigDecimal b) {
            return b;
        }
        if (o instanceof Long || o instanceof Integer) {
            return BigDecimal.valueOf(((Number) o).longValue());
        }
        return new BigDecimal(o.toString());
    }
}
