import { useCallback, useEffect, useState, type FC } from 'react';
import { ArrowLeft, ShoppingBag } from 'lucide-react';
import {
  shoppingService,
  isLoggedIn,
  formatVnd,
  UNIT_LABELS,
  type Cart,
} from '../services/shoppingService';
import './ShoppingPages.css';

interface CartPageProps {
  onNavigateHome: () => void;
  onNavigateAuth: () => void;
  onNavigateCheckout: () => void;
}

export const CartPage: FC<CartPageProps> = ({ onNavigateHome, onNavigateAuth, onNavigateCheckout }) => {
  const [cart, setCart] = useState<Cart | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const loggedIn = isLoggedIn();

  const load = useCallback(async () => {
    try {
      setCart(await shoppingService.getCart());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tải được giỏ hàng');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (loggedIn) load();
    else setLoading(false);
  }, [loggedIn, load]);

  const run = async (action: () => Promise<Cart>) => {
    setError(null);
    try {
      setCart(await action());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Thao tác thất bại');
    }
  };

  const hasUnavailable = cart?.items.some((i) => !i.available) ?? false;
  const hasItems = !!cart && cart.items.length > 0;

  return (
    <div className="shop-page">
      <div className="shop-page__bar">
        <button type="button" onClick={onNavigateHome}>
          <ArrowLeft size={18} /> Tiếp tục mua sắm
        </button>
        <h1 className="shop-page__title">Giỏ hàng</h1>
      </div>

      {!loggedIn ? (
        <div className="shop-card shop-empty" style={{ maxWidth: 480, margin: '40px auto' }}>
          <ShoppingBag size={40} />
          <p>Vui lòng đăng nhập để xem giỏ hàng của bạn.</p>
          <button type="button" className="shop-btn" onClick={onNavigateAuth}>Đăng nhập</button>
        </div>
      ) : loading ? (
        <div className="shop-empty">Đang tải giỏ hàng...</div>
      ) : (
        <div className="shop-page__container">
          <div className="shop-card">
            {error && <div className="shop-error">{error}</div>}
            {!hasItems ? (
              <div className="shop-empty">
                <ShoppingBag size={40} />
                <p>Giỏ hàng của bạn đang trống.</p>
                <button type="button" className="shop-btn" onClick={onNavigateHome}>Chọn nông sản</button>
              </div>
            ) : (
              cart!.items.map((item) => (
                <div className="cart-row" key={item.id}>
                  <img src={item.imageUrl || ''} alt={item.productName} />
                  <div>
                    <div className="cart-row__name">{item.productName}</div>
                    <div className="cart-row__meta">
                      {formatVnd(item.unitPrice)} / {UNIT_LABELS[item.unit] ?? item.unit}
                    </div>
                    {!item.available && (
                      <div className="cart-row__warn">Sản phẩm hiện không còn bán, vui lòng xóa khỏi giỏ.</div>
                    )}
                    <div className="qty" style={{ marginTop: 8 }}>
                      <button
                        type="button"
                        disabled={item.quantity <= 1}
                        onClick={() => run(() => shoppingService.updateQuantity(item.id, item.quantity - 1))}
                      >
                        −
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => run(() => shoppingService.updateQuantity(item.id, item.quantity + 1))}
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <div className="cart-row__right">
                    <strong>{formatVnd(item.lineTotal)}</strong>
                    <button
                      type="button"
                      className="cart-row__remove"
                      onClick={() => run(() => shoppingService.removeItem(item.id))}
                    >
                      Xóa
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="shop-card">
            <h3>Tóm tắt đơn hàng</h3>
            <div className="sum-line">
              <span>Tạm tính ({cart?.totalItems ?? 0} sản phẩm)</span>
              <span>{formatVnd(cart?.subtotal ?? 0)}</span>
            </div>
            <p className="cart-row__meta">Phí vận chuyển và mã giảm giá được tính ở bước thanh toán.</p>
            <button
              type="button"
              className="shop-btn"
              disabled={!hasItems || hasUnavailable}
              onClick={onNavigateCheckout}
            >
              Tiến hành thanh toán
            </button>
            {hasItems && (
              <button
                type="button"
                className="shop-btn shop-btn--ghost"
                style={{ marginTop: 8 }}
                onClick={() => run(() => shoppingService.clearCart())}
              >
                Xóa toàn bộ giỏ hàng
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
export default CartPage;
