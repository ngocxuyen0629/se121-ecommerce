package com.example.backend.service;

import com.example.backend.dto.user.ChangePasswordRequest;
import com.example.backend.dto.user.ChangePasswordResponse;
import com.example.backend.entity.RefreshToken;
import com.example.backend.entity.User;
import com.example.backend.enums.AuthProvider;
import com.example.backend.mapper.AddressMapper;
import com.example.backend.repository.AddressRepository;
import com.example.backend.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceChangePasswordTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private AddressRepository addressRepository;
    @Mock
    private AddressMapper addressMapper;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private RefreshTokenService refreshTokenService;

    @InjectMocks
    private UserService service;

    private static User localUser() {
        return User.builder().id(1L).email("u1@mail.com").password("$2a$hash-old")
                .authProvider(AuthProvider.LOCAL).build();
    }

    @Test
    void changeMyPassword_wrongCurrentPassword_rejectedAndNotSaved() {
        User user = localUser();
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("sai-mat-khau", "$2a$hash-old")).thenReturn(false);

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> service.changeMyPassword(1L, new ChangePasswordRequest("sai-mat-khau", "moi123456")));

        assertEquals("Mật khẩu hiện tại không chính xác", ex.getMessage());
        assertEquals("$2a$hash-old", user.getPassword());
        verify(passwordEncoder, never()).encode(anyString());
        verify(userRepository, never()).save(any());
        verify(refreshTokenService, never()).createRefreshToken(any());
    }

    @Test
    void changeMyPassword_sameAsCurrent_rejected() {
        User user = localUser();
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("cu123456", "$2a$hash-old")).thenReturn(true);

        assertThrows(IllegalArgumentException.class,
                () -> service.changeMyPassword(1L, new ChangePasswordRequest("cu123456", "cu123456")));

        verify(userRepository, never()).save(any());
    }

    @Test
    void changeMyPassword_success_encodesAndSavesNewPassword() {
        User user = localUser();
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("cu123456", "$2a$hash-old")).thenReturn(true);
        when(passwordEncoder.encode("moi123456")).thenReturn("$2a$hash-new");
        when(refreshTokenService.createRefreshToken(1L)).thenReturn(RefreshToken.builder().token("rt-new").build());

        service.changeMyPassword(1L, new ChangePasswordRequest("cu123456", "moi123456"));

        assertEquals("$2a$hash-new", user.getPassword());
        verify(userRepository).save(user);
    }

    @Test
    void changeMyPassword_success_rotatesRefreshTokenAndReturnsNewOne() {
        User user = localUser();
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("cu123456", "$2a$hash-old")).thenReturn(true);
        when(passwordEncoder.encode("moi123456")).thenReturn("$2a$hash-new");
        when(refreshTokenService.createRefreshToken(1L)).thenReturn(RefreshToken.builder().token("rt-new").build());

        ChangePasswordResponse response = service.changeMyPassword(1L, new ChangePasswordRequest("cu123456", "moi123456"));

        verify(refreshTokenService).createRefreshToken(1L);
        assertEquals("rt-new", response.getRefreshToken());
    }
}
