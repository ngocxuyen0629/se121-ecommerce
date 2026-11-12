// Khớp với các enum ở backend (ProductUnit, Season, Certification, ProductStatus)
export type ProductUnit = 'KG' | 'GRAM' | 'BUNDLE' | 'TRAY' | 'BOX' | 'BAG' | 'PIECE';
export type Season = 'SPRING' | 'SUMMER' | 'AUTUMN' | 'WINTER' | 'ALL_YEAR';
export type Certification = 'VIETGAP' | 'GLOBALGAP' | 'OCOP' | 'ORGANIC';
export type ProductStatus = 'AVAILABLE' | 'OUT_OF_STOCK' | 'SEASONAL' | 'HIDDEN';

export const UNIT_LABEL: Record<ProductUnit, string> = {
  KG: 'kg',
  GRAM: 'gram',
  BUNDLE: 'bó',
  TRAY: 'khay',
  BOX: 'hộp',
  BAG: 'túi',
  PIECE: 'cái / quả',
};

export const SEASON_LABEL: Record<Season, string> = {
  SPRING: 'Xuân',
  SUMMER: 'Hạ',
  AUTUMN: 'Thu',
  WINTER: 'Đông',
  ALL_YEAR: 'Quanh năm',
};

export const CERTIFICATION_LABEL: Record<Certification, string> = {
  VIETGAP: 'VietGAP',
  GLOBALGAP: 'GlobalGAP',
  OCOP: 'OCOP',
  ORGANIC: 'Hữu cơ',
};

export const STATUS_LABEL: Record<ProductStatus, string> = {
  AVAILABLE: 'Đang bán',
  OUT_OF_STOCK: 'Hết hàng',
  SEASONAL: 'Theo mùa',
  HIDDEN: 'Đã ẩn',
};

/** Chứng nhận của gian hàng (VendorCertification) — khớp TraceabilityDtos.CertInfo */
export interface VendorCertificationInfo {
  id: number;
  type: Certification;
  certificateCode: string;
  issuer?: string | null;
  issueDate?: string | null;
  expiryDate?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED';
}

/** Sản phẩm của nhà vườn — khớp ProductResponse */
export interface VendorProduct {
  id: number;
  name: string;
  slug?: string;
  description?: string | null;
  categoryId: number;
  categoryName?: string | null;
  price: number;
  unit: ProductUnit;
  region?: string | null;
  season?: Season | null;
  /** Loại chứng nhận (suy ra từ product_certifications → vendor_certifications) */
  certifications?: Certification[] | null;
  /** Id các VendorCertification đang gắn với sản phẩm (để chọn sẵn khi sửa) */
  vendorCertificationIds?: number[] | null;
  cultivationProcess?: string | null;
  /** Lưu ở lô hàng đầu tiên (product_batches) */
  harvestDate?: string | null;
  expiryDate?: string | null;
  freshnessNote?: string | null;
  imageUrls?: string[] | null;
  videoUrl?: string | null;
  status: ProductStatus;
  createdAt?: string | null;
  updatedAt?: string | null;
}

/** Dữ liệu gửi lên khi tạo / sửa. Không có vendorId: backend lấy từ tài khoản đang đăng nhập. */
export interface VendorProductPayload {
  name: string;
  description?: string;
  categoryId: number;
  price: number;
  unit: ProductUnit;
  region?: string;
  season?: Season;
  /** Chỉ được chọn chứng nhận ĐÃ DUYỆT của chính gian hàng */
  vendorCertificationIds?: number[];
  cultivationProcess?: string;
  harvestDate?: string;
  expiryDate?: string;
  freshnessNote?: string;
  imageUrls?: string[];
  videoUrl?: string;
  status?: ProductStatus;
}
