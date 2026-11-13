package com.example.backend.service;

import com.example.backend.config.CacheConfig;
import com.example.backend.dto.admin.AdminUserDtos.AdminUserResponse;
import com.example.backend.entity.Customer;
import com.example.backend.entity.User;
import com.example.backend.enums.AuthProvider;
import com.example.backend.enums.Role;
import com.example.backend.enums.UserStatus;
import com.example.backend.exception.ResourceNotFoundException;
import com.example.backend.repository.RefreshTokenRepository;
import com.example.backend.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminUserServiceTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private RefreshTokenRepository refreshTokenRepository;
    @Mock
    private CacheManager cacheManager;
    @Mock
    private Cache cache;

    @InjectMocks
    private AdminUserService service;

    private static List<Object[]> rows(Object[]... rows) {
        return new ArrayList<>(List.of(rows));
    }

    private static User user(long id, UserStatus status, Role... roles) {
        User u = User.builder().id(id).email("u" + id + "@mail.com").status(status)
                .authProvider(AuthProvider.LOCAL).roles(new java.util.HashSet<>(Set.of(roles))).build();
        return u;
    }

    @Test
    void getUsers_mergesRolesAndAggregatesWithoutPerUserQueries() {
        LocalDateTime t1 = LocalDateTime.of(2026, 11, 1, 10, 0);
        LocalDateTime t2 = LocalDateTime.of(2026, 10, 1, 10, 0);
        when(userRepository.findAdminUserRows()).thenReturn(rows(
                new Object[] { 2L, "vendor@mail.com", null, AuthProvider.GOOGLE, UserStatus.ACTIVE, t1, t1,
                        null, null, "Vườn Xanh", "Nguyễn Văn A", "v.png" },
                new Object[] { 1L, "khach@mail.com", "0900000000", AuthProvider.LOCAL, UserStatus.BANNED, t2, t2,
                        "Trần Thị B", "c.png", null, null, null }));
        when(userRepository.findAllUserRoles()).thenReturn(rows(
                new Object[] { 2L, Role.CUSTOMER }, new Object[] { 2L, Role.VENDOR },
                new Object[] { 1L, Role.CUSTOMER }));
        when(userRepository.countOrdersByCustomer()).thenReturn(rows(new Object[] { 1L, 3L }));
        when(userRepository.sumDeliveredSpentByCustomer()).thenReturn(rows(new Object[] { 1L, new BigDecimal("250000") }));

        List<AdminUserResponse> users = service.getUsers();

        assertEquals(2, users.size());
        AdminUserResponse vendor = users.get(0);
        assertEquals(2L, vendor.getId());
        assertEquals(List.of(Role.VENDOR, Role.CUSTOMER), vendor.getRoles());
        assertEquals(Role.VENDOR, vendor.getPrimaryRole());
        // Không có hồ sơ khách -> lấy tên người đại diện, avatar nhà vườn
        assertEquals("Nguyễn Văn A", vendor.getFullName());
        assertEquals("v.png", vendor.getAvatarUrl());
        assertEquals("Vườn Xanh", vendor.getVendorName());
        assertEquals(0L, vendor.getOrdersCount());
        assertEquals(BigDecimal.ZERO, vendor.getTotalSpent());

        AdminUserResponse customer = users.get(1);
        assertEquals("Trần Thị B", customer.getFullName());
        assertEquals("0900000000", customer.getPhoneNumber());
        assertEquals(UserStatus.BANNED, customer.getStatus());
        assertEquals(3L, customer.getOrdersCount());
        assertEquals(new BigDecimal("250000"), customer.getTotalSpent());
        verify(userRepository, never()).findById(any());
    }

    @Test
    void updateStatus_lockRevokesRefreshTokenAndEvictsCache() {
        User target = user(5L, UserStatus.ACTIVE, Role.CUSTOMER);
        target.setCustomer(Customer.builder().id(5L).name("Khách").build());
        when(userRepository.findById(5L)).thenReturn(Optional.of(target));
        when(userRepository.save(target)).thenReturn(target);
        when(cacheManager.getCache(CacheConfig.USER_DETAILS)).thenReturn(cache);
        when(userRepository.countOrdersOfCustomer(5L)).thenReturn(2L);
        when(userRepository.sumDeliveredSpentOfCustomer(5L)).thenReturn(new BigDecimal("100000"));

        AdminUserResponse res = service.updateStatus(5L, UserStatus.BANNED, 1L);

        assertEquals(UserStatus.BANNED, target.getStatus());
        assertEquals(UserStatus.BANNED, res.getStatus());
        assertEquals("Khách", res.getFullName());
        assertEquals(2L, res.getOrdersCount());
        assertEquals(new BigDecimal("100000"), res.getTotalSpent());
        verify(refreshTokenRepository).deleteByUser(target);
        verify(cache).evict("u5@mail.com");
    }

    @Test
    void updateStatus_unlockDoesNotRevokeTokens() {
        User target = user(5L, UserStatus.BANNED, Role.CUSTOMER, Role.VENDOR);
        when(userRepository.findById(5L)).thenReturn(Optional.of(target));
        when(userRepository.save(target)).thenReturn(target);
        when(cacheManager.getCache(CacheConfig.USER_DETAILS)).thenReturn(cache);

        AdminUserResponse res = service.updateStatus(5L, UserStatus.ACTIVE, 1L);

        assertEquals(UserStatus.ACTIVE, res.getStatus());
        assertEquals(List.of(Role.VENDOR, Role.CUSTOMER), res.getRoles());
        assertEquals(BigDecimal.ZERO, res.getTotalSpent());
        verify(refreshTokenRepository, never()).deleteByUser(any());
    }

    @Test
    void updateStatus_cannotLockSelf() {
        User self = user(1L, UserStatus.ACTIVE, Role.CUSTOMER);
        when(userRepository.findById(1L)).thenReturn(Optional.of(self));

        IllegalStateException ex = assertThrows(IllegalStateException.class,
                () -> service.updateStatus(1L, UserStatus.BANNED, 1L));
        assertTrue(ex.getMessage().contains("chính mình"));
        verify(userRepository, never()).save(any());
    }

    @Test
    void updateStatus_cannotLockOtherAdmin() {
        // Tài khoản đa vai trò có ADMIN vẫn được bảo vệ
        User other = user(2L, UserStatus.ACTIVE, Role.ADMIN, Role.CUSTOMER);
        when(userRepository.findById(2L)).thenReturn(Optional.of(other));

        IllegalStateException ex = assertThrows(IllegalStateException.class,
                () -> service.updateStatus(2L, UserStatus.BANNED, 1L));
        assertTrue(ex.getMessage().contains("quản trị viên"));
        assertEquals(UserStatus.ACTIVE, other.getStatus());
        verify(refreshTokenRepository, never()).deleteByUser(any());
    }

    @Test
    void updateStatus_rejectsUnsupportedStatus() {
        assertThrows(IllegalArgumentException.class, () -> service.updateStatus(5L, UserStatus.PENDING, 1L));
        verify(userRepository, never()).findById(any());
    }

    @Test
    void updateStatus_userNotFound() {
        when(userRepository.findById(99L)).thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class, () -> service.updateStatus(99L, UserStatus.BANNED, 1L));
    }
}
