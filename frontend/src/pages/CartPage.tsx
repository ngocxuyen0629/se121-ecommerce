import { useEffect, useState, type FC } from 'react';
import { Trash2, ShoppingBag, ArrowRight, ArrowLeft } from 'lucide-react';
import { HomeHeader } from '../components/home/HomeHeader';
import { HomeFooter } from '../components/home/HomeFooter';
import { isLoggedIn, formatVnd, UNIT_LABELS, type CartItem } from '../services/shoppingService';
import { getStoredCartItems, subscribeCartCount, getStoredCartCount, itemKey } from '../services/cartStorage';
import {
  clampQty,
  loadFromServer,
  removeItem,
  setQuantity,
  subscribeCartNotice,
  MAX_QTY,
  MIN_QTY,
} from '../services/cartSync';
import { userService } from '../services/userService';
import './CartPage.css';

const formatQty = (n: number) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(n);

// Đọc thông tin user từ localStorage/sessionStorage
function readUserFromStorage(): { fullName?: string; email?: string } | null {
  try {
    const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
    const raw = localStorage.getItem('user') || sessionStorage.getItem('user');
    if (!token || !raw) return null;
    const u = JSON.parse(raw);
    return { fullName: u.fullName || u.name || u.email, email: u.email };
  } catch {
    return null;
  }
}

interface CartPageProps {
  onNavigateHome: () => void;
  onNavigateAuth: (tab?: 'login' | 'register') => void;
  onNavigateCheckout: () => void;
  onNavigateProfile?: (tab?: string) => void;
  onNavigateProducts?: (categoryId?: number, keyword?: string) => void;
  currentUser?: { fullName?: string; email?: string } | null;
  onLogout?: () => void;
}

