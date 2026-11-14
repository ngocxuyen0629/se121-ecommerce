export interface ProductImage {
  id: number;
  imageUrl: string;
  isPrimary: boolean;
  order: number;
  altText?: string;
}

export interface ProductSku {
  id: number;
  skuCode: string;
  price: number;
  originalPrice: number;
  stockQuantity: number;
  /** Tồn kho thật còn lại (có thể lẻ, VD 2.5 kg); null = không theo dõi tồn kho */
  trackedStock?: number | null;
  imageUrl?: string;
  attributes: Record<string, string>; // e.g. { "Màu sắc": "Đen", "Kích cỡ": "S" }
}

export interface ProductAttributeOption {
  name: string;
  value: string;
  colorHex?: string;
  isAvailable?: boolean;
}

export interface ProductAttribute {
  id: string;
  name: string; // e.g. "Màu sắc / Phân loại", "Kích cỡ / Quy cách"
  type: 'color' | 'button' | 'radio';
  options: ProductAttributeOption[];
}

export interface ProductCoupon {
  id: string;
  code: string;
  discountDisplay: string; // e.g. "Giảm 10k", "Giảm 5%"
  minSpendDisplay: string; // e.g. "Đơn từ 100k"
  description: string;
  discountType: 'FIXED' | 'PERCENT';
  discountValue: number;
  expiryDate: string;
}

export interface ProductReview {
  id: number;
  userId: number;
  userName: string;
  userAvatar?: string;
  rating: number;
  createdAt: string;
  skuVariationText?: string;
  comment: string;
  images: string[];
  helpfulCount: number;
  isVerifiedPurchase: boolean;
}

export interface DetailedProduct {
  id: number;
  name: string;
  slug: string;
  brandName: string;
  brandId?: number;
  brandOrigin?: string;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  viewsCount: number;
  soldCount: number;
  averageRating: number;
  totalReviews: number;
  originalPrice: number;
  price: number;
  unit: string;
  images: ProductImage[];
  attributes: ProductAttribute[];
  skus: ProductSku[];
  coupons: ProductCoupon[];
  stockQuantity: number;
  /** Tồn kho thật còn lại (có thể lẻ); null = không theo dõi tồn kho */
  trackedStock?: number | null;
  certBadge: string;
  certType: 'VIETGAP' | 'OCOP' | 'ORGANIC' | 'GLOBALGAP';
  subBadge?: string;
  subBadgeColor?: 'green' | 'amber' | 'teal' | 'orange' | 'emerald' | 'forest';
  coopName: string;
  qrCode: string;
  region: string;
  season: string;
  cultivationProcess: string;
  freshnessNote: string;
  packaging: string;
  description: string;
  longDescription?: string;
  nutritionInfo?: { name: string; value: string }[];
  storageGuide?: string;
  reviews: ProductReview[];
}
