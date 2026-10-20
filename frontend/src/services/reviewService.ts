import { request } from './apiClient';
import type { ApiResponse } from './addressService';

export interface Review {
  id: number;
  productId: number;
  userName: string;
  userAvatar?: string;
  rating: number;
  comment?: string;
  createdAt: string;
  verifiedPurchase: boolean;
}

export interface ReviewSummary {
  average: number;
  total: number;
  // key = số sao
  distribution: Record<string, number>;
}

export interface ReviewPage {
  summary: ReviewSummary;
  reviews: {
    content: Review[];
    page: number;
    size: number;
    totalElements: number;
    totalPages: number;
  };
}

export interface ReviewEligibility {
  canReview: boolean;
  reason?: 'NOT_DELIVERED' | 'ALREADY_REVIEWED';
}

export const reviewService = {
  list: async (productId: number, opts: { rating?: number; page?: number; size?: number } = {}): Promise<ReviewPage> => {
    const q = new URLSearchParams();
    if (opts.rating) q.set('rating', String(opts.rating));
    q.set('page', String(opts.page ?? 0));
    q.set('size', String(opts.size ?? 5));
    return (await request<ApiResponse<ReviewPage>>(`/products/${productId}/reviews?${q}`)).data;
  },

  eligibility: async (productId: number): Promise<ReviewEligibility> =>
    (await request<ApiResponse<ReviewEligibility>>(`/reviews/eligibility?productId=${productId}`)).data,

  create: async (productId: number, rating: number, comment: string): Promise<Review> =>
    (
      await request<ApiResponse<Review>>(`/reviews/products/${productId}`, {
        method: 'POST',
        body: JSON.stringify({ rating, comment }),
      })
    ).data,
};
