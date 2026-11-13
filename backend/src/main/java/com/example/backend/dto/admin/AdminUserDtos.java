package com.example.backend.dto.admin;

import com.example.backend.enums.AuthProvider;
import com.example.backend.enums.Role;
import com.example.backend.enums.UserStatus;
import jakarta.validation.constraints.NotNull;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Quản lý người dùng của admin (tab "Người dùng & Đánh giá").
 * totalSpent dùng cùng định nghĩa doanh thu với trang tổng quan: tiền hàng − voucher của các đơn con DELIVERED,
 * không gồm phí vận chuyển. ordersCount = số đơn (đơn cha) khách đã đặt, mọi trạng thái.
 */
public final class AdminUserDtos {

    private AdminUserDtos() {
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class AdminUserResponse {
        private Long id;
        private String email;
        private String phoneNumber;
        // Tên khách hàng; tài khoản chỉ có hồ sơ nhà vườn thì lấy tên người đại diện / tên gian hàng
        private String fullName;
        private String avatarUrl;
        // Tên gian hàng nếu tài khoản có hồ sơ nhà vườn
        private String vendorName;
        private AuthProvider authProvider;
        // Mọi vai trò của tài khoản, sắp theo độ ưu tiên ADMIN > VENDOR > CUSTOMER
        private List<Role> roles;
        // Vai trò chính (phần tử đầu của roles)
        private Role primaryRole;
        private UserStatus status;
        private LocalDateTime createdAt;
        private LocalDateTime updatedAt;
        private long ordersCount;
        private BigDecimal totalSpent;
    }

    // Body PATCH /admin/users/{id}/status: chỉ nhận ACTIVE (mở khóa) hoặc BANNED (khóa)
    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class UpdateUserStatusRequest {
        @NotNull(message = "Trạng thái không được để trống")
        private UserStatus status;
    }
}
