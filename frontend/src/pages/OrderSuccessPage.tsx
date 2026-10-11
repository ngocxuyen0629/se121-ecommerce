import { useEffect, useState, type FC } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { shoppingService, formatVnd, UNIT_LABELS, type Order } from '../services/shoppingService';
import './ShoppingPages.css';

interface OrderSuccessPageProps {
  orderId: number;
  onNavigateHome: () => void;
  onNavigateOrders: () => void;
}

export const OrderSuccessPage: FC<OrderSuccessPageProps> = ({ orderId, onNavigateHome, onNavigateOrders }) => {
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    shoppingService
      .getOrder(orderId)
      .then(setOrder)
      .catch((e) => setError(e instanceof Error ? e.message : 'Không tải được đơn hàng'));
  }, [orderId]);

  return (
    <div className="shop-page">
      <div className="shop-card success-box">
        <CheckCircle2 size={56} className="success-box__icon" />
        <h2>Đặt hàng thành công!</h2>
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
                Thanh toán: {order.paymentMethod === 'COD' ? 'Khi nhận hàng (COD)' : 'Trực tuyến (giả lập)'} · Trạng thái: {order.status}
              </p>
            </div>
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
