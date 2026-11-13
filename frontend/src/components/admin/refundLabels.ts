import type { RefundReason } from '../../types/admin';

// Nhãn tiếng Việt cho lý do hoàn tiền
export const REFUND_REASON_LABELS: Record<RefundReason, string> = {
  ORDER_CANCELLED: 'Đơn đã thanh toán bị hủy',
  MANUAL: 'Admin hoàn thủ công',
  LATE_PAYMENT: 'Tiền về sau khi đơn đã hủy',
  DUPLICATE_PAYMENT: 'Chuyển khoản trùng',
  UNDERPAYMENT: 'Chuyển thiếu tiền',
  OVERPAYMENT: 'Chuyển thừa tiền',
};

// Lý do hoàn trừ vào khoản thanh toán của đơn (giới hạn bởi số tiền đã trả)
export const PAYMENT_REFUND_REASONS: RefundReason[] = ['ORDER_CANCELLED', 'MANUAL'];
