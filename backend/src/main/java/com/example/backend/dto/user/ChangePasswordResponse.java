package com.example.backend.dto.user;

import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ChangePasswordResponse {
    private String refreshToken; // token mới thay cho token đã bị thu hồi khi đổi mật khẩu
}
