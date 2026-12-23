import { request } from './apiClient';
import type { VendorApplicationPayload, VendorProfile } from '../types/vendor';

interface ApiResponse<T> {
  status: string;
  message: string;
  data: T;
}

export const vendorService = {
  /**
   * Hồ sơ gian hàng của tôi. Trả về null nếu chưa từng nộp hồ sơ.
   * GET /api/v1/vendor/me
   */
  getMyApplication: async (): Promise<VendorProfile | null> => {
    const res = await request<ApiResponse<VendorProfile | null>>('/vendor/me');
    return res.data ?? null;
  },

  /**
   * Nộp / nộp lại hồ sơ đăng ký nhà cung cấp
   * POST /api/v1/vendor/me/application
   */
  submitApplication: async (payload: VendorApplicationPayload): Promise<VendorProfile> => {
    const res = await request<ApiResponse<VendorProfile>>('/vendor/me/application', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  },
};
