// Lô hàng & nhật ký canh tác của nhà vườn — khớp TraceabilityDtos (VendorBatchRequest/Response, FarmingLogRequest, LogInfo)

export type BatchStatus = 'PLANTED' | 'GROWING' | 'HARVESTED' | 'IN_STOCK' | 'SOLD_OUT' | 'EXPIRED';

export type FarmingActivityType =
  | 'SOWING'
  | 'WATERING'
  | 'FERTILIZING'
  | 'PEST_CONTROL'
  | 'WEEDING'
  | 'HARVESTING'
  | 'PACKAGING';

export const BATCH_STATUSES: BatchStatus[] = ['PLANTED', 'GROWING', 'HARVESTED', 'IN_STOCK', 'SOLD_OUT', 'EXPIRED'];

export const BATCH_STATUS_LABEL: Record<BatchStatus, string> = {
  PLANTED: 'Đã gieo trồng',
  GROWING: 'Đang sinh trưởng',
  HARVESTED: 'Đã thu hoạch',
  IN_STOCK: 'Còn hàng',
  SOLD_OUT: 'Hết hàng',
  EXPIRED: 'Hết hạn',
};

export const FARMING_ACTIVITY_TYPES: FarmingActivityType[] = [
  'SOWING',
  'WATERING',
  'FERTILIZING',
  'PEST_CONTROL',
  'WEEDING',
  'HARVESTING',
  'PACKAGING',
];

export const FARMING_ACTIVITY_LABEL: Record<FarmingActivityType, string> = {
  SOWING: 'Gieo trồng',
  WATERING: 'Tưới nước',
  FERTILIZING: 'Bón phân',
  PEST_CONTROL: 'Phòng trừ sâu bệnh',
  WEEDING: 'Làm cỏ',
  HARVESTING: 'Thu hoạch',
  PACKAGING: 'Đóng gói',
};

/** Một lô hàng (một vụ thu hoạch) — mỗi lô có mã QR truy xuất riêng */
export interface VendorBatch {
  id: number;
  batchCode: string;
  qrCode: string;
  /** Đường dẫn đầy đủ tới trang truy xuất công khai (/trace/{qrCode}) */
  scanUrl: string;
  productId: number;
  productName: string;
  productImageUrl?: string | null;
  /** Tên enum ProductUnit của sản phẩm */
  unit?: string | null;
  productionDate?: string | null;
  harvestDate?: string | null;
  expiryDate?: string | null;
  quantity?: number | null;
  remainingQuantity?: number | null;
  status: BatchStatus;
  farmingLogCount: number;
  createdAt?: string | null;
  updatedAt?: string | null;
}

/** Tạo / sửa lô. Khi sửa: productId và batchCode phải giữ nguyên (mã QR đã phát hành). */
export interface VendorBatchRequest {
  productId: number;
  /** Để trống khi tạo → backend tự sinh. Chuẩn hóa: trim + viết hoa, [A-Z0-9-]{3,50} */
  batchCode?: string;
  productionDate?: string;
  harvestDate?: string;
  expiryDate?: string;
  quantity?: number;
  /** Mặc định = quantity khi tạo */
  remainingQuantity?: number;
  /** Mặc định PLANTED khi tạo */
  status?: BatchStatus;
}

/** Nhật ký canh tác — khớp LogInfo */
export interface FarmingLog {
  id: number;
  activityDate: string;
  activityType: FarmingActivityType;
  activityLabel?: string | null;
  description?: string | null;
}

export interface FarmingLogRequest {
  /** yyyy-MM-dd, không được ở tương lai */
  activityDate: string;
  activityType: FarmingActivityType;
  description?: string;
}
