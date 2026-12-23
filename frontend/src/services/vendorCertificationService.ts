import { request } from './apiClient';
import type { VendorCertificationInfo, VendorCertificationPayload } from '../types/vendorProduct';

interface ApiResponse<T> {
  status: string;
  message: string;
  data: T;
}

export const vendorCertificationService = {
  /** GET /api/v1/vendor/me/certifications */
  list: async (): Promise<VendorCertificationInfo[]> => {
    const res = await request<ApiResponse<VendorCertificationInfo[]>>('/vendor/me/certifications');
    return res.data ?? [];
  },

  /** POST /api/v1/vendor/me/certifications */
  create: async (payload: VendorCertificationPayload): Promise<VendorCertificationInfo> => {
    const res = await request<ApiResponse<VendorCertificationInfo>>('/vendor/me/certifications', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  /** PUT /api/v1/vendor/me/certifications/{id} — chỉ khi đang Chờ duyệt / Bị từ chối */
  update: async (id: number, payload: VendorCertificationPayload): Promise<VendorCertificationInfo> => {
    const res = await request<ApiResponse<VendorCertificationInfo>>(`/vendor/me/certifications/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  /** DELETE /api/v1/vendor/me/certifications/{id} — chỉ khi đang Chờ duyệt / Bị từ chối */
  remove: async (id: number): Promise<void> => {
    await request<ApiResponse<void>>(`/vendor/me/certifications/${id}`, { method: 'DELETE' });
  },
};
