import { request } from './apiClient';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  fullName: string;
  phoneNumber?: string;
  role?: 'CUSTOMER' | 'VENDOR';
}

export interface BackendAuthResponse {
  status: string;
  message: string;
  data: {
    accessToken: string;
    refreshToken: string;
    tokenType: string;
    userId: number;
    email: string;
    fullName: string;
    role: string; // role chính
    roles: string[]; // tất cả vai trò
  };
  errorCode: string | null;
  timestamp: string;
}

// Refresh token được lưu trong object 'user' (cùng chỗ với access token: localStorage nếu "ghi nhớ", ngược lại sessionStorage)
const readRefreshToken = (): string | null => {
  for (const storage of [localStorage, sessionStorage]) {
    try {
      const user = JSON.parse(storage.getItem('user') || '{}');
      if (user?.refreshToken) return user.refreshToken;
    } catch {
      // bỏ qua dữ liệu hỏng
    }
    const legacy = storage.getItem('refreshToken');
    if (legacy) return legacy;
  }
  return null;
};

const AUTH_KEYS = ['accessToken', 'refreshToken', 'user'];

export const authService = {
  /**
   * Lưu phiên đăng nhập mới. Xóa sạch phiên cũ ở CẢ HAI nơi lưu trước, nếu không phiên cũ (còn sót ở
   * localStorage) sẽ bị đọc trước phiên mới ở sessionStorage khi người dùng bỏ tick "Duy trì đăng nhập".
   */
  saveSession: (data: { accessToken: string }, remember: boolean): void => {
    for (const storage of [localStorage, sessionStorage]) AUTH_KEYS.forEach((k) => storage.removeItem(k));
    const target = remember ? localStorage : sessionStorage;
    target.setItem('accessToken', data.accessToken);
    target.setItem('user', JSON.stringify(data));
  },

  /**
   * Kết thúc phiên đăng nhập: gửi yêu cầu thu hồi refresh token lên server TRƯỚC khi xóa khỏi trình duyệt
   * (đọc token xong mới xóa), rồi xóa token khỏi cả localStorage và sessionStorage.
   * Không chờ server trả lời để đăng xuất luôn nhanh, kể cả khi mất mạng.
   */
  endSession: (): void => {
    void authService.logout(readRefreshToken());
    for (const storage of [localStorage, sessionStorage]) {
      storage.removeItem('accessToken');
      storage.removeItem('refreshToken');
      storage.removeItem('user');
    }
  },

  // Thu hồi refresh token ở backend (không chặn đăng xuất nếu mạng lỗi)
  logout: async (refreshToken: string | null): Promise<void> => {
    if (!refreshToken) return;
    try {
      await request<unknown>('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) });
    } catch {
      // vẫn đăng xuất phía client
    }
  },

  login: async (payload: LoginPayload): Promise<BackendAuthResponse> => {
    return request<BackendAuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  register: async (payload: RegisterPayload): Promise<BackendAuthResponse> => {
    return request<BackendAuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
