import { request } from './apiClient';
import { getMockCertifications, vendorCertificationService } from './vendorCertificationService';
import type {
  ProductCertificationLink,
  ProductCertificationLinkPayload,
  ProductStatus,
  VendorCertificationInfo,
  VendorProduct,
  VendorProductPayload,
} from '../types/vendorProduct';

interface ApiResponse<T> {
  status: string;
  message: string;
  data: T;
}

/**
 * Backend CHƯA có /api/v1/vendor/products → tạm dùng dữ liệu giả
 * trong bộ nhớ để xem giao diện. Khi backend xong: đổi thành false, không cần sửa component.
 * (Dữ liệu mock mất khi tải lại trang.)
 */
export const VENDOR_PRODUCTS_MOCK = false;

// ===== Mock store =====

/**
 * Tính lại liên kết chứng nhận khi vendor lưu sản phẩm:
 * - Giữ nguyên trạng thái nếu cùng chứng nhận + cùng dòng sản phẩm như trước
 * - Gắn mới hoặc đổi dòng sản phẩm → PENDING (admin phải xác minh lại)
 */
const buildLinks = (
  payload: ProductCertificationLinkPayload[] = [],
  previous: ProductCertificationLink[] = [],
): ProductCertificationLink[] =>
  payload.flatMap((l) => {
    const cert = getMockCertifications().find((c) => c.id === l.vendorCertificationId);
    if (!cert) return [];
    const old = previous.find((p) => p.vendorCertificationId === l.vendorCertificationId && p.scopeItem === l.scopeItem);
    return [
      {
        vendorCertificationId: cert.id,
        certificationType: cert.type,
        certificateCode: cert.certificateCode,
        scopeItem: l.scopeItem,
        status: old?.status ?? 'PENDING',
        rejectionReason: old?.rejectionReason ?? null,
      },
    ];
  });

/** Người mua chỉ thấy chứng nhận đã được xác minh */
const verifiedTypes = (links: ProductCertificationLink[]) =>
  links.filter((l) => l.status === 'APPROVED').map((l) => l.certificationType);

let mockSeq = 4;
let mockVariantSeq = 1;
let mockProducts: VendorProduct[] = [
  {
    id: 1,
    name: 'Cải bó xôi hữu cơ Đà Lạt',
    description: 'Cải bó xôi trồng nhà kính, không thuốc trừ sâu hóa học.',
    categoryId: 1,
    categoryName: 'Rau củ hữu cơ',
    price: 45000,
    unit: 'KG',
    region: 'Lâm Đồng',
    season: 'ALL_YEAR',
    certifications: ['VIETGAP'],
    certificationLinks: [
      { vendorCertificationId: 1, certificationType: 'VIETGAP', certificateCode: 'VG-LD-2025-0141', scopeItem: 'Cải bó xôi', status: 'APPROVED' },
      { vendorCertificationId: 2, certificationType: 'ORGANIC', certificateCode: 'ORG-LD-2025-0032', scopeItem: 'Rau ăn lá các loại', status: 'PENDING' },
    ],
    imageUrls: ['https://images.unsplash.com/photo-1576045057995-568f588f82fb?w=200&q=70'],
    status: 'AVAILABLE',
    createdAt: '2026-10-02T08:00:00',
    updatedAt: '2026-11-10T09:30:00',
  },
  {
    id: 2,
    name: 'Cà chua bi Đà Lạt',
    categoryId: 1,
    categoryName: 'Rau củ hữu cơ',
    price: 60000,
    unit: 'KG',
    region: 'Lâm Đồng',
    season: 'WINTER',
    certifications: [],
    certificationLinks: [
      {
        vendorCertificationId: 1,
        certificationType: 'VIETGAP',
        certificateCode: 'VG-LD-2025-0141',
        scopeItem: 'Cà chua',
        status: 'REJECTED',
        rejectionReason: 'Giấy VietGAP ghi "Cà chua" (cà chua thường), không bao gồm cà chua bi.',
      },
    ],
    imageUrls: ['https://images.unsplash.com/photo-1592841200221-a6898f307baa?w=200&q=70'],
    status: 'OUT_OF_STOCK',
    createdAt: '2026-09-15T08:00:00',
    updatedAt: '2026-11-01T14:00:00',
  },
  {
    id: 3,
    name: 'Atiso tươi',
    categoryId: 5,
    categoryName: 'Đặc sản OCOP',
    price: 85000,
    unit: 'KG',
    region: 'Lâm Đồng',
    season: 'SPRING',
    certifications: [],
    certificationLinks: [],
    imageUrls: [],
    status: 'HIDDEN',
    createdAt: '2026-08-20T08:00:00',
    updatedAt: '2026-08-20T08:00:00',
  },
];

