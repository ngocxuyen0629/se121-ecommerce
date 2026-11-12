import { request } from './apiClient';
import type { FarmingLog, FarmingLogRequest, VendorBatch, VendorBatchRequest } from '../types/vendorTraceability';

interface ApiResponse<T> {
  status: string;
  message: string;
  data: T;
}

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';

export const vendorTraceabilityService = {
  /** GET /api/v1/vendor/batches?productId= — lô mới tạo đứng đầu */
  listBatches: async (productId?: number | null): Promise<VendorBatch[]> => {
    const q = productId ? `?productId=${productId}` : '';
    return (await request<ApiResponse<VendorBatch[]>>(`/vendor/batches${q}`)).data ?? [];
  },

  /** GET /api/v1/vendor/batches/{id} */
  getBatch: async (id: number): Promise<VendorBatch> =>
    (await request<ApiResponse<VendorBatch>>(`/vendor/batches/${id}`)).data,

  /** POST /api/v1/vendor/batches — backend tự tạo mã QR cho lô */
  createBatch: async (payload: VendorBatchRequest): Promise<VendorBatch> =>
    (
      await request<ApiResponse<VendorBatch>>('/vendor/batches', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
    ).data,

  /** PUT /api/v1/vendor/batches/{id} — không được đổi productId / batchCode */
  updateBatch: async (id: number, payload: VendorBatchRequest): Promise<VendorBatch> =>
    (
      await request<ApiResponse<VendorBatch>>(`/vendor/batches/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      })
    ).data,

  /** DELETE /api/v1/vendor/batches/{id} — chỉ xóa được khi lô chưa có nhật ký canh tác */
  deleteBatch: async (id: number): Promise<void> => {
    await request<ApiResponse<null>>(`/vendor/batches/${id}`, { method: 'DELETE' });
  },

  /** GET /api/v1/vendor/batches/{batchId}/farming-logs — tăng dần theo ngày thực hiện */
  listLogs: async (batchId: number): Promise<FarmingLog[]> =>
    (await request<ApiResponse<FarmingLog[]>>(`/vendor/batches/${batchId}/farming-logs`)).data ?? [],

  /** POST /api/v1/vendor/batches/{batchId}/farming-logs */
  createLog: async (batchId: number, payload: FarmingLogRequest): Promise<FarmingLog> =>
    (
      await request<ApiResponse<FarmingLog>>(`/vendor/batches/${batchId}/farming-logs`, {
        method: 'POST',
        body: JSON.stringify(payload),
      })
    ).data,

  /** PUT /api/v1/vendor/farming-logs/{id} */
  updateLog: async (id: number, payload: FarmingLogRequest): Promise<FarmingLog> =>
    (
      await request<ApiResponse<FarmingLog>>(`/vendor/farming-logs/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      })
    ).data,

  /** DELETE /api/v1/vendor/farming-logs/{id} */
  deleteLog: async (id: number): Promise<void> => {
    await request<ApiResponse<null>>(`/vendor/farming-logs/${id}`, { method: 'DELETE' });
  },

  /** Ảnh mã QR (endpoint công khai) — dùng trực tiếp cho <img src> */
  qrImageUrl: (qrCode: string, size = 320) =>
    `${BASE_URL}/traceability/${encodeURIComponent(qrCode)}/qr.png?size=${size}`,
};
