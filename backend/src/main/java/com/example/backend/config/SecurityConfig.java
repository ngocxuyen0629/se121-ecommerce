package com.example.backend.config;

import com.example.backend.security.JwtAuthenticationFilter;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;

    // Danh sách origin frontend được phép gọi API (phân tách bằng dấu phẩy), cộng thêm app.frontend-url
    @Value("${app.cors.allowed-origins:http://localhost:5173,http://127.0.0.1:5173}")
    private String allowedOrigins;

    @Value("${app.frontend-url:}")
    private String frontendUrl;

    // 1. Bean mã hóa mật khẩu
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    // 2. Chuỗi lọc bảo mật
    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((request, response, authException) -> {
                            response.setStatus(jakarta.servlet.http.HttpServletResponse.SC_UNAUTHORIZED);
                            response.setContentType("application/json;charset=UTF-8");
                            response.getWriter().write(
                                    "{\"status\":\"error\",\"message\":\"Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại!\",\"errorCode\":\"UNAUTHORIZED\"}");
                        })
                        .accessDeniedHandler((request, response, accessDeniedException) -> {
                            response.setStatus(jakarta.servlet.http.HttpServletResponse.SC_FORBIDDEN);
                            response.setContentType("application/json;charset=UTF-8");
                            response.getWriter().write(
                                    "{\"status\":\"error\",\"message\":\"Bạn không có quyền truy cập chức năng này\",\"errorCode\":\"FORBIDDEN\"}");
                        }))
                 .authorizeHttpRequests(auth -> auth
                      // Cho phép gọi tự do không cần Token
                      .requestMatchers("/api/v1/auth/**").permitAll()
                      .requestMatchers(HttpMethod.GET, "/api/v1/products/**", "/api/v1/categories/**", "/api/v1/traceability/**").permitAll()
                      // Webhook ngân hàng gọi từ server bên thứ ba (không có JWT); được bảo vệ bằng X-Webhook-Secret trong service
                      .requestMatchers(HttpMethod.POST, "/api/v1/payments/bank-transfer/webhook").permitAll()
                      // Phân quyền theo role
                      .requestMatchers("/api/v1/admin/**").hasRole("ADMIN")
                      // Hồ sơ gian hàng: customer cũng được xem / nộp hồ sơ đăng ký bán hàng
                      .requestMatchers("/api/v1/vendor/me", "/api/v1/vendor/me/**").authenticated()
                      .requestMatchers("/api/v1/vendor/**").hasRole("VENDOR")
                      .requestMatchers(HttpMethod.POST, "/api/v1/categories/**").hasRole("ADMIN")
                      .requestMatchers(HttpMethod.PUT, "/api/v1/categories/**").hasRole("ADMIN")
                      .requestMatchers(HttpMethod.DELETE, "/api/v1/categories/**").hasRole("ADMIN")
                      // Tất cả các API còn lại đều phải có JWT Token
                      .anyRequest().authenticated())
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    // 3. Cấu hình CORS cho Frontend kết nối
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        // Chỉ cho phép đúng origin của frontend, không dùng "*" để trang web lạ không gọi API được bằng trình duyệt của người dùng
        List<String> origins = new ArrayList<>(Arrays.stream(allowedOrigins.split(",")).map(String::trim).filter(o -> !o.isEmpty()).toList());
        if (frontendUrl != null && !frontendUrl.isBlank() && !origins.contains(frontendUrl.trim().replaceAll("/+$", ""))) {
            origins.add(frontendUrl.trim().replaceAll("/+$", ""));
        }
        configuration.setAllowedOrigins(origins);
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("Authorization", "Content-Type", "Idempotency-Key"));
        configuration.setExposedHeaders(List.of("Idempotent-Replayed"));

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
}
