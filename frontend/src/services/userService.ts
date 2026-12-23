import { request } from './apiClient';
import type { AddressItem, UserProfile } from '../types/profile';
import type { ApiResponse } from './addressService';
import { updateSession } from '../utils/session';

export interface BackendUserProfile {
  id: number;
  email: string;
  phoneNumber?: string;
  role?: 'CUSTOMER' | 'VENDOR' | 'ADMIN';
  roles?: ('CUSTOMER' | 'VENDOR' | 'ADMIN')[];
  status?: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
  authProvider?: 'LOCAL' | 'GOOGLE' | 'FACEBOOK';
  createdAt?: string;
  updatedAt?: string;
  name?: string;
  avatarUrl?: string;
  dateOfBirth?: string;
  gender?: 'FEMALE' | 'MALE' | 'OTHER';
  loyaltyPoints?: number;
  tier?: string;
  totalSpent?: number;
  addresses?: AddressItem[];
}

export interface UpdateProfilePayload {
  name?: string;
  avatarUrl?: string;
  dateOfBirth?: string;
  gender?: 'FEMALE' | 'MALE' | 'OTHER';
  phoneNumber?: string;
}

/**
 * Ánh xạ dữ liệu người dùng thực tế từ Backend vào UserProfile của giao diện.
 * Các trường không có trong response (vd. đơn hàng) giữ nguyên từ fallback.
 */
export function mapBackendToUserProfile(
  data: BackendUserProfile,
  fallback: UserProfile
): UserProfile {
  const points = data.loyaltyPoints ?? fallback.loyaltyPoints ?? 0;

  // Tính toán cấp bậc hội viên và thanh tiến trình
  let tierLabel = 'Sen Đồng';
  let nextTier = 'Sen Bạc';
  let minPoints = 0;
  let maxPoints = 500;
  let pointsNeeded = Math.max(0, 500 - points);

  if (points >= 2500 || data.tier === 'SEN_KIM_CUONG') {
    tierLabel = 'Sen Kim Cương';
    nextTier = 'Tối Đa';
    minPoints = 2500;
    maxPoints = 5000;
    pointsNeeded = 0;
  } else if (points >= 1500 || data.tier === 'SEN_NGOC') {
    tierLabel = 'Sen Ngọc';
    nextTier = 'Sen Kim Cương';
    minPoints = 1500;
    maxPoints = 2500;
    pointsNeeded = Math.max(0, 2500 - points);
  } else if (points >= 1000 || data.tier === 'SEN_VANG') {
    tierLabel = 'Sen Vàng';
    nextTier = 'Sen Ngọc';
    minPoints = 1000;
    maxPoints = 1500;
    pointsNeeded = Math.max(0, 1500 - points);
  } else if (points >= 500 || data.tier === 'SEN_BAC') {
    tierLabel = 'Sen Bạc';
    nextTier = 'Sen Vàng';
    minPoints = 500;
    maxPoints = 1000;
    pointsNeeded = Math.max(0, 1000 - points);
  }

  return {
    ...fallback,
    id: data.id,
    name: data.name || data.email || fallback.name,
    email: data.email || fallback.email,
    phone: data.phoneNumber ?? '',
    avatarUrl: data.avatarUrl ?? '',
    dateOfBirth: data.dateOfBirth ?? '',
    gender: data.gender ?? undefined,
    role: data.role || 'CUSTOMER',
    roles: data.roles ?? [data.role || 'CUSTOMER'],
    status: data.status || 'ACTIVE',
    authProvider: data.authProvider || 'LOCAL',
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
    loyaltyPoints: points,
    points: points,
    tier: tierLabel,
    nextTier,
    minPointsForTier: minPoints,
    maxPointsForTier: maxPoints,
    pointsNeeded,
    totalSpent: data.totalSpent != null ? Number(data.totalSpent) : 0,
    addresses: data.addresses ?? [],
  };
}

export const userService = {
  /**
   * Lấy thông tin tài khoản của người dùng đang đăng nhập
   * GET /api/v1/users/me
   */
  getMyProfile: async (): Promise<BackendUserProfile> => {
    const res = await request<ApiResponse<BackendUserProfile>>('/users/me');
    return res.data;
  },

  /**
   * Cập nhật thông tin hồ sơ của người dùng đang đăng nhập
   * PUT /api/v1/users/me
   */
  updateMyProfile: async (payload: UpdateProfilePayload): Promise<BackendUserProfile> => {
    const res = await request<ApiResponse<BackendUserProfile>>('/users/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  /**
   * Đổi mật khẩu của người dùng đang đăng nhập. Server thu hồi refresh token cũ (đăng xuất các thiết bị khác)
   * và trả refresh token mới: lưu lại để thiết bị này vẫn đăng nhập.
   * PUT /api/v1/users/me/password
   */
  changePassword: async (currentPassword: string, newPassword: string): Promise<void> => {
    const res = await request<ApiResponse<{ refreshToken: string }>>('/users/me/password', {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    updateSession({ refreshToken: res.data.refreshToken });
  },
};
