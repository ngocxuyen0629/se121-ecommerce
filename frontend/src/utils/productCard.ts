import { CERT_LABELS, SEASON_LABELS, UNIT_LABELS, type ProductSummary } from '../services/shoppingService';
import type { ProductItemData } from '../types/productItem';

const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=500&q=80';
const CERT_TYPES = ['VIETGAP', 'OCOP', 'ORGANIC', 'GLOBALGAP'] as const;

// Mua tối thiểu 1 đơn vị, nên có theo dõi tồn kho mà còn dưới 1 thì coi như hết (null = không giới hạn)
const isSoldOut = (stock?: number | null) => stock != null && Number(stock) < 1;

/** Chuyển sản phẩm từ API công khai (/products) sang dữ liệu cho ProductCard */
export const toProductCard = (p: ProductSummary): ProductItemData => {
  const certs = (p.certifications ?? []).filter(Boolean);
  const firstCert = certs.find((c): c is (typeof CERT_TYPES)[number] =>
    (CERT_TYPES as readonly string[]).includes(c),
  );
  const variants = p.variants ?? [];
  const season = p.season ? SEASON_LABELS[p.season] ?? p.season : undefined;
  return {
    id: p.id,
    name: p.name,
    categoryId: p.categoryId,
    category: p.categoryName,
    categorySlug: String(p.categoryId ?? ''),
    price: p.price,
    unit: UNIT_LABELS[p.unit] ?? p.unit,
    imageUrl: p.imageUrls?.[0] ?? FALLBACK_IMAGE,
    // Chỉ hiện nhãn khi sản phẩm thật sự có chứng nhận đã xác minh
    certBadge: certs.length ? certs.map((c) => CERT_LABELS[c] ?? c).join(' · ') : '',
    certType: firstCert ?? 'VIETGAP',
    certTypes: certs,
    coopName: p.vendorName ?? 'Nông Sản Việt',
    qrCode: '',
    metaText: [p.region, season].filter(Boolean).join(' · '),
    region: p.region ?? '',
    description: p.description ?? undefined,
    season,
    hasVariants: variants.length > 0,
    // Có phân loại thì chỉ hết hàng khi mọi phân loại đều hết
    outOfStock:
      p.status === 'OUT_OF_STOCK' ||
      (variants.length > 0 ? variants.every((v) => isSoldOut(v.stockQuantity)) : isSoldOut(p.stockQuantity)),
  };
};
