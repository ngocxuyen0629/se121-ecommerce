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
import java.util.List;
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

    private static User active(Long id, String email) {
        User u = User.builder().id(id).email(email).password("hash").status(UserStatus.ACTIVE).build();
        u.addRole(Role.CUSTOMER);
        return u;
    }

    @Test
    void register_storesTrimmedLowercaseEmail() {
        UserRegisterRequest req = register(Role.CUSTOMER);
        req.setEmail(" New@Test.Local ");
        when(userRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        when(refreshTokenService.createRefreshToken(any())).thenReturn(RefreshToken.builder().token("rt").build());

        assertEquals("new@test.local", service.register(req).getEmail());
        verify(userRepository).existsByEmailIgnoreCase("new@test.local");
    }

    @Test
    void register_rejectsEmailDifferingOnlyInCase() {
        UserRegisterRequest req = register(Role.CUSTOMER);
        req.setEmail("NEW@test.local");
        when(userRepository.existsByEmailIgnoreCase("new@test.local")).thenReturn(true);

        assertThrows(IllegalArgumentException.class, () -> service.register(req));
        verify(userRepository, never()).save(any());
    }

    @Test
    void login_exactEmailWinsOverCaseInsensitiveMatch() {
        when(userRepository.findByEmail("a@x.com")).thenReturn(Optional.of(active(1L, "a@x.com")));
        when(passwordEncoder.matches("pw", "hash")).thenReturn(true);
        when(refreshTokenService.createRefreshToken(1L)).thenReturn(RefreshToken.builder().token("rt").build());

        assertEquals(1L, service.login(login("a@x.com", "pw")).getUserId());
        verify(userRepository, never()).findAllByEmailIgnoreCase(any());
    }

    @Test
    void login_fallsBackToSingleCaseInsensitiveMatch() {
        when(userRepository.findByEmail("a@x.com")).thenReturn(Optional.empty());
        when(userRepository.findAllByEmailIgnoreCase("a@x.com")).thenReturn(List.of(active(2L, "A@X.com")));
        when(passwordEncoder.matches("pw", "hash")).thenReturn(true);
        when(refreshTokenService.createRefreshToken(2L)).thenReturn(RefreshToken.builder().token("rt").build());

        // Trả email đúng như đã lưu trong DB
        assertEquals("A@X.com", service.login(login("a@x.com", "pw")).getEmail());
    }

    @Test
    void login_ambiguousCaseInsensitiveMatch_rejected() {
        when(userRepository.findByEmail("a@x.com")).thenReturn(Optional.empty());
        when(userRepository.findAllByEmailIgnoreCase("a@x.com"))
                .thenReturn(List.of(active(2L, "A@X.com"), active(3L, "A@x.com")));

        assertThrows(BadCredentialsException.class, () -> service.login(login("a@x.com", "pw")));
        verify(passwordEncoder, never()).matches(any(), any());
    }
}
