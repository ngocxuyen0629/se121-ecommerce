import { request } from './apiClient';
import type { AddressItem } from '../types/profile';

export interface AddressPayload {
  receiverName: string;
  receiverPhone: string;
  detailAddress: string;
  isDefault?: boolean;
}

export interface ApiResponse<T> {
  status: string;
  message: string;
  data: T;
  errorCode?: string | null;
  timestamp?: string;
}

export const addressService = {
  /**
   * 1. Lấy danh sách sổ địa chỉ của tôi từ Backend
   * GET /api/v1/addresses
   */
  getMyAddresses: async (): Promise<AddressItem[]> => {
    const res = await request<ApiResponse<AddressItem[]>>('/addresses');
    return res.data;
  },

  /**
   * 2. Lấy địa chỉ nhận hàng mặc định
   * GET /api/v1/addresses/default
   */
  getDefaultAddress: async (): Promise<AddressItem> => {
    const res = await request<ApiResponse<AddressItem>>('/addresses/default');
    return res.data;
  },

  /**
   * 3. Thêm mới một địa chỉ vào cơ sở dữ liệu
   * POST /api/v1/addresses
   */
  createAddress: async (payload: AddressPayload): Promise<AddressItem> => {
    const res = await request<ApiResponse<AddressItem>>('/addresses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  /**
   * 4. Cập nhật thông tin một địa chỉ đã có
   * PUT /api/v1/addresses/{addressId}
   */
  updateAddress: async (addressId: number, payload: AddressPayload): Promise<AddressItem> => {
    const res = await request<ApiResponse<AddressItem>>(`/addresses/${addressId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  /**
   * 5. Xóa một địa chỉ khỏi hệ thống
   * DELETE /api/v1/addresses/{addressId}
   */
  deleteAddress: async (addressId: number): Promise<void> => {
    await request<ApiResponse<void>>(`/addresses/${addressId}`, {
      method: 'DELETE',
    });
  },

  /**
   * 6. Thiết lập một địa chỉ làm mặc định
   * PATCH /api/v1/addresses/{addressId}/default
   */
  setDefaultAddress: async (addressId: number): Promise<AddressItem> => {
    const res = await request<ApiResponse<AddressItem>>(`/addresses/${addressId}/default`, {
      method: 'PATCH',
    });
    return res.data;
  },
};
