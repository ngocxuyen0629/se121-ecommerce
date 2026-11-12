import { request } from './apiClient';
import type { RevenueGroupBy, RevenuePoint, RevenueSummary, RevenueTopProduct } from '../types/vendorRevenue';

interface ApiResponse<T> {
  status: string;
  message: string;
  data: T;
}

const rangeQuery = (from: string, to: string, extra: Record<string, string> = {}) =>
  new URLSearchParams({ from, to, ...extra }).toString();

export const vendorRevenueService = {
  /** GET /api/v1/vendor/revenue/summary?from&to — kỳ hiện tại + kỳ trước cùng độ dài */
  summary: async (from: string, to: string): Promise<RevenueSummary> =>
    (await request<ApiResponse<RevenueSummary>>(`/vendor/revenue/summary?${rangeQuery(from, to)}`)).data,

  /** GET /api/v1/vendor/revenue/series?from&to&groupBy — đã điền 0 cho các kỳ không có đơn */
  series: async (from: string, to: string, groupBy: RevenueGroupBy): Promise<RevenuePoint[]> =>
    (await request<ApiResponse<RevenuePoint[]>>(`/vendor/revenue/series?${rangeQuery(from, to, { groupBy })}`)).data ??
    [],

  /** GET /api/v1/vendor/revenue/top-products?from&to&limit */
  topProducts: async (from: string, to: string, limit = 5): Promise<RevenueTopProduct[]> =>
    (
      await request<ApiResponse<RevenueTopProduct[]>>(
        `/vendor/revenue/top-products?${rangeQuery(from, to, { limit: String(limit) })}`,
      )
    ).data ?? [],
};
