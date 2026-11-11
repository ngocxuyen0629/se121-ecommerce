import { request } from './apiClient';
import type { UploadedFile, VendorApplicationPayload, VendorProfile } from '../types/vendor';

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

  /**
   * Upload 1 file giấy tờ (JPG, PNG, WEBP, PDF, tối đa 10MB)
   * POST /api/v1/files/upload
   */
  uploadFile: async (file: File): Promise<UploadedFile> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await request<ApiResponse<UploadedFile>>('/files/upload', {
      method: 'POST',
      body: formData,
    });
    return res.data;
  },
};
