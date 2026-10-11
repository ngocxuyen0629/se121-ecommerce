import { useEffect, useState, type FC } from 'react';
import { ArrowLeft } from 'lucide-react';
import { addressService } from '../services/addressService';
import {
  shoppingService,
  isLoggedIn,
  formatVnd,
  type Cart,
  type CheckoutPreview,
  type Order,
  type PaymentMethod,
} from '../services/shoppingService';
import type { AddressItem } from '../types/profile';
import './ShoppingPages.css';

interface CheckoutPageProps {
  onNavigateCart: () => void;
  onNavigateAuth: () => void;
  onNavigateProfileAddress: () => void;
  onOrderCreated: (order: Order) => void;
}

const PAYMENTS: { id: PaymentMethod; title: string; desc: string }[] = [
  { id: 'COD', title: 'Thanh toán khi nhận hàng (COD)', desc: 'Trả tiền mặt khi shipper giao hàng.' },
  { id: 'MOCK_ONLINE', title: 'Thanh toán trực tuyến (giả lập)', desc: 'Mô phỏng thanh toán điện tử để demo.' },
];

export const CheckoutPage: FC<CheckoutPageProps> = ({
  onNavigateCart,
  onNavigateAuth,
  onNavigateProfileAddress,
  onOrderCreated,
}) => {
  const [cart, setCart] = useState<Cart | null>(null);
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [addressId, setAddressId] = useState<number | null>(null);
  const [payment, setPayment] = useState<PaymentMethod>('COD');
  const [note, setNote] = useState('');
  const [voucherInput, setVoucherInput] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState<string | undefined>();
  const [preview, setPreview] = useState<CheckoutPreview | null>(null);
  const [voucherError, setVoucherError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const loggedIn = isLoggedIn();

  useEffect(() => {
    if (!loggedIn) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const [c, addrs, p] = await Promise.all([
          shoppingService.getCart(),
          addressService.getMyAddresses(),
          shoppingService.previewCheckout(),
        ]);
        setCart(c);
        setAddresses(addrs);
        setPreview(p);
        const def = addrs.find((a) => a.isDefault) ?? addrs[0];
        if (def) setAddressId(def.id);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Không tải được dữ liệu thanh toán');
      } finally {
        setLoading(false);
      }
    })();
  }, [loggedIn]);

  const applyVoucher = async () => {
    const code = voucherInput.trim();
    if (!code) return;
    setVoucherError(null);
    try {
      setPreview(await shoppingService.previewCheckout(code));
      setAppliedVoucher(code);
    } catch (e) {
      setVoucherError(e instanceof Error ? e.message : 'Không áp dụng được mã giảm giá');
    }
  };

  const removeVoucher = async () => {
    setAppliedVoucher(undefined);
    setVoucherInput('');
    setVoucherError(null);
    try {
      setPreview(await shoppingService.previewCheckout());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tính được tổng tiền');
    }
  };

  const confirm = async () => {
    if (!addressId) {
      setError('Vui lòng chọn địa chỉ nhận hàng');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const order = await shoppingService.createOrder({
        addressId,
        paymentMethod: payment,
        voucherCode: appliedVoucher,
        note: note.trim() || undefined,
      });
      onOrderCreated(order);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Đặt hàng thất bại');
      setSubmitting(false);
    }
  };

  const empty = !!cart && cart.items.length === 0;

  return (
    <div className="shop-page">
      <div className="shop-page__bar">
        <button type="button" onClick={onNavigateCart}>
          <ArrowLeft size={18} /> Quay lại giỏ hàng
        </button>
        <h1 className="shop-page__title">Thanh toán</h1>
      </div>

      {!loggedIn ? (
        <div className="shop-card shop-empty" style={{ maxWidth: 480, margin: '40px auto' }}>
          <p>Vui lòng đăng nhập để thanh toán.</p>
          <button type="button" className="shop-btn" onClick={onNavigateAuth}>Đăng nhập</button>
        </div>
      ) : loading ? (
        <div className="shop-empty">Đang tải...</div>
      ) : empty ? (
        <div className="shop-card shop-empty" style={{ maxWidth: 480, margin: '40px auto' }}>
          <p>Giỏ hàng trống, không có gì để thanh toán.</p>
          <button type="button" className="shop-btn" onClick={onNavigateCart}>Về giỏ hàng</button>
        </div>
      ) : (
        <div className="shop-page__container">
          <div style={{ display: 'grid', gap: 16 }}>
            <div className="shop-card">
              <h3>1. Địa chỉ nhận hàng</h3>
              {addresses.length === 0 ? (
                <>
                  <p className="cart-row__meta">Bạn chưa có địa chỉ nào.</p>
                  <button type="button" className="shop-btn shop-btn--ghost" onClick={onNavigateProfileAddress}>
                    Thêm địa chỉ trong hồ sơ
                  </button>
                </>
              ) : (
                addresses.map((a) => (
                  <label key={a.id} className={`choice ${addressId === a.id ? 'choice--active' : ''}`}>
                    <input type="radio" name="address" checked={addressId === a.id} onChange={() => setAddressId(a.id)} />
                    <div>
                      <div className="choice__title">
                        {a.receiverName} · {a.receiverPhone} {a.isDefault && '(Mặc định)'}
                      </div>
                      <div className="cart-row__meta">{a.detailAddress}</div>
                    </div>
                  </label>
                ))
              )}
            </div>

            <div className="shop-card">
              <h3>2. Phương thức thanh toán</h3>
              {PAYMENTS.map((p) => (
                <label key={p.id} className={`choice ${payment === p.id ? 'choice--active' : ''}`}>
                  <input type="radio" name="payment" checked={payment === p.id} onChange={() => setPayment(p.id)} />
                  <div>
                    <div className="choice__title">{p.title}</div>
                    <div className="cart-row__meta">{p.desc}</div>
                  </div>
                </label>
              ))}
            </div>

            <div className="shop-card">
              <h3>3. Ghi chú</h3>
              <textarea
                className="shop-textarea"
                rows={3}
                placeholder="Ghi chú cho người bán/shipper (không bắt buộc)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>

          <div className="shop-card">
            <h3>Đơn hàng ({cart?.totalItems ?? 0} sản phẩm)</h3>
            {cart?.items.map((i) => (
              <div className="sum-line" key={i.id}>
                <span>{i.productName} × {i.quantity}</span>
                <span>{formatVnd(i.lineTotal)}</span>
              </div>
            ))}

            <div className="voucher-box">
              <input
                placeholder="Mã giảm giá"
                value={voucherInput}
                disabled={!!appliedVoucher}
                onChange={(e) => setVoucherInput(e.target.value)}
              />
              {appliedVoucher ? (
                <button type="button" onClick={removeVoucher}>Bỏ</button>
              ) : (
                <button type="button" onClick={applyVoucher}>Áp dụng</button>
              )}
            </div>
            {voucherError && <div className="shop-error">{voucherError}</div>}

            {preview && (
              <>
                <div className="sum-line"><span>Tạm tính</span><span>{formatVnd(preview.subtotal)}</span></div>
                {preview.discountAmount > 0 && (
                  <div className="sum-line sum-line--discount">
                    <span>Giảm giá ({preview.voucherCode})</span>
                    <span>-{formatVnd(preview.discountAmount)}</span>
                  </div>
                )}
                <div className="sum-line">
                  <span>Phí vận chuyển</span>
                  <span>{preview.shippingFee === 0 ? 'Miễn phí' : formatVnd(preview.shippingFee)}</span>
                </div>
                <div className="sum-line sum-line--total">
                  <span>Tổng cộng</span><span>{formatVnd(preview.totalAmount)}</span>
                </div>
              </>
            )}

            {error && <div className="shop-error" style={{ marginTop: 12 }}>{error}</div>}
            <button
              type="button"
              className="shop-btn"
              style={{ marginTop: 12 }}
              disabled={submitting || !addressId}
              onClick={confirm}
            >
              {submitting ? 'Đang đặt hàng...' : 'Xác nhận đặt hàng'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
export default CheckoutPage;
