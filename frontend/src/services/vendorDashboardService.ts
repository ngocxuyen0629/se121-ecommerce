import { request } from './apiClient';
import type { VendorDashboard } from '../types/vendorDashboard';

interface ApiResponse<T> {
  status: string;
  message: string;
  data: T;
}

export const vendorDashboardService = {
  /** GET /api/v1/vendor/dashboard — số liệu tổng quan của gian hàng */
  get: async (): Promise<VendorDashboard> =>
    (await request<ApiResponse<VendorDashboard>>('/vendor/dashboard')).data,
};