const delay = <T,>(value: T, ms = 350) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));

const fromPayload = (p: VendorProductPayload, base?: VendorProduct): VendorProduct => {
  const { certificationLinks: linkPayload, variants: variantPayload, ...rest } = p;
  const links = buildLinks(linkPayload, base?.certificationLinks ?? []);
  const variants = (variantPayload ?? []).map((v) => ({ ...v, id: v.id ?? mockVariantSeq++ }));
  return {
    ...base,
    ...rest,
    variants,
    price: variants.length ? Math.min(...variants.map((v) => v.price)) : p.price,
    id: base?.id ?? mockSeq++,
    status: p.status ?? base?.status ?? 'AVAILABLE',
    certificationLinks: links,
    certifications: verifiedTypes(links),
    createdAt: base?.createdAt ?? new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
};

const notFound = () => new Error('Không tìm thấy sản phẩm');

// ===== Service =====

export const vendorProductService = {
  /** GET /api/v1/vendor/products — sản phẩm của gian hàng đang đăng nhập */
  list: async (): Promise<VendorProduct[]> => {
    if (VENDOR_PRODUCTS_MOCK) return delay([...mockProducts]);
    const res = await request<ApiResponse<{ content: VendorProduct[] }>>('/vendor/products?size=100');
    return res.data?.content ?? [];
  },

  /** Chứng nhận của gian hàng (mọi trạng thái) — xem vendorCertificationService */
  myCertifications: (): Promise<VendorCertificationInfo[]> => vendorCertificationService.list(),

  /** POST /api/v1/vendor/products */
  create: async (payload: VendorProductPayload, categoryName?: string): Promise<VendorProduct> => {
    if (VENDOR_PRODUCTS_MOCK) {
      const created = fromPayload(payload);
      created.categoryName = categoryName;
      mockProducts = [created, ...mockProducts];
      return delay(created);
    }
    const res = await request<ApiResponse<VendorProduct>>('/vendor/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  /** PUT /api/v1/vendor/products/{id} */
  update: async (id: number, payload: VendorProductPayload, categoryName?: string): Promise<VendorProduct> => {
    if (VENDOR_PRODUCTS_MOCK) {
      const current = mockProducts.find((p) => p.id === id);
      if (!current) throw notFound();
      const updated = fromPayload(payload, current);
      updated.categoryName = categoryName ?? current.categoryName;
      mockProducts = mockProducts.map((p) => (p.id === id ? updated : p));
      return delay(updated);
    }
    const res = await request<ApiResponse<VendorProduct>>(`/vendor/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  /** PATCH /api/v1/vendor/products/{id}/status — đổi trạng thái nhanh (ẩn / hiện / hết hàng) */
  updateStatus: async (id: number, status: ProductStatus): Promise<VendorProduct> => {
    if (VENDOR_PRODUCTS_MOCK) {
      const current = mockProducts.find((p) => p.id === id);
      if (!current) throw notFound();
      const updated = { ...current, status, updatedAt: new Date().toISOString() };
      mockProducts = mockProducts.map((p) => (p.id === id ? updated : p));
      return delay(updated, 200);
    }
    const res = await request<ApiResponse<VendorProduct>>(`/vendor/products/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    return res.data;
  },

  /** DELETE /api/v1/vendor/products/{id} (xóa mềm) */
  remove: async (id: number): Promise<void> => {
    if (VENDOR_PRODUCTS_MOCK) {
      mockProducts = mockProducts.filter((p) => p.id !== id);
      return delay(undefined, 200);
    }
    await request<ApiResponse<void>>(`/vendor/products/${id}`, { method: 'DELETE' });
  },
};
