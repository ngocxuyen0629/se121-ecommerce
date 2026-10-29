import type { ProductSummary } from './shoppingService';

// AI chạy thành service riêng (thư mục /ai), không đi qua backend chính
const AI_BASE_URL = import.meta.env.VITE_AI_BASE_URL || 'http://localhost:8090';

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatProductCard {
  id: number;
  name: string;
  price: number;
  unit: string;
  imageUrl: string | null;
}

export interface ChatReply {
  reply: string;
  products: ChatProductCard[];
}

async function aiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  // Token được chuyển tiếp để AI service gọi API backend thay mặt khách (tra đơn hàng, gợi ý theo lịch sử mua)
  const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
  let res: Response;
  try {
    res = await fetch(`${AI_BASE_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch {
    throw new Error('Không thể kết nối đến trợ lý AI. Bạn vui lòng thử lại sau nhé!');
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(body?.message || `Trợ lý AI lỗi (HTTP ${res.status})`);
  }
  return body as T;
}

export const aiService = {
  chat: (message: string, history: ChatTurn[]) =>
    aiRequest<ChatReply>('/chat', {
      method: 'POST',
      body: JSON.stringify({ message, history }),
    }),

  // Sản phẩm liên quan (content-based) cho trang chi tiết
  relatedProducts: (productId: number, limit = 4) =>
    aiRequest<ProductSummary[]>(`/products/${productId}/recommendations?limit=${limit}`),

  // Gợi ý theo lịch sử mua (cần đăng nhập)
  recommendForMe: (limit = 8) => aiRequest<ProductSummary[]>(`/recommendations?limit=${limit}`),
};
