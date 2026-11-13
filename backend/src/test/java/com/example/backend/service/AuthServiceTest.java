package com.example.backend.service;

import com.example.backend.dto.auth.LoginRequest;
import com.example.backend.dto.auth.RefreshTokenRequest;
import com.example.backend.entity.RefreshToken;
import com.example.backend.dto.user.UserRegisterRequest;
import com.example.backend.entity.User;
import com.example.backend.enums.Role;
import com.example.backend.enums.UserStatus;
import com.example.backend.exception.TooManyRequestsException;
import com.example.backend.repository.UserRepository;
import com.example.backend.security.JwtUtils;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private JwtUtils jwtUtils;
    @Mock
    private RefreshTokenService refreshTokenService;
    @Mock
    private LoginAttemptService loginAttemptService;

    @InjectMocks
    private AuthService service;

    private static UserRegisterRequest register(Role role) {
        UserRegisterRequest r = new UserRegisterRequest();
        r.setEmail("new@test.local");
        r.setPassword("Test@12345");
        r.setFullName("New");
        r.setRole(role);
        return r;
    }

    private static LoginRequest login(String email, String password) {
        LoginRequest r = new LoginRequest();
        r.setEmail(email);
        r.setPassword(password);
        return r;
    }

    @Test
    void registerCannotCreateAdmin() {
        assertThrows(AccessDeniedException.class, () -> service.register(register(Role.ADMIN)));
        verify(userRepository, never()).save(any());
    }

    @Test
    void wrongPasswordAndUnknownEmailGiveSameErrorAndAreCounted() {
        User u = User.builder().email("a@x.com").password("hash").build();
        u.addRole(Role.CUSTOMER);
        when(userRepository.findByEmail("a@x.com")).thenReturn(Optional.of(u));
        when(userRepository.findByEmail("nobody@x.com")).thenReturn(Optional.empty());
        when(passwordEncoder.matches("bad", "hash")).thenReturn(false);

        BadCredentialsException wrong = assertThrows(BadCredentialsException.class, () -> service.login(login("a@x.com", "bad")));
        BadCredentialsException unknown = assertThrows(BadCredentialsException.class, () -> service.login(login("nobody@x.com", "bad")));

        assertEquals(wrong.getMessage(), unknown.getMessage());
        verify(loginAttemptService).recordFailure("a@x.com");
        verify(loginAttemptService).recordFailure("nobody@x.com");
    }

    @Test
    void blockedEmailIsRejectedBeforeAnyLookup() {
        doThrow(new TooManyRequestsException("khóa")).when(loginAttemptService).checkAllowed("a@x.com");
        assertThrows(TooManyRequestsException.class, () -> service.login(login("a@x.com", "whatever")));
        verify(userRepository, never()).findByEmail(any());
    }

    @Test
    void refreshToken_rejectsLockedAccount() {
        User locked = User.builder().id(7L).email("locked@x.com").status(UserStatus.BANNED).build();
        RefreshToken token = RefreshToken.builder().token("rt").user(locked).expiryDate(Instant.now().plusSeconds(60)).build();
        when(refreshTokenService.findByToken("rt")).thenReturn(Optional.of(token));
        when(refreshTokenService.verifyExpiration(token)).thenReturn(token);
        RefreshTokenRequest req = new RefreshTokenRequest();
        req.setRefreshToken("rt");

        assertThrows(IllegalStateException.class, () -> service.refreshToken(req));
        verify(jwtUtils, never()).generateToken(any());
    }
}
