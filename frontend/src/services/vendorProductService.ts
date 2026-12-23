import { request } from './apiClient';
import { vendorCertificationService } from './vendorCertificationService';
import type {
  ProductStatus,
  VendorCertificationInfo,
  VendorProduct,
  VendorProductPayload,
} from '../types/vendorProduct';

interface ApiResponse<T> {
  status: string;
  message: string;
  data: T;
}

export const vendorProductService = {
  /** GET /api/v1/vendor/products — sản phẩm của gian hàng đang đăng nhập */
  list: async (): Promise<VendorProduct[]> => {
    const res = await request<ApiResponse<{ content: VendorProduct[] }>>('/vendor/products?size=100');
    return res.data?.content ?? [];
  },

  /** Chứng nhận của gian hàng (mọi trạng thái) — xem vendorCertificationService */
  myCertifications: (): Promise<VendorCertificationInfo[]> => vendorCertificationService.list(),

  /** POST /api/v1/vendor/products */
  create: async (payload: VendorProductPayload): Promise<VendorProduct> => {
    const res = await request<ApiResponse<VendorProduct>>('/vendor/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  /** PUT /api/v1/vendor/products/{id} */
  update: async (id: number, payload: VendorProductPayload): Promise<VendorProduct> => {
    const res = await request<ApiResponse<VendorProduct>>(`/vendor/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  /** PATCH /api/v1/vendor/products/{id}/status — đổi trạng thái nhanh (ẩn / hiện / hết hàng) */
  updateStatus: async (id: number, status: ProductStatus): Promise<VendorProduct> => {
    const res = await request<ApiResponse<VendorProduct>>(`/vendor/products/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    return res.data;
  },

  /** DELETE /api/v1/vendor/products/{id} (xóa mềm) */
  remove: async (id: number): Promise<void> => {
    await request<ApiResponse<void>>(`/vendor/products/${id}`, { method: 'DELETE' });
  },
};
