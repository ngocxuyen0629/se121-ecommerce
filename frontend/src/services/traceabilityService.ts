import { request } from './apiClient';
import type { ApiResponse } from './addressService';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';

export interface TraceProduct {
  id: number;
  name: string;
  imageUrl?: string;
  region?: string;
  season?: string;
  cultivationProcess?: string;
  freshnessNote?: string;
}

export interface TraceBatch {
  id: number;
  batchCode: string;
  productionDate?: string;
  harvestDate?: string;
  expiryDate?: string;
  quantity?: number;
  remainingQuantity?: number;
  status: string;
}

export interface TraceFarm {
  id: number;
  name: string;
  businessType?: string;
  province?: string;
  district?: string;
  ward?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  description?: string;
  avatarUrl?: string;
}

export interface TraceLog {
  id: number;
  activityDate: string;
  activityType: string;
  activityLabel: string;
  description?: string;
}

export interface TraceCertification {
  id: number;
  type: string;
  certificateCode: string;
  issuer?: string;
  issueDate?: string;
  expiryDate?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED';
  documentUrl?: string;
}

export interface TraceResult {
  qrCode: string;
  scanUrl: string;
  product: TraceProduct;
  batch: TraceBatch;
  farm?: TraceFarm;
  farmingLogs: TraceLog[];
  certifications: TraceCertification[];
}

export interface BatchSummary {
  id: number;
  batchCode: string;
  qrCode: string;
  harvestDate?: string;
  expiryDate?: string;
  status: string;
}

export const traceabilityService = {
  trace: async (code: string): Promise<TraceResult> =>
    (await request<ApiResponse<TraceResult>>(`/traceability/${encodeURIComponent(code)}`)).data,

  // Danh sách lô của sản phẩm, lô thu hoạch gần nhất đứng đầu
  getBatches: async (productId: number): Promise<BatchSummary[]> =>
    (await request<ApiResponse<BatchSummary[]>>(`/traceability/products/${productId}`)).data,

  qrImageUrl: (code: string, size = 320) =>
    `${BASE_URL}/traceability/${encodeURIComponent(code)}/qr.png?size=${size}`,
};

export const BATCH_STATUS_LABELS: Record<string, string> = {
  PLANTED: 'Đã gieo trồng',
  GROWING: 'Đang sinh trưởng',
  HARVESTED: 'Đã thu hoạch',
  IN_STOCK: 'Còn hàng',
  SOLD_OUT: 'Hết hàng',
  EXPIRED: 'Hết hạn',
};

export const CERT_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã xác thực',
  REJECTED: 'Bị từ chối',
  EXPIRED: 'Hết hạn',
};
