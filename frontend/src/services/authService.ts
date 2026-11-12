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

export const authService = {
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
