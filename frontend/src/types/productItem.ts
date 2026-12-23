// Dữ liệu một thẻ sản phẩm ở storefront (map từ ProductSummary của backend, xem utils/productCard.ts)
export interface ProductItemData {
  id: number;
  name: string;
  category: string;
  categorySlug: string;
  price: number;
  originalPrice?: number;
  unit: string;
  imageUrl: string;
  certBadge: string;
  certType: 'VIETGAP' | 'OCOP' | 'ORGANIC' | 'GLOBALGAP';
  subBadge?: string;
  subBadgeColor?: 'green' | 'amber' | 'teal' | 'orange' | 'emerald' | 'forest';
  coopName: string;
  qrCode: string;
  metaText: string;
  rating?: number;
  reviewCount?: number;
  region: string;
  description?: string;
  season?: string;
  /** Dữ liệu thật từ backend: id danh mục và mọi loại chứng nhận đã xác minh */
  categoryId?: number;
  certTypes?: string[];
  /** Có phân loại: phải vào trang chi tiết để chọn, không thêm thẳng vào giỏ */
  hasVariants?: boolean;
  outOfStock?: boolean;
}
