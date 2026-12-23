import { useEffect, useState, type FC } from 'react';
import { CheckCircle2, Check, Copy, XCircle } from 'lucide-react';
import { shoppingService, formatVnd, UNIT_LABELS, type Order } from '../services/shoppingService';
import './ShoppingPages.css';

interface OrderSuccessPageProps {
  orderId: number;
  onNavigateHome: () => void;
  onNavigateOrders: () => void;
}

const POLL_MS = 5000;

// Nút sao chép nhanh cho số tài khoản / số tiền / nội dung chuyển khoản
const CopyButton: FC<{ value: string; label: string }> = ({ value, label }) => {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="bank-copy"
      aria-label={`Sao chép ${label}`}
      onClick={() => {
        void navigator.clipboard?.writeText(value).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
    </button>
  );
};

export const OrderSuccessPage: FC<OrderSuccessPageProps> = ({ orderId, onNavigateHome, onNavigateOrders }) => {
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    shoppingService
      .getOrder(orderId)
      .then(setOrder)
      .catch((e) => setError(e instanceof Error ? e.message : 'Không tải được đơn hàng'));
  }, [orderId]);

  // Đơn chuyển khoản chưa thanh toán: hỏi lại backend định kỳ, tiền về là cập nhật ngay (backend xác nhận qua webhook ngân hàng)
  const isCancelled = order?.status === 'CANCELLED';
  const awaitingTransfer =
    !isCancelled && order?.payment?.method === 'BANK_TRANSFER' && order.payment.status === 'PENDING';
  useEffect(() => {
    if (!awaitingTransfer) return;
    const timer = setInterval(() => {
      shoppingService.getOrder(orderId).then(setOrder).catch(() => {});
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [awaitingTransfer, orderId]);

  const pay = order?.payment;

  return (
    <div className="shop-page">
      <div className="shop-card success-box">
        {isCancelled ? <XCircle size={56} className="success-box__icon" /> : <CheckCircle2 size={56} className="success-box__icon" />}
        <h2>{isCancelled ? 'Đơn hàng đã bị hủy' : 'Đặt hàng thành công!'}</h2>
        {isCancelled && (
          <div className="shop-error" role="status">
            Đơn hàng này đã bị hủy nên không thể thanh toán. Vui lòng không chuyển khoản; nếu đã chuyển, hãy liên hệ cửa hàng để được hoàn tiền.
          </div>
        )}
        {error && <div className="shop-error">{error}</div>}
        {order && (
          <>
            <div className="cart-row__meta">Mã đơn hàng</div>
            <div className="success-code">{order.orderCode}</div>
            <div style={{ textAlign: 'left' }}>
              <p className="cart-row__meta">
                Giao tới: {order.receiverName} · {order.receiverPhone}<br />
                {order.shippingAddress}
              </p>
              {order.items.map((i) => (
                <div className="sum-line" key={i.productId}>
                  <span>{i.productName} × {i.quantity} {UNIT_LABELS[i.unit] ?? i.unit}</span>
                  <span>{formatVnd(i.lineTotal)}</span>
                </div>
              ))}
              <div className="sum-line"><span>Tạm tính</span><span>{formatVnd(order.subtotal)}</span></div>
              {order.discountAmount > 0 && (
                <div className="sum-line sum-line--discount">
                  <span>Giảm giá ({order.voucherCode})</span><span>-{formatVnd(order.discountAmount)}</span>
                </div>
              )}
              <div className="sum-line">
                <span>Phí vận chuyển</span>
                <span>{order.shippingFee === 0 ? 'Miễn phí' : formatVnd(order.shippingFee)}</span>
              </div>
              <div className="sum-line sum-line--total"><span>Tổng cộng</span><span>{formatVnd(order.totalAmount)}</span></div>
              <p className="cart-row__meta">
                Thanh toán:{' '}
                {order.paymentMethod === 'COD'
                  ? 'Khi nhận hàng (COD)'
                  : order.paymentMethod === 'BANK_TRANSFER'
                    ? 'Chuyển khoản ngân hàng'
                    : 'Trực tuyến (giả lập)'}{' '}
                · Trạng thái: {order.status}
              </p>
            </div>

            {pay?.method === 'BANK_TRANSFER' && pay.status === 'SUCCESS' && (
              <div className="bank-box bank-box--paid" role="status">
                <CheckCircle2 size={20} /> Đã nhận thanh toán {formatVnd(pay.amount)}. Cảm ơn bạn!
              </div>
            )}

            {awaitingTransfer && pay && (
              <div className="bank-box">
                <h3>Quét mã để thanh toán</h3>
                {pay.qrImage && <img className="bank-box__qr" src={pay.qrImage} alt="Mã VietQR thanh toán đơn hàng" />}
                <p className="cart-row__meta">
                  Mở app ngân hàng, quét mã VietQR: số tiền và nội dung chuyển khoản được điền sẵn.
                </p>
                <dl className="bank-box__info">
                  <div><dt>Ngân hàng</dt><dd>{pay.bank?.bankName || pay.bank?.bin}</dd></div>
                  <div>
                    <dt>Số tài khoản</dt>
                    <dd>{pay.bank?.accountNumber} <CopyButton value={pay.bank?.accountNumber ?? ''} label="số tài khoản" /></dd>
                  </div>
                  <div><dt>Chủ tài khoản</dt><dd>{pay.bank?.accountName}</dd></div>
                  <div>
                    <dt>Số tiền</dt>
                    <dd>{formatVnd(pay.amount)} <CopyButton value={String(Math.round(pay.amount))} label="số tiền" /></dd>
                  </div>
                  <div>
                    <dt>Nội dung</dt>
                    <dd><strong>{pay.transferContent}</strong> <CopyButton value={pay.transferContent ?? ''} label="nội dung chuyển khoản" /></dd>
                  </div>
                </dl>
                <p className="bank-box__hint">
                  Vui lòng giữ nguyên nội dung chuyển khoản để hệ thống tự xác nhận. Trang sẽ tự cập nhật khi nhận được tiền.
                </p>
              </div>
            )}
          </>
        )}
        <div className="success-actions">
          <button type="button" className="shop-btn shop-btn--ghost" onClick={onNavigateOrders}>Xem đơn hàng của tôi</button>
          <button type="button" className="shop-btn" onClick={onNavigateHome}>Tiếp tục mua sắm</button>
        </div>
      </div>
    </div>
  );
};
export default OrderSuccessPage;
