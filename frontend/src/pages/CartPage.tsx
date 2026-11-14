import { useCallback, useEffect, useState, type FC } from 'react';
import { Trash2, ShoppingBag, ArrowRight, ArrowLeft, Ticket } from 'lucide-react';
import { HomeHeader } from '../components/home/HomeHeader';
import { HomeFooter } from '../components/home/HomeFooter';
import {
  shoppingService,
  isLoggedIn,
  formatVnd,
  UNIT_LABELS,
  type CartItem,
} from '../services/shoppingService';
import {
  getStoredCartItems,
  setCartFromServer,
  refreshCartFromServer,
  subscribeCartCount,
  getStoredCartCount,
} from '../services/cartStorage';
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

  const [items, setItems] = useState<CartItem[]>(() => getStoredCartItems());
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set(getStoredCartItems().map((i) => i.id)));

  // Giỏ trên server là nguồn chính: mỗi lần mở trang đều tải lại và ghi đè bản lưu tạm
  // (danh sách tự cập nhật qua subscribeCartCount bên dưới)
  useEffect(() => {
    if (!loggedIn) return;
    void refreshCartFromServer();
  }, [loggedIn]);

  const [appliedVoucher, setAppliedVoucher] = useState(false);
  const [loading, setLoading] = useState(false);
  const [cartCount, setCartCount] = useState<number>(() => getStoredCartCount());
  const [error, setError] = useState<string | null>(null);

  // Reload items from localStorage and update state
  const reloadFromStorage = useCallback(() => {
    const stored = getStoredCartItems();
    setItems(stored);
    setSelectedIds((prev) => {
      // Keep existing selections but add new items as selected by default
      const next = new Set(prev);
      stored.forEach((item) => {
        if (!next.has(item.id)) next.add(item.id);
      });
      // Remove ids that no longer exist
      next.forEach((id) => {
        if (!stored.find((i) => i.id === id)) next.delete(id);
      });
      return next;
    });
    setLoading(false);
  }, []);

  // Subscribe to cart storage events for real-time sync
  useEffect(() => {
    const unsubscribe = subscribeCartCount((count) => {
      setCartCount(count);
      // Also reload the items list whenever cart changes
      reloadFromStorage();
    });
    return unsubscribe;
  }, [reloadFromStorage]);

  // Checkbox handlers
  const toggleItem = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const isAllSelected = items.length > 0 && selectedIds.size === items.length;

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(items.map((i) => i.id)));
    }
  };

  // Lỗi khi sửa giỏ: báo lỗi rồi tải lại giỏ từ server để hiển thị đúng
  const handleCartError = async (err: unknown) => {
    setError(err instanceof Error ? err.message : 'Không thể cập nhật giỏ hàng, vui lòng thử lại.');
    await refreshCartFromServer();
    reloadFromStorage();
  };

  // Quantity handlers
  const handleUpdateQty = async (itemId: number, newQty: number) => {
    if (newQty < 1) return;
    // Hiển thị ngay, sau đó lấy giỏ server trả về làm chuẩn
    setItems((prev) =>
      prev.map((i) => (i.id === itemId ? { ...i, quantity: newQty, lineTotal: i.unitPrice * newQty } : i)),
    );
    try {
      setCartFromServer(await shoppingService.updateQuantity(itemId, newQty));
      setError(null);
    } catch (err) {
      await handleCartError(err);
    }
  };

  // Remove item
  const handleRemoveItem = async (itemId: number) => {
    setItems((prev) => prev.filter((i) => i.id !== itemId));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(itemId);
      return next;
    });
    try {
      setCartFromServer(await shoppingService.removeItem(itemId));
      setError(null);
    } catch (err) {
      await handleCartError(err);
    }
  };

  // Summary calculations based on SELECTED items
  const selectedItems = items.filter((i) => selectedIds.has(i.id));
  const selectedCount = selectedItems.length;
  const subtotal = selectedItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const voucherDiscount = appliedVoucher && subtotal >= 1000000 ? 50000 : 0;
  const total = Math.max(0, subtotal - voucherDiscount);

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

        {loading ? (
          <div className="cart-empty">
            <div className="cart-empty__icon-box">
              <ShoppingBag size={36} />
            </div>
            <p className="cart-empty__title">Đang tải giỏ hàng...</p>
          </div>
        ) : items.length === 0 ? (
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
                  const isChecked = selectedIds.has(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`cart-item-row ${isChecked ? 'cart-item-row--selected' : ''}`}
                    >
                      {/* Checkbox */}
                      <div className="cart-item-row__check">
                        <input
                          type="checkbox"
                          className="cart-checkbox"
                          checked={isChecked}
                          onChange={() => toggleItem(item.id)}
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
                          disabled={item.quantity <= 1}
                          onClick={() => handleUpdateQty(item.id, item.quantity - 1)}
                        >
                          −
                        </button>
                        <input
                          type="text"
                          className="cart-qty-input"
                          value={item.quantity}
                          readOnly
                        />
                        <button
                          type="button"
                          className="cart-qty-btn"
                          // Có theo dõi tồn kho thì không cho tăng quá số còn lại
                          disabled={item.stockQuantity != null && item.quantity + 1 > item.stockQuantity}
                          onClick={() => handleUpdateQty(item.id, item.quantity + 1)}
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
                        onClick={() => handleRemoveItem(item.id)}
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
                  <span>Tạm tính ({selectedCount} sản phẩm)</span>
                  <span className="cart-summary-row__val">{formatVnd(subtotal)}</span>
                </div>

                <div className="cart-summary-row">
                  <span>Phí vận chuyển</span>
                  <span className="cart-summary-row__val cart-summary-row__val--free">Miễn phí</span>
                </div>

                {voucherDiscount > 0 && (
                  <div className="cart-summary-row">
                    <span>Mã giảm giá</span>
                    <span className="cart-summary-row__val cart-summary-row__val--discount">
                      -{formatVnd(voucherDiscount)}
                    </span>
                  </div>
                )}

                <div className="cart-summary-divider" />

                <div className="cart-summary-total-row">
                  <span className="cart-summary-total-label">Tổng cộng</span>
                  <div className="cart-summary-total-box">
                    <div className="cart-summary-total-amount">{formatVnd(total)}</div>
                    <div className="cart-summary-total-sub">(Đã bao gồm VAT)</div>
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

              {/* Voucher Suggestion Box (Style based on Image 1) */}
              <div className="cart-voucher-card">
                <div className="cart-voucher-card__left">
                  <div className="cart-voucher-card__icon">
                    <Ticket size={20} />
                  </div>
                  <div>
                    <div className="cart-voucher-card__title">Voucher Giảm 50K</div>
                    <div className="cart-voucher-card__sub">Cho đơn hàng từ 1 Triệu</div>
                  </div>
                </div>
                <button
                  type="button"
                  className="cart-voucher-card__btn"
                  onClick={() => setAppliedVoucher(!appliedVoucher)}
                >
                  {appliedVoucher ? 'Đã áp dụng' : 'Áp dụng'}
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

