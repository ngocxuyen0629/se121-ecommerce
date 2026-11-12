import { request } from './apiClient';
import type { OrderStatus, PaymentMethod, VendorOrderPart } from './shoppingService';

interface ApiResponse<T> {
  status: string;
  message: string;
  data: T;
}

/** Đơn con của gian hàng, kèm thông tin người nhận và thanh toán để nhà vườn giao hàng */
export interface VendorOrder extends VendorOrderPart {
  receiverName: string;
  receiverPhone: string;
  shippingAddress: string;
  note: string | null;
  paymentMethod: PaymentMethod;
  paymentStatus: 'PENDING' | 'SUCCESS' | 'FAILED' | 'CANCELLED' | 'REFUNDED';
}

export interface VendorOrderPage {
  content: VendorOrder[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface VendorOrderCounts {
  all: number;
  byStatus: Record<OrderStatus, number>;
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  PROCESSING: 'Đang chuẩn bị',
  SHIPPING: 'Đang giao',
  DELIVERED: 'Đã giao',
  CANCELLED: 'Đã hủy',
};

export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  COD: 'Thanh toán khi nhận hàng',
  BANK_TRANSFER: 'Chuyển khoản',
  VNPAY: 'VNPAY',
  MOMO: 'MoMo',
  CARD: 'Thẻ',
  MOCK_ONLINE: 'Thanh toán trực tuyến',
};

export const vendorOrderService = {
  list: async (status?: OrderStatus | null, page = 0, size = 20): Promise<VendorOrderPage> => {
    const q = new URLSearchParams({ page: String(page), size: String(size) });
    if (status) q.set('status', status);
    return (await request<ApiResponse<VendorOrderPage>>(`/vendor/orders?${q.toString()}`)).data;
  },

  counts: async (): Promise<VendorOrderCounts> =>
    (await request<ApiResponse<VendorOrderCounts>>('/vendor/orders/counts')).data,

  get: async (id: number): Promise<VendorOrder> =>
    (await request<ApiResponse<VendorOrder>>(`/vendor/orders/${id}`)).data,

  updateStatus: async (id: number, status: OrderStatus, reason?: string): Promise<VendorOrder> =>
    (
      await request<ApiResponse<VendorOrder>>(`/vendor/orders/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, reason: reason ?? null }),
      })
    ).data,
};
