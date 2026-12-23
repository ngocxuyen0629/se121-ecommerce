import { request } from './apiClient';

export type UploadType = 'AVATAR' | 'PRODUCT_IMAGE' | 'VENDOR_DOCUMENT' | 'CERTIFICATION';

export interface UploadedFile {
  url: string;
  publicId: string;
  fileName: string;
  size: number;
}

// Khớp với UploadSignatureResponse ở backend
interface UploadSignature {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  allowedFormats: string;
  signature: string;
  maxSizeMb: number;
}

interface ApiResponse<T> {
  status: string;
  message: string;
  data: T;
}

export const uploadService = {
  /**
   * Upload thẳng lên Cloudinary bằng chữ ký do backend cấp.
   * 1. GET /api/v1/files/upload-signature?type=...  (backend ký bằng API Secret)
   * 2. POST https://api.cloudinary.com/v1_1/{cloudName}/auto/upload  (file không đi qua backend)
   */
  upload: async (file: File, type: UploadType): Promise<UploadedFile> => {
    const sig = (await request<ApiResponse<UploadSignature>>(`/files/upload-signature?type=${type}`)).data;

    // Cloudinary không ký được giới hạn dung lượng nên kiểm tra ở đây
    if (file.size > sig.maxSizeMb * 1024 * 1024) {
      throw new Error(`File vượt quá dung lượng cho phép (tối đa ${sig.maxSizeMb}MB)`);
    }

    // Gửi đúng các tham số đã ký, sai một ký tự là Cloudinary từ chối
    const form = new FormData();
    form.append('file', file);
    form.append('api_key', sig.apiKey);
    form.append('timestamp', String(sig.timestamp));
    form.append('folder', sig.folder);
    form.append('allowed_formats', sig.allowedFormats);
    form.append('signature', sig.signature);

    // Gọi fetch thuần, không qua apiClient (không gửi JWT và Content-Type JSON cho Cloudinary)
    let res: Response;
    try {
      res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/auto/upload`, {
        method: 'POST',
        body: form,
      });
    } catch {
      throw new Error('Không kết nối được tới máy chủ lưu trữ ảnh, vui lòng thử lại');
    }

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.error?.message || 'Tải tệp lên thất bại');
    }

    return {
      url: data.secure_url,
      publicId: data.public_id,
      fileName: file.name,
      size: data.bytes ?? file.size,
    };
  },
};
