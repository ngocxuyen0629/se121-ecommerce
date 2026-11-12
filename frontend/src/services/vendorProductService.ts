import { request } from './apiClient';
import type {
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
 * Backend CHƯA có /api/v1/vendor/products và /vendor/me/certifications → tạm dùng dữ liệu giả
 * trong bộ nhớ để xem giao diện. Khi backend xong: đổi thành false, không cần sửa component.
 * (Dữ liệu mock mất khi tải lại trang.)
 */
export const VENDOR_PRODUCTS_MOCK = true;

// ===== Mock store =====

const mockCertifications: VendorCertificationInfo[] = [
  { id: 1, type: 'VIETGAP', certificateCode: 'VG-LD-2025-0141', issuer: 'Sở NN&PTNT Lâm Đồng', expiryDate: '2028-06-01', status: 'APPROVED' },
  { id: 2, type: 'ORGANIC', certificateCode: 'ORG-LD-2025-0032', issuer: 'Tổ chức chứng nhận hữu cơ Việt Nam', expiryDate: '2028-03-15', status: 'APPROVED' },
  { id: 3, type: 'OCOP', certificateCode: 'OCOP-LD-2026-0007', issuer: 'UBND tỉnh Lâm Đồng', status: 'PENDING' },
];

const certTypes = (ids: number[] = []) =>
  mockCertifications.filter((c) => ids.includes(c.id)).map((c) => c.type);

let mockSeq = 4;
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
    vendorCertificationIds: [1, 2],
    certifications: ['VIETGAP', 'ORGANIC'],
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
    vendorCertificationIds: [1],
    certifications: ['VIETGAP'],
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
    vendorCertificationIds: [],
    certifications: [],
    imageUrls: [],
    status: 'HIDDEN',
    createdAt: '2026-08-20T08:00:00',
    updatedAt: '2026-08-20T08:00:00',
  },
];

const delay = <T,>(value: T, ms = 350) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));

const fromPayload = (p: VendorProductPayload, base?: VendorProduct): VendorProduct => ({
  ...base,
  ...p,
  id: base?.id ?? mockSeq++,
  status: p.status ?? base?.status ?? 'AVAILABLE',
  certifications: certTypes(p.vendorCertificationIds),
  createdAt: base?.createdAt ?? new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

const notFound = () => new Error('Không tìm thấy sản phẩm');

// ===== Service =====

export const vendorProductService = {
  /** GET /api/v1/vendor/products — sản phẩm của gian hàng đang đăng nhập */
  list: async (): Promise<VendorProduct[]> => {
    if (VENDOR_PRODUCTS_MOCK) return delay([...mockProducts]);
    const res = await request<ApiResponse<{ content: VendorProduct[] }>>('/vendor/products?size=100');
    return res.data?.content ?? [];
  },

  /** GET /api/v1/vendor/me/certifications — chứng nhận của gian hàng (mọi trạng thái) */
  myCertifications: async (): Promise<VendorCertificationInfo[]> => {
    if (VENDOR_PRODUCTS_MOCK) return delay([...mockCertifications], 200);
    const res = await request<ApiResponse<VendorCertificationInfo[]>>('/vendor/me/certifications');
    return res.data ?? [];
  },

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
