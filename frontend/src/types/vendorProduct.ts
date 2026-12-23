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

export type CertificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED';

export const CERT_STATUS_LABEL: Record<CertificationStatus, string> = {
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Bị từ chối',
  EXPIRED: 'Hết hạn',
};

/** Chứng nhận của gian hàng (VendorCertification) — khớp TraceabilityDtos.CertInfo */
export interface VendorCertificationInfo {
  id: number;
  type: Certification;
  certificateCode: string;
  issuer?: string | null;
  issueDate?: string | null;
  expiryDate?: string | null;
  documentUrl?: string | null;
  status: CertificationStatus;
  /** Cột mới cần thêm vào vendor_certifications */
  rejectionReason?: string | null;
  /** Các sản phẩm ghi trên giấy chứng nhận (vendor tự khai, admin đối chiếu khi duyệt) */
  scopeItems: string[];
  createdAt?: string | null;
}

/** Vendor nộp / sửa chứng nhận. Không có status: backend luôn đặt PENDING. */
export interface VendorCertificationPayload {
  certificationType: Certification;
  certificateCode: string;
  issuer?: string;
  issueDate?: string;
  expiryDate?: string;
  documentUrl: string;
  /** Ít nhất 1 sản phẩm */
  scopeItems: string[];
}

/** Trạng thái gắn chứng nhận vào 1 sản phẩm — admin duyệt từng liên kết */
export type CertLinkStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export const CERT_LINK_STATUS_LABEL: Record<CertLinkStatus, string> = {
  PENDING: 'Chờ xác minh',
  APPROVED: 'Đã xác minh',
  REJECTED: 'Bị từ chối',
};

/** Một dòng product_certifications */
export interface ProductCertificationLink {
  vendorCertificationId: number;
  certificationType: Certification;
  certificateCode: string;
  /** Dòng trong scopeItems của chứng nhận mà sản phẩm này tương ứng */
  scopeItem: string;
  status: CertLinkStatus;
  rejectionReason?: string | null;
}

/** Vendor gửi lên khi tạo / sửa sản phẩm */
export interface ProductCertificationLinkPayload {
  vendorCertificationId: number;
  scopeItem: string;
}

/** Phân loại sản phẩm (VD: "Hộp 500g"), mỗi phân loại có giá riêng — khớp ProductVariantDtos.VariantResponse */
export interface ProductVariant {
  id: number;
  name: string;
  price: number;
  /** Giá gốc hiển thị gạch ngang (phải lớn hơn giá bán) */
  originalPrice?: number | null;
  /** Tồn kho của phân loại; null = không giới hạn */
  stockQuantity?: number | null;
}

/** id = undefined: phân loại mới; có id: sửa phân loại đang có. Phân loại không gửi lên sẽ bị xóa. */
export interface ProductVariantPayload {
  id?: number;
  name: string;
  price: number;
  originalPrice?: number;
  /** Bỏ trống = không giới hạn */
  stockQuantity?: number;
  /** Như VendorProductPayload; chỉ gửi với phân loại đã lưu */
  stockChanged?: boolean;
  baseStockQuantity?: number | null;
}

/** Sản phẩm của nhà vườn — khớp ProductResponse */
export interface VendorProduct {
  id: number;
  name: string;
  slug?: string;
  description?: string | null;
  categoryId: number;
  categoryName?: string | null;
  /** Có phân loại thì là giá thấp nhất trong các phân loại */
  price: number;
  /** Phân loại đang bán (rỗng = bán theo giá chung) */
  variants?: ProductVariant[] | null;
  /** Tồn kho khi không có phân loại; null = không giới hạn */
  stockQuantity?: number | null;
  unit: ProductUnit;
  region?: string | null;
  season?: Season | null;
  /** Loại chứng nhận ĐÃ ĐƯỢC XÁC MINH (hiển thị cho người mua) */
  certifications?: Certification[] | null;
  /** Mọi chứng nhận đang gắn, kèm trạng thái xác minh (chỉ trả cho vendor sở hữu) */
  certificationLinks?: ProductCertificationLink[] | null;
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
  /** Có phân loại thì backend tự đặt = giá phân loại thấp nhất */
  price: number;
  /** Phân loại (giá riêng từng loại); rỗng = bán theo giá chung */
  variants?: ProductVariantPayload[];
  /** Tồn kho khi không có phân loại; bỏ trống = không giới hạn */
  stockQuantity?: number;
  /** Khi sửa: có đổi tồn kho không. false thì backend giữ số hiện tại (khách có thể vừa mua thêm) */
  stockChanged?: boolean;
  /** Khi sửa: tồn kho lúc mở form (null = không giới hạn); backend trả 409 nếu số này đã cũ */
  baseStockQuantity?: number | null;
  unit: ProductUnit;
  region?: string;
  season?: Season;
  /**
   * Chứng nhận gắn vào sản phẩm: chỉ chứng nhận ĐÃ DUYỆT của chính gian hàng,
   * scopeItem phải nằm trong scopeItems của chứng nhận. Liên kết mới / đổi scopeItem → chờ admin xác minh.
   */
  certificationLinks?: ProductCertificationLinkPayload[];
  cultivationProcess?: string;
  harvestDate?: string;
  expiryDate?: string;
  freshnessNote?: string;
  imageUrls?: string[];
  videoUrl?: string;
  status?: ProductStatus;
}