export const CartPage: FC<CartPageProps> = ({
  onNavigateHome,
  onNavigateAuth,
  onNavigateCheckout,
  onNavigateProfile,
  onNavigateProducts,
  currentUser,
  onLogout,
}) => {
  // activeUser: ưu tiên prop từ App.tsx, fallback về localStorage
  const [activeUser, setActiveUser] = useState<{ fullName?: string; email?: string } | null>(
    () => currentUser ?? readUserFromStorage()
  );

  // Đồng bộ khi prop thay đổi (điều chỉnh state ngay trong lúc render)
  const [prevCurrentUser, setPrevCurrentUser] = useState(currentUser);
  if (currentUser !== prevCurrentUser) {
    setPrevCurrentUser(currentUser);
    setActiveUser(currentUser ?? readUserFromStorage());
  }

  // Lắng nghe storage event (đăng nhập từ tab khác hoặc trang khác)
  useEffect(() => {
    const handleStorage = () => {
      if (!activeUser) setActiveUser(readUserFromStorage());
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [activeUser]);

  const loggedIn = isLoggedIn();

  // Giỏ hàng chỉ dành cho người đã đăng nhập (vào bằng URL hoặc nút Back sau khi đăng xuất thì chuyển sang đăng nhập)
  useEffect(() => {
    if (!loggedIn) onNavigateAuth('login');
  }, [loggedIn, onNavigateAuth]);

  // Luôn lấy tên chuẩn từ API backend nếu đã đăng nhập
  useEffect(() => {
    if (!loggedIn) return;
    userService.getMyProfile().then((profile) => {
      if (profile) {
        const profileName = profile.name || profile.email;
        setActiveUser({ fullName: profileName, email: profile.email });
      }
    }).catch(() => {});
  }, [loggedIn]);

  // Giỏ local là nguồn hiển thị (cập nhật tức thì); đồng bộ server chạy nền trong cartSync
  const [items, setItems] = useState<CartItem[]>(() => getStoredCartItems());
  // Lưu các dòng BỎ chọn theo khóa (productId, variantId): dòng mới thêm mặc định được chọn
  const [deselected, setDeselected] = useState<Set<string>>(() => new Set());
  // Số lượng đang gõ dở theo dòng (chỉ ghi vào giỏ khi rời ô / Enter)
  const [qtyDrafts, setQtyDrafts] = useState<Record<string, string>>({});
  const [cartCount, setCartCount] = useState<number>(() => getStoredCartCount());
  const [error, setError] = useState<string | null>(null);

  // Mỗi lần mở trang: gửi nốt thao tác đang chờ rồi lấy giỏ server ghi đè bản local
  useEffect(() => {
    if (!loggedIn) return;
    void loadFromServer();
  }, [loggedIn]);

  // Lắng nghe thay đổi giỏ (header, tab khác, phản hồi server)
  useEffect(() => {
    return subscribeCartCount((count) => {
      setCartCount(count);
      const stored = getStoredCartItems();
      setItems(stored);
      setDeselected((prev) => {
        if (prev.size === 0) return prev;
        const keys = new Set(stored.map(itemKey));
        return new Set([...prev].filter((k) => keys.has(k)));
      });
    });
  }, []);

  // Đồng bộ nền gặp lỗi (vd sản phẩm ngừng bán): hiện thông báo, không chặn thao tác
  useEffect(() => subscribeCartNotice(setError), []);

  // Checkbox handlers
  const toggleItem = (key: string) => {
    setDeselected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectedItems = items.filter((i) => !deselected.has(itemKey(i)));
  const isAllSelected = items.length > 0 && selectedItems.length === items.length;

  const toggleSelectAll = () => {
    setDeselected(isAllSelected ? new Set(items.map(itemKey)) : new Set());
  };

  // Số lượng: cập nhật local ngay, server đồng bộ sau (debounce + hàng đợi)
  const handleUpdateQty = (item: CartItem, newQty: number) => {
    setError(null);
    setQuantity(item.productId, item.variantId, clampQty(newQty));
  };

  const commitQtyDraft = (item: CartItem) => {
    const key = itemKey(item);
    const draft = qtyDrafts[key];
    if (draft === undefined) return;
    setQtyDrafts((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    const n = Number(draft);
    if (draft.trim() !== '' && Number.isFinite(n) && clampQty(n) !== item.quantity) handleUpdateQty(item, n);
  };

  const handleRemoveItem = (item: CartItem) => {
    setError(null);
    removeItem(item.productId, item.variantId);
  };

  // Tạm tính theo các dòng đang chọn; phí ship (theo từng nhà vườn) và voucher do server tính ở bước thanh toán
  const selectedCount = selectedItems.length;
  const subtotal = selectedItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);

  // Proceed to Checkout
  const handleProceedCheckout = () => {
    if (!loggedIn) {
      onNavigateAuth('login');
      return;
    }

    if (selectedCount === 0) {
      setError('Vui lòng chọn ít nhất 1 sản phẩm để thanh toán');
      return;
    }
    // Save selected items for CheckoutPage
    sessionStorage.setItem('checkout_selected_items', JSON.stringify(selectedItems));
    onNavigateCheckout();
  };

  return (
    <div className="cart-page">
      <HomeHeader
        onNavigateHome={onNavigateHome}
        onNavigateAuth={(tab) => onNavigateAuth(tab)}
        onNavigateProfile={onNavigateProfile}
        currentUser={activeUser}
        onLogout={onLogout}
        cartCount={cartCount}
        onNavigateCart={() => {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onNavigateProducts={onNavigateProducts}
        activeNavId=""
      />

      <div className="cart-container">
        {/* Breadcrumb */}
        <nav className="cart-breadcrumb" aria-label="Breadcrumb">
          <button type="button" onClick={onNavigateHome}>
            Trang chủ
          </button>
          <span className="cart-breadcrumb__sep">›</span>
          <span className="cart-breadcrumb__current">Giỏ hàng của bạn</span>
        </nav>

        {/* Page Title */}
        <div className="cart-header">
          <h1 className="cart-header__title">Giỏ hàng</h1>
        </div>

        {error && <div className="shop-error">{error}</div>}

        {items.length === 0 ? (
          <div className="cart-table">
            <div className="cart-empty">
              <button
                type="button"
                className="cart-empty__icon-box"
                onClick={onNavigateHome}
                title="Bấm để khám phá nông sản ngay"
                aria-label="Khám phá nông sản"
              >
                <ShoppingBag size={40} />
              </button>
              <h3 className="cart-empty__title">Giỏ hàng của bạn đang trống</h3>
              <p className="cart-empty__desc">
                Hãy lựa chọn các loại nông sản tươi ngon, chuẩn VietGAP từ nhà vườn nhé!
              </p>
              <button
                type="button"
                className="cart-checkout-btn"
                style={{ maxWidth: 220, marginTop: 12 }}
                onClick={onNavigateHome}
              >
                Khám phá nông sản
              </button>
            </div>
          </div>
        ) : (
          <div className="cart-layout">
            {/* Left: Products Table (Style based on Image 1) */}
            <div className="cart-table">
              {/* Header Bar */}
              <div className="cart-table__head">
                <label className="cart-table__head-check">
                  <input
                    type="checkbox"
                    className="cart-checkbox"
                    checked={isAllSelected}
                    onChange={toggleSelectAll}
                  />
                  <span className="cart-table__head-label">
                    Chọn tất cả ({items.length} sản phẩm)
                  </span>
                </label>
                <span className="cart-table__head-col">Đơn giá</span>
                <span className="cart-table__head-col">Số lượng</span>
                <span className="cart-table__head-col cart-table__head-col--right">Thành tiền</span>
                <span className="cart-table__head-col">Xóa</span>
              </div>

              {/* Items List */}
              <div className="cart-items-list">
                {items.map((item) => {
                  const key = itemKey(item);
                  const isChecked = !deselected.has(key);
                  return (
                    <div
                      key={key}
                      className={`cart-item-row ${isChecked ? 'cart-item-row--selected' : ''}`}
                    >
                      {/* Checkbox */}
                      <div className="cart-item-row__check">
                        <input
                          type="checkbox"
                          className="cart-checkbox"
                          checked={isChecked}
                          onChange={() => toggleItem(key)}
                        />
                      </div>

                      {/* Product Image & Info */}
                      <div className="cart-item-row__product">
                        <div className="cart-item-row__img-wrap">
                          <img
                            src={
                              item.imageUrl ||
                              'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=300&q=80'
                            }
                            alt={item.productName}
                            className="cart-item-row__img"
                          />
                        </div>
                        <div className="cart-item-row__info">
                          <span className="cart-item-row__name" title={item.productName}>
                            {item.productName}
                          </span>
                          <span className="cart-item-row__meta">
                            {item.variantName && (
                              <span className="cart-item-row__cert">Phân loại: {item.variantName}</span>
                            )}
                            <span className="cart-item-row__cert">
                              Đơn vị: {UNIT_LABELS[item.unit] ?? item.unit}
                            </span>
                            {item.stockQuantity != null && (
                              <span className="cart-item-row__cert">
                                {item.stockQuantity <= 0
                                  ? 'Hết hàng'
                                  : `${item.quantity > item.stockQuantity ? 'Chỉ còn' : 'Còn'} ${formatQty(item.stockQuantity)} ${UNIT_LABELS[item.unit] ?? item.unit}`}
                              </span>
                            )}
                          </span>
                        </div>
                      </div>

                      {/* Unit Price */}
                      <div className="cart-item-row__unit-price">
                        {formatVnd(item.unitPrice)}
                      </div>

                      {/* Quantity Stepper */}
                      <div className="cart-qty-stepper">
                        <button
                          type="button"
                          className="cart-qty-btn"
                          disabled={item.quantity <= MIN_QTY}
                          onClick={() => handleUpdateQty(item, item.quantity - 1)}
                        >
                          −
                        </button>
                        <input
                          type="text"
                          inputMode="numeric"
                          className="cart-qty-input"
                          value={qtyDrafts[key] ?? String(item.quantity)}
                          onChange={(e) => {
                            const v = e.target.value.replace(/\D/g, '').slice(0, 4);
                            setQtyDrafts((prev) => ({ ...prev, [key]: v }));
                          }}
                          onBlur={() => commitQtyDraft(item)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') e.currentTarget.blur();
                          }}
                          aria-label="Số lượng"
                        />
                        <button
                          type="button"
                          className="cart-qty-btn"
                          // Không vượt giới hạn mỗi dòng, và có theo dõi tồn kho thì không quá số còn lại
                          disabled={
                            item.quantity >= MAX_QTY ||
                            (item.stockQuantity != null && item.quantity + 1 > item.stockQuantity)
                          }
                          onClick={() => handleUpdateQty(item, item.quantity + 1)}
                        >
                          +
                        </button>
                      </div>

                      {/* Line Total */}
                      <div className="cart-item-row__line-total">
                        {formatVnd(item.unitPrice * item.quantity)}
                      </div>

                      {/* Delete Icon */}
                      <button
                        type="button"
                        className="cart-item-row__del-btn"
                        onClick={() => handleRemoveItem(item)}
                        title="Xóa sản phẩm"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Sticky Summary (Style based on Image 1) */}
            <div className="cart-sidebar">
              <div className="cart-summary-card">
                <h3 className="cart-summary-card__title">Thông tin đơn hàng</h3>

                <div className="cart-summary-row">
                  <span>Tiền hàng ({selectedCount} sản phẩm)</span>
                  <span className="cart-summary-row__val">{formatVnd(subtotal)}</span>
                </div>

                <div className="cart-summary-row">
                  <span>Phí vận chuyển</span>
                  <span className="cart-summary-row__val">Tính ở bước thanh toán</span>
                </div>

                <div className="cart-summary-divider" />

                <div className="cart-summary-total-row">
                  <span className="cart-summary-total-label">Tạm tính</span>
                  <div className="cart-summary-total-box">
                    <div className="cart-summary-total-amount">{formatVnd(subtotal)}</div>
                    <div className="cart-summary-total-sub">(Đã gồm VAT, chưa gồm phí vận chuyển)</div>
                  </div>
                </div>

                <button
                  type="button"
                  className="cart-checkout-btn"
                  disabled={selectedCount === 0}
                  onClick={handleProceedCheckout}
                >
                  <span>Thanh toán ngay</span>
                  <ArrowRight size={17} />
                </button>

                <button
                  type="button"
                  className="cart-continue-btn"
                  onClick={onNavigateHome}
                >
                  <ArrowLeft size={16} />
                  <span>Tiếp tục mua sắm</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <HomeFooter />
    </div>
  );
};
export default CartPage;

