import { request } from './apiClient';
import type { VendorCertificationInfo, VendorCertificationPayload } from '../types/vendorProduct';

interface ApiResponse<T> {
  status: string;
  message: string;
  data: T;
}

/**
 * Backend CHƯA có /api/v1/vendor/me/certifications → tạm dùng dữ liệu giả trong bộ nhớ.
 * Khi backend xong: đổi thành false. (Dữ liệu mock mất khi tải lại trang.)
 */
export const VENDOR_CERTS_MOCK = false;

// ===== Mock store (dùng chung với vendorProductService) =====

let mockSeq = 5;
let mockCertifications: VendorCertificationInfo[] = [
  {
    id: 1,
    type: 'VIETGAP',
    certificateCode: 'VG-LD-2025-0141',
    issuer: 'Sở NN&PTNT Lâm Đồng',
    issueDate: '2025-06-01',
    expiryDate: '2028-06-01',
    documentUrl: 'https://example.com/docs/vietgap.pdf',
    status: 'APPROVED',
    scopeItems: ['Cải bó xôi', 'Xà lách', 'Cà chua'],
    createdAt: '2025-06-05T08:00:00',
  },
  {
    id: 2,
    type: 'ORGANIC',
    certificateCode: 'ORG-LD-2025-0032',
    issuer: 'Tổ chức chứng nhận hữu cơ Việt Nam',
    issueDate: '2025-03-15',
    expiryDate: new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10), // sắp hết hạn
    documentUrl: 'https://example.com/docs/organic.pdf',
    status: 'APPROVED',
    scopeItems: ['Rau ăn lá các loại'],
    createdAt: '2025-03-20T08:00:00',
  },
  {
    id: 3,
    type: 'OCOP',
    certificateCode: 'OCOP-LD-2026-0007',
    issuer: 'UBND tỉnh Lâm Đồng',
    issueDate: '2026-10-01',
    documentUrl: 'https://example.com/docs/ocop.pdf',
    status: 'PENDING',
    scopeItems: ['Atiso tươi', 'Trà atiso túi lọc'],
    createdAt: '2026-11-08T08:00:00',
  },
  {
    id: 4,
    type: 'GLOBALGAP',
    certificateCode: 'GG-LD-2024-0099',
    issuer: 'GLOBALG.A.P. Việt Nam',
    issueDate: '2024-01-10',
    expiryDate: '2026-01-10',
    documentUrl: 'https://example.com/docs/globalgap.jpg',
    status: 'REJECTED',
    rejectionReason: 'Ảnh giấy chứng nhận bị mờ, không đọc được mã số. Vui lòng tải lại bản rõ hơn.',
    scopeItems: ['Dâu tây'],
    createdAt: '2026-10-20T08:00:00',
  },
];

/** Cho vendorProductService (mock) tra loại chứng nhận theo id */
export const getMockCertifications = () => mockCertifications;

const delay = <T,>(value: T, ms = 300) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));

const fromPayload = (p: VendorCertificationPayload, base?: VendorCertificationInfo): VendorCertificationInfo => ({
  id: base?.id ?? mockSeq++,
  type: p.certificationType,
  certificateCode: p.certificateCode,
  issuer: p.issuer ?? null,
  issueDate: p.issueDate ?? null,
  expiryDate: p.expiryDate ?? null,
  documentUrl: p.documentUrl,
  scopeItems: p.scopeItems,
  status: 'PENDING', // nộp mới / sửa lại đều phải chờ duyệt
  rejectionReason: null,
  createdAt: base?.createdAt ?? new Date().toISOString(),
});

export const vendorCertificationService = {
  /** GET /api/v1/vendor/me/certifications */
  list: async (): Promise<VendorCertificationInfo[]> => {
    if (VENDOR_CERTS_MOCK) return delay([...mockCertifications]);
    const res = await request<ApiResponse<VendorCertificationInfo[]>>('/vendor/me/certifications');
    return res.data ?? [];
  },

  /** POST /api/v1/vendor/me/certifications */
  create: async (payload: VendorCertificationPayload): Promise<VendorCertificationInfo> => {
    if (VENDOR_CERTS_MOCK) {
      const created = fromPayload(payload);
      mockCertifications = [created, ...mockCertifications];
      return delay(created);
    }
    const res = await request<ApiResponse<VendorCertificationInfo>>('/vendor/me/certifications', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  /** PUT /api/v1/vendor/me/certifications/{id} — chỉ khi đang Chờ duyệt / Bị từ chối */
  update: async (id: number, payload: VendorCertificationPayload): Promise<VendorCertificationInfo> => {
    if (VENDOR_CERTS_MOCK) {
      const current = mockCertifications.find((c) => c.id === id);
      if (!current) throw new Error('Không tìm thấy chứng nhận');
      const updated = fromPayload(payload, current);
      mockCertifications = mockCertifications.map((c) => (c.id === id ? updated : c));
      return delay(updated);
    }
    const res = await request<ApiResponse<VendorCertificationInfo>>(`/vendor/me/certifications/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  /** DELETE /api/v1/vendor/me/certifications/{id} — chỉ khi đang Chờ duyệt / Bị từ chối */
  remove: async (id: number): Promise<void> => {
    if (VENDOR_CERTS_MOCK) {
      mockCertifications = mockCertifications.filter((c) => c.id !== id);
      return delay(undefined, 200);
    }
    await request<ApiResponse<void>>(`/vendor/me/certifications/${id}`, { method: 'DELETE' });
  },
};
