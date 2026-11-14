import { useEffect, useEffectEvent, useRef, useState, type FC } from 'react';
import {
  ShieldCheck,
  Truck,
  MapPin,
  CreditCard,
  Ticket,
  Check,
  Trash2,
  Sprout,
  ArrowRight,
  X,
} from 'lucide-react';
import { HomeHeader } from '../components/home/HomeHeader';
import { HomeFooter } from '../components/home/HomeFooter';
import { addressService } from '../services/addressService';
import {
  shoppingService,
  isLoggedIn,
  formatVnd,
  type CartItem,
  type CheckoutGroup,
  type CheckoutPreview,
  type CreateOrderPayload,
  type Order,
  type OrderLine,
} from '../services/shoppingService';
import { ApiError } from '../services/apiClient';
import { getStoredCartCount, subscribeCartCount, itemKey } from '../services/cartStorage';
import {
  clampQty,
  flush as flushCart,
  loadFromServer,
  removeItem as removeCartItem,
  removeLines,
  setQuantity,
  subscribeCartNotice,
  toOrderLines,
} from '../services/cartSync';
import type { AddressItem } from '../types/profile';
import './CheckoutPage.css';

interface CheckoutPageProps {
  onNavigateHome?: () => void;
  onNavigateCart: () => void;
  onNavigateAuth: (tab?: 'login' | 'register') => void;
  onNavigateProfile?: (tab?: string) => void;
  onNavigateProducts?: (categoryId?: number, keyword?: string) => void;
  onNavigateProfileAddress: () => void;
  onOrderCreated: (order: Order) => void;
  currentUser?: { fullName?: string; email?: string } | null;
  onLogout?: () => void;
}

// Backend báo một số dòng đã chọn không còn trong giỏ (vd đã đặt ở tab khác)
const isStaleCartError = (err: unknown) =>
  err instanceof Error && err.message.includes('không còn trong giỏ hàng');

export interface CheckoutItem extends CartItem {
  coopName?: string;
  originalPrice?: number;
  certBadge?: string;
  subTag?: string;
}

export const CheckoutPage: FC<CheckoutPageProps> = ({
  onNavigateHome,
  onNavigateCart,
  onNavigateAuth,
  onNavigateProfile,
  onNavigateProducts,
  onNavigateProfileAddress,
  onOrderCreated,
  currentUser,
  onLogout,
}) => {
  const [items, setItems] = useState<CheckoutItem[]>(() => {
    try {
      const saved = sessionStorage.getItem('checkout_selected_items');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [loadingItems, setLoadingItems] = useState(true);
  const [cartCount, setCartCount] = useState<number>(() => getStoredCartCount());
  const [paymentMethod, setPaymentMethod] = useState<'VNPAY' | 'MOMO' | 'CARD' | 'COD' | 'BANK_TRANSFER'>('VNPAY');
  // Idempotency-Key của lần đặt hàng hiện tại: giữ nguyên khi thử lại cùng nội dung, đổi khi nội dung đặt hàng thay đổi
  const idempotencyRef = useRef<{ signature: string; key: string } | null>(null);

  // Voucher
  const [voucherCode, setVoucherCode] = useState('');
  const [voucherApplied, setVoucherApplied] = useState(false);
  const [appliedVoucherCode, setAppliedVoucherCode] = useState('');
  const [voucherDiscount, setVoucherDiscount] = useState(0);
  const [voucherError, setVoucherError] = useState<string | null>(null);
  const [isValidatingVoucher, setIsValidatingVoucher] = useState(false);

  // Server Preview calculation values
  const [serverSubtotal, setServerSubtotal] = useState<number | null>(null);
  const [serverShipping, setServerShipping] = useState<number | null>(null);
  // Nhóm giao hàng theo nhà vườn (mỗi nhà vườn một kiện, phí ship riêng)
  const [shipGroups, setShipGroups] = useState<CheckoutGroup[]>([]);
  const [serverTotal, setServerTotal] = useState<number | null>(null);

  // Address
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);
  const [tempAddressId, setTempAddressId] = useState<number | null>(null);
  const [driverNote, setDriverNote] = useState(
    'Gọi trước khi đến 10 phút, gửi bác bảo vệ tòa nhà nếu chưa kịp về.',
  );
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [isAddingNewAddress, setIsAddingNewAddress] = useState(false);
  const [newReceiverName, setNewReceiverName] = useState('');
  const [newReceiverPhone, setNewReceiverPhone] = useState('');
  const [newDetailAddress, setNewDetailAddress] = useState('');
  const [newIsDefault, setNewIsDefault] = useState(false);
  const [addAddressError, setAddAddressError] = useState<string | null>(null);
  const [isSavingAddress, setIsSavingAddress] = useState(false);

  // Status
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Danh sách đang thanh toán đã lệch với giỏ trên server: gợi ý quay lại giỏ hàng
  const [staleCart, setStaleCart] = useState(false);

  // Các dòng đang thanh toán gửi lên server (định danh bằng productId + variantId, không dùng id dòng giỏ)
  const orderLines = toOrderLines(items);
  const linesSignature = JSON.stringify(orderLines);
  // Số thứ tự lần gọi preview: chỉ áp dụng kết quả mới nhất
  const previewSeqRef = useRef(0);
  // Chữ ký (dòng + voucher) của preview đang hiển thị, để biết expectedTotal còn khớp không
  const previewSigRef = useRef<string | null>(null);

  const loggedIn = isLoggedIn();

  useEffect(() => {
    if (!loggedIn) {
      onNavigateAuth('login');
    }
  }, [loggedIn, onNavigateAuth]);

  useEffect(() => {
    return subscribeCartCount(setCartCount);
  }, []);

  // Đồng bộ giỏ nền gặp lỗi: hiện thông báo, không chặn thanh toán
  useEffect(() => subscribeCartNotice(setError), []);

  // Tải danh sách sản phẩm: ưu tiên từ sessionStorage (khi chọn từ giỏ), nếu không có thì gọi trực tiếp API giỏ hàng
  useEffect(() => {
    let isMounted = true;
    const loadItems = async () => {
      setLoadingItems(true);
      try {
        const saved = sessionStorage.getItem('checkout_selected_items');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            if (isMounted) {
              setItems(parsed);
              setLoadingItems(false);
            }
            return;
          }
        }

        // Không có trong sessionStorage nhưng đã đăng nhập: đồng bộ giỏ rồi thanh toán cả giỏ
        if (loggedIn) {
          const cartItems = await loadFromServer();
          if (isMounted && cartItems.length > 0) {
            setItems(cartItems);
            sessionStorage.setItem('checkout_selected_items', JSON.stringify(cartItems));
          } else if (isMounted) {
            setItems([]);
          }
        } else if (isMounted) {
          setItems([]);
        }
      } catch (err) {
        console.warn('Lỗi khi tải sản phẩm thanh toán:', err);
        if (isMounted) setItems([]);
      } finally {
        if (isMounted) setLoadingItems(false);
      }
    };

    loadItems();
    return () => {
      isMounted = false;
    };
  }, [loggedIn]);

  // Tải danh sách địa chỉ nhận hàng
  useEffect(() => {
    if (loggedIn) {
      addressService
        .getMyAddresses()
        .then((list) => {
          if (list && list.length > 0) {
            setAddresses(list);
            const def = list.find((a) => a.isDefault) ?? list[0];
            if (def) setSelectedAddressId(def.id);
          } else {
            setAddresses([]);
            setSelectedAddressId(null);
          }
        })
        .catch(() => {
          setAddresses([]);
          setSelectedAddressId(null);
        });
    }
  }, [loggedIn]);

  const handleOpenAddressModal = () => {
    setTempAddressId(selectedAddressId);
    setIsAddingNewAddress(addresses.length === 0);
    setAddAddressError(null);
    setShowAddressModal(true);
  };

  const handleSaveNewAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddAddressError(null);

    const name = newReceiverName.trim();
    const phone = newReceiverPhone.trim();
    const detail = newDetailAddress.trim();

    if (!name) {
      setAddAddressError('Vui lòng nhập họ tên người nhận');
      return;
    }
    const phoneRegex = /^(0|\+84)[3|5|7|8|9][0-9]{8}$/;
    if (!phoneRegex.test(phone)) {
      setAddAddressError('Số điện thoại không đúng định dạng (10 số)');
      return;
    }
    if (!detail) {
      setAddAddressError('Vui lòng nhập địa chỉ nhận hàng chi tiết');
      return;
    }

    setIsSavingAddress(true);
    try {
      const created = await addressService.createAddress({
        receiverName: name,
        receiverPhone: phone,
        detailAddress: detail,
        isDefault: newIsDefault || addresses.length === 0,
      });
      const updatedList = (newIsDefault || addresses.length === 0)
        ? [created, ...addresses.map((a) => ({ ...a, isDefault: false }))]
        : [...addresses, created];
      setAddresses(updatedList);
      setSelectedAddressId(created.id);
      setIsAddingNewAddress(false);
      setShowAddressModal(false);
      setNewReceiverName('');
      setNewReceiverPhone('');
      setNewDetailAddress('');
      setNewIsDefault(false);
    } catch {
      // Local fallback if API fails or offline
      const localId = Date.now();
      const newAddr: AddressItem = {
        id: localId,
        receiverName: name,
        receiverPhone: phone,
        detailAddress: detail,
        isDefault: newIsDefault || addresses.length === 0,
      };
      const updatedList = (newIsDefault || addresses.length === 0)
        ? [newAddr, ...addresses.map((a) => ({ ...a, isDefault: false }))]
        : [...addresses, newAddr];
      setAddresses(updatedList);
      setSelectedAddressId(localId);
      setIsAddingNewAddress(false);
      setShowAddressModal(false);
      setNewReceiverName('');
      setNewReceiverPhone('');
      setNewDetailAddress('');
      setNewIsDefault(false);
    } finally {
      setIsSavingAddress(false);
    }
  };

  const previewSignature = (lines: OrderLine[], vCode?: string) => JSON.stringify({ lines, voucher: vCode || null });

  // Áp dụng kết quả tính tiền từ backend (sig: dòng + voucher mà preview này tính cho)
  const applyPreview = (preview: CheckoutPreview, sig: string) => {
    previewSigRef.current = sig;
    setServerSubtotal(preview.subtotal);
    setServerShipping(preview.shippingFee);
    setShipGroups(preview.groups ?? []);
    setVoucherDiscount(preview.discountAmount);
    setServerTotal(preview.totalAmount);
    if (preview.voucherCode) {
      setVoucherApplied(true);
      setAppliedVoucherCode(preview.voucherCode);
    }
  };

  // Gọi preview; trả về null nếu đã có lần gọi mới hơn (bỏ kết quả cũ về muộn)
  const requestPreview = async (vCode: string | undefined, lines: OrderLine[]): Promise<CheckoutPreview | null> => {
    const seq = ++previewSeqRef.current;
    try {
      const preview = await shoppingService.previewCheckout(vCode, lines);
      return seq === previewSeqRef.current ? preview : null;
    } catch (err) {
      if (seq !== previewSeqRef.current) return null;
      throw err;
    }
  };

  const handlePreviewError = (err: unknown, vCode?: string) => {
    if (isStaleCartError(err)) {
      setStaleCart(true);
      setError((err as Error).message);
      return;
    }
    if (vCode) {
      setVoucherApplied(false);
      setAppliedVoucherCode('');
      setVoucherDiscount(0);
      setVoucherError(err instanceof Error ? err.message : 'Mã giảm giá không hợp lệ hoặc đã hết hạn');
    } else if (err instanceof Error) {
      setError(err.message);
    }
  };

  // Đồng bộ lại tính tiền từ backend
  const refreshPreview = async (vCode: string | undefined, lines: OrderLine[]) => {
    if (!loggedIn || lines.length === 0) return;
    try {
      const preview = await requestPreview(vCode, lines);
      if (preview) applyPreview(preview, previewSignature(lines, vCode));
    } catch (err) {
      handlePreviewError(err, vCode);
    }
  };

  // Effect event: dùng mã voucher mới nhất nhưng không chạy lại effect khi mã voucher đổi
  const onLinesChanged = useEffectEvent((lines: OrderLine[]) => {
    void refreshPreview(appliedVoucherCode || undefined, lines);
  });

  // Tính lại tiền mỗi khi dòng / số lượng thay đổi (debounce nhẹ khi bấm +/- liên tục)
  useEffect(() => {
    if (!loggedIn) return;
    const lines = JSON.parse(linesSignature) as OrderLine[];
    if (lines.length === 0) return;
    const timer = setTimeout(() => onLinesChanged(lines), 300);
    return () => clearTimeout(timer);
  }, [linesSignature, loggedIn]);

  // Cập nhật số lượng: sửa danh sách thanh toán và giỏ local ngay, server đồng bộ nền
  const handleUpdateQty = (item: CheckoutItem, newQty: number) => {
    const q = clampQty(newQty);
    if (q === item.quantity) return;
    const key = itemKey(item);
    const updated = items.map((i) =>
      itemKey(i) === key ? { ...i, quantity: q, lineTotal: i.unitPrice * q } : i,
    );
    setItems(updated);
    sessionStorage.setItem('checkout_selected_items', JSON.stringify(updated));
    setQuantity(item.productId, item.variantId, q);
  };

  // Xóa sản phẩm (khỏi danh sách thanh toán và khỏi giỏ)
  const handleRemoveItem = (item: CheckoutItem) => {
    const key = itemKey(item);
    const updated = items.filter((i) => itemKey(i) !== key);
    setItems(updated);
    sessionStorage.setItem('checkout_selected_items', JSON.stringify(updated));
    removeCartItem(item.productId, item.variantId);
  };

  // Xử lý áp dụng voucher trực tiếp từ API backend
  const handleApplyVoucher = async () => {
    if (voucherApplied) {
      handleRemoveVoucher();
      return;
    }
    const code = voucherCode.trim().toUpperCase();
    if (!code) {
      setVoucherError('Vui lòng nhập mã giảm giá');
      return;
    }
    if (!loggedIn) {
      setVoucherError('Vui lòng đăng nhập để áp dụng mã giảm giá');
      return;
    }

    setIsValidatingVoucher(true);
    setVoucherError(null);
    try {
      const preview = await requestPreview(code, orderLines);
      if (preview) {
        setVoucherApplied(true);
        setAppliedVoucherCode(code);
        applyPreview(preview, previewSignature(orderLines, code));
        setVoucherError(null);
      }
    } catch (err) {
      setVoucherApplied(false);
      setAppliedVoucherCode('');
      setVoucherDiscount(0);
      if (isStaleCartError(err)) {
        setStaleCart(true);
        setError((err as Error).message);
      } else {
        setVoucherError(err instanceof Error ? err.message : 'Mã giảm giá không hợp lệ hoặc đã hết hạn');
      }
    } finally {
      setIsValidatingVoucher(false);
    }
  };

  const handleRemoveVoucher = async () => {
    setVoucherApplied(false);
    setVoucherCode('');
    setAppliedVoucherCode('');
    setVoucherDiscount(0);
    setVoucherError(null);
    if (loggedIn && orderLines.length > 0) {
      try {
        const preview = await requestPreview(undefined, orderLines);
        if (preview) applyPreview(preview, previewSignature(orderLines));
      } catch {
        // ignore
      }
    }
  };

  // Tính toán: ưu tiên kết quả chính xác từ API preview của Backend, fallback tính toán cơ bản
  const clientSubtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const subtotal = serverSubtotal !== null ? serverSubtotal : clientSubtotal;
  const shippingFee = serverShipping !== null
    ? serverShipping
    : (subtotal >= 300000 || subtotal === 0 ? 0 : 30000);
  const total = serverTotal !== null
    ? serverTotal
    : Math.max(0, subtotal + shippingFee - voucherDiscount);
  const points = Math.max(0, Math.floor(total / 10000));

  // Current Address Display
  const currentAddress = addresses.find((a) => a.id === selectedAddressId) ?? null;

  // Xác nhận đặt hàng trực tiếp qua Backend API (đã xóa toàn bộ mockOrder giả)
  const handleConfirmOrder = async () => {
    if (!loggedIn) {
      setError('Vui lòng đăng nhập trước khi tiến hành đặt hàng');
      onNavigateAuth('login');
      return;
    }
    if (items.length === 0) {
      setError('Không có sản phẩm nào để đặt hàng');
      return;
    }
    if (!selectedAddressId || !currentAddress) {
      setError('Vui lòng chọn địa chỉ nhận hàng trước khi tiến hành đặt hàng');
      handleOpenAddressModal();
      return;
    }
    setSubmitting(true);
    setError(null);

    const lines = orderLines;
    const orderedKeys = items.map(itemKey);
    const voucher = voucherApplied && appliedVoucherCode ? appliedVoucherCode : undefined;
    const sig = previewSignature(lines, voucher);
    try {
      // Gửi hết thao tác giỏ đang chờ trước, để không request nào thêm lại dòng sắp đặt
      await flushCart();

      // Preview đang hiển thị chưa khớp (vừa đổi số lượng): tính lại, tiền đổi thì để khách xem lại
      let expectedTotal = total;
      if (previewSigRef.current !== sig) {
        const fresh = await requestPreview(voucher, lines);
        if (fresh) {
          applyPreview(fresh, sig);
          if (fresh.totalAmount !== total) {
            setError('Tổng tiền vừa được cập nhật, vui lòng kiểm tra lại rồi bấm Đặt hàng.');
            return;
          }
          expectedTotal = fresh.totalAmount;
        }
      }

      const payload: CreateOrderPayload = {
        addressId: selectedAddressId,
        paymentMethod,
        voucherCode: voucher,
        note: driverNote,
        items: lines,
        expectedTotal,
      };
      const signature = JSON.stringify(payload);
      if (idempotencyRef.current?.signature !== signature) {
        idempotencyRef.current = { signature, key: crypto.randomUUID() };
      }
      const order = await shoppingService.createOrder(payload, idempotencyRef.current.key);
      // Server đã bỏ các dòng vừa đặt: bỏ đúng các dòng đó ở local và hủy thao tác đang chờ của chúng
      removeLines(orderedKeys);
      sessionStorage.removeItem('checkout_selected_items');
      onOrderCreated(order);
    } catch (e) {
      // Giá đã đổi so với lần preview khách thấy: cập nhật số tiền, báo lỗi, khách bấm lại
      if (e instanceof ApiError && e.status === 409 && e.errorCode === 'PRICE_CHANGED') {
        if (e.data) applyPreview(e.data as CheckoutPreview, sig);
        setError(e.message);
        return;
      }
      if (isStaleCartError(e)) setStaleCart(true);
      setError(e instanceof Error ? e.message : 'Đặt hàng thất bại. Vui lòng kiểm tra lại thông tin.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="checkout-page">
      <HomeHeader
        onNavigateHome={onNavigateHome || onNavigateCart}
        onNavigateAuth={(tab) => onNavigateAuth(tab)}
        onNavigateProfile={onNavigateProfile}
        currentUser={currentUser}
        onLogout={onLogout}
        cartCount={cartCount}
        onNavigateCart={onNavigateCart}
        onNavigateProducts={onNavigateProducts}
        activeNavId=""
      />

      <div className="checkout-container">
        {/* Page Header with Breadcrumb */}
        <div className="checkout-header">
          <nav className="checkout-header__breadcrumb" aria-label="Breadcrumb">
            <button type="button" onClick={onNavigateHome}>Trang chủ</button>
            <span style={{ color: '#94a3b8' }}>/</span>
            <button type="button" onClick={onNavigateCart}>Giỏ hàng</button>
            <span style={{ color: '#94a3b8' }}>/</span>
            <span style={{ color: '#0f172a', fontWeight: 600 }}>Thanh toán</span>
          </nav>
          <h1 className="checkout-header__title">Đặt hàng & Thanh toán</h1>
        </div>

        {error && (
          <div className="shop-error" style={{ marginBottom: 20 }}>
            {error}
            {staleCart && (
              <>
                {' '}
                <button
                  type="button"
                  onClick={onNavigateCart}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    color: 'inherit',
                    fontWeight: 600,
                    textDecoration: 'underline',
                    cursor: 'pointer',
                  }}
                >
                  Quay lại giỏ hàng
                </button>
              </>
            )}
          </div>
        )}

        {/* 2. Main 2-Column Layout */}
        <div className="checkout-layout">
          {/* Left Column: 4 Main Sections */}
          <div className="checkout-main-col">
            {/* Section 1: Delivery Address */}
            <div className="checkout-card">
              <div className="checkout-card__head">
                <h2 className="checkout-card__title">
                  <MapPin size={18} className="checkout-card__title-icon" />
                  <span>Địa chỉ nhận hàng</span>
                </h2>
                <button
                  type="button"
                  className="checkout-card__change-btn"
                  onClick={handleOpenAddressModal}
                >
                  {currentAddress ? 'Thay đổi địa chỉ' : '+ Thêm địa chỉ'}
                </button>
              </div>

              {currentAddress ? (
                <div className="address-info-box">
                  <div className="address-info-row">
                    <span className="address-info-name">{currentAddress.receiverName}</span>
                    <span className="address-info-phone">| {currentAddress.receiverPhone}</span>
                    {currentAddress.isDefault && (
                      <span className="address-default-badge">Mặc định</span>
                    )}
                  </div>
                  <div className="address-info-text">{currentAddress.detailAddress}</div>
                </div>
              ) : (
                <div
                  className="address-info-box"
                  style={{
                    border: '1.5px dashed #cbd5e1',
                    background: '#f8fafc',
                    padding: '20px 16px',
                    borderRadius: 12,
                    textAlign: 'center',
                    cursor: 'pointer',
                  }}
                  onClick={handleOpenAddressModal}
                >
                  <p style={{ color: '#334155', margin: '0 0 6px 0', fontSize: '0.95rem', fontWeight: 600 }}>
                    Bạn chưa có địa chỉ nhận hàng
                  </p>
                  <p style={{ color: '#64748b', margin: '0 0 14px 0', fontSize: '0.85rem' }}>
                    Vui lòng thêm địa chỉ nhận hàng để tiếp tục đặt hàng nông sản.
                  </p>
                  <button
                    type="button"
                    className="cart-checkout-btn"
                    style={{
                      display: 'inline-block',
                      width: 'auto',
                      padding: '8px 20px',
                      margin: 0,
                      fontSize: 13,
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenAddressModal();
                    }}
                  >
                    + Thêm địa chỉ nhận hàng
                  </button>
                </div>
              )}

              <input
                type="text"
                className="driver-note-input"
                placeholder="Ghi chú cho tài xế giao hàng (ví dụ: Gọi trước khi đến 10 phút, gửi bác bảo vệ tòa nhà nếu chưa kịp về...)"
                value={driverNote}
                onChange={(e) => setDriverNote(e.target.value)}
              />
            </div>

            {/* Section 2: Cart Items */}
            <div className="checkout-card">
              <div className="checkout-card__head">
                <h2 className="checkout-card__title">
                  <span className="checkout-card__title-icon">☑</span>
                  <span>Giỏ hàng</span>
                </h2>
                <button
                  type="button"
                  className="checkout-card__link-btn"
                  onClick={() => setItems([])}
                >
                  Xóa tất cả
                </button>
              </div>

              {/* Items List */}
              <div className="checkout-items-list">
                {loadingItems ? (
                  <div style={{ padding: '36px 16px', textAlign: 'center', color: '#64748b' }}>
                    Đang tải danh sách sản phẩm...
                  </div>
                ) : items.length === 0 ? (
                  <div
                    style={{
                      padding: '36px 16px',
                      textAlign: 'center',
                      background: '#f8fafc',
                      borderRadius: 12,
                      border: '1px dashed #cbd5e1',
                    }}
                  >
                    <p style={{ color: '#334155', fontWeight: 600, marginBottom: 8, fontSize: '0.95rem' }}>
                      Chưa có sản phẩm nào để thanh toán
                    </p>
                    <p style={{ color: '#64748b', fontSize: '0.85rem', marginBottom: 16 }}>
                      Vui lòng quay lại giỏ hàng và chọn các sản phẩm bạn muốn đặt.
                    </p>
                    <button
                      type="button"
                      className="cart-checkout-btn"
                      style={{
                        display: 'inline-block',
                        width: 'auto',
                        padding: '9px 24px',
                        fontSize: 13,
                        margin: 0,
                      }}
                      onClick={onNavigateCart}
                    >
                      Quay lại giỏ hàng
                    </button>
                  </div>
                ) : (
                  items.map((item) => (
                    <div className="checkout-item" key={itemKey(item)}>
                      <input type="checkbox" checked readOnly className="cart-checkbox" />

                      <div className="checkout-item__img-wrap">
                        <img
                          src={item.imageUrl || ''}
                          alt={item.productName}
                          className="checkout-item__img"
                        />
                        {item.certBadge && (
                          <span className="checkout-item__cert-badge">{item.certBadge}</span>
                        )}
                      </div>

                      <div className="checkout-item__details">
                        <div className="checkout-item__name-row">
                          <span className="checkout-item__name">
                            {item.productName}
                            {item.variantName ? ` · ${item.variantName}` : ''}
                          </span>
                          {item.subTag && (
                            <span className="checkout-item__sub-tag">{item.subTag}</span>
                          )}
                        </div>
                        <span className="checkout-item__vendor">{item.coopName}</span>
                        <div className="checkout-item__prices">
                          <span className="checkout-item__price">{formatVnd(item.unitPrice)}</span>
                          {item.originalPrice && item.originalPrice > item.unitPrice && (
                            <span className="checkout-item__old-price">
                              {formatVnd(item.originalPrice)}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Quantity controls */}
                      <div className="checkout-item__qty-box">
                        <button
                          type="button"
                          className="checkout-item__qty-btn"
                          onClick={() => handleUpdateQty(item, item.quantity - 1)}
                        >
                          −
                        </button>
                        <span className="checkout-item__qty-val">{item.quantity}</span>
                        <button
                          type="button"
                          className="checkout-item__qty-btn"
                          onClick={() => handleUpdateQty(item, item.quantity + 1)}
                        >
                          +
                        </button>
                      </div>

                      {/* Line total */}
                      <div className="checkout-item__total">
                        {formatVnd(item.unitPrice * item.quantity)}
                      </div>

                      {/* Delete */}
                      <button
                        type="button"
                        className="checkout-item__del"
                        onClick={() => handleRemoveItem(item)}
                        title="Xóa"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Section 3: Payment Methods */}
            <div className="checkout-card">
              <div className="checkout-card__head">
                <h2 className="checkout-card__title">
                  <CreditCard size={18} className="checkout-card__title-icon" />
                  <span>Phương thức thanh toán</span>
                </h2>
              </div>

              <div className="payment-methods-list">
                {/* Chuyển khoản ngân hàng (VietQR) */}
                <div
                  className={`payment-card ${paymentMethod === 'BANK_TRANSFER' ? 'payment-card--active' : ''}`}
                  onClick={() => setPaymentMethod('BANK_TRANSFER')}
                >
                  <div className="payment-card__left">
                    <input
                      type="radio"
                      name="payment"
                      checked={paymentMethod === 'BANK_TRANSFER'}
                      onChange={() => setPaymentMethod('BANK_TRANSFER')}
                      className="payment-card__radio"
                    />
                    <div className="payment-card__icon-box payment-card__icon-box--cod">🏦</div>
                    <div>
                      <div className="payment-card__title">Chuyển khoản ngân hàng (QR)</div>
                      <div className="payment-card__desc">
                        Quét mã VietQR bằng app ngân hàng, nội dung chuyển khoản điền sẵn
                      </div>
                    </div>
                  </div>
                  <span className="payment-card__badge payment-card__badge--green">Xác nhận tự động</span>
                </div>

                {/* VNPAY */}
                <div
                  className={`payment-card ${paymentMethod === 'VNPAY' ? 'payment-card--active' : ''}`}
                  onClick={() => setPaymentMethod('VNPAY')}
                >
                  <div className="payment-card__left">
                    <input
                      type="radio"
                      name="payment"
                      checked={paymentMethod === 'VNPAY'}
                      onChange={() => setPaymentMethod('VNPAY')}
                      className="payment-card__radio"
                    />
                    <div className="payment-card__icon-box payment-card__icon-box--vnpay">VN</div>
                    <div>
                      <div className="payment-card__title">Thanh toán VNPAY-QR</div>
                      <div className="payment-card__desc">Quét mã nhanh qua 40+ ứng dụng ngân hàng</div>
                    </div>
                  </div>
                  <span className="payment-card__badge payment-card__badge--green">
                    Giảm thêm 15.000đ
                  </span>
                </div>

                {/* MoMo */}
                <div
                  className={`payment-card ${paymentMethod === 'MOMO' ? 'payment-card--active' : ''}`}
                  onClick={() => setPaymentMethod('MOMO')}
                >
                  <div className="payment-card__left">
                    <input
                      type="radio"
                      name="payment"
                      checked={paymentMethod === 'MOMO'}
                      onChange={() => setPaymentMethod('MOMO')}
                      className="payment-card__radio"
                    />
                    <div className="payment-card__icon-box payment-card__icon-box--momo">M</div>
                    <div>
                      <div className="payment-card__title">Ví điện tử MoMo</div>
                      <div className="payment-card__desc">Liên kết ví thanh toán 1 chạm an toàn</div>
                    </div>
                  </div>
                  <span className="payment-card__badge payment-card__badge--gray">
                    Miễn phí giao dịch
                  </span>
                </div>

                {/* ATM/Card */}
                <div
                  className={`payment-card ${paymentMethod === 'CARD' ? 'payment-card--active' : ''}`}
                  onClick={() => setPaymentMethod('CARD')}
                >
                  <div className="payment-card__left">
                    <input
                      type="radio"
                      name="payment"
                      checked={paymentMethod === 'CARD'}
                      onChange={() => setPaymentMethod('CARD')}
                      className="payment-card__radio"
                    />
                    <div className="payment-card__icon-box payment-card__icon-box--card">💳</div>
                    <div>
                      <div className="payment-card__title">Thẻ ATM nội địa / Visa / Mastercard</div>
                      <div className="payment-card__desc">Bảo mật chuẩn PCI-DSS</div>
                    </div>
                  </div>
                  <span className="payment-card__badge payment-card__badge--gray">
                    Hỗ trợ tất cả ngân hàng
                  </span>
                </div>

                {/* COD */}
                <div
                  className={`payment-card ${paymentMethod === 'COD' ? 'payment-card--active' : ''}`}
                  onClick={() => setPaymentMethod('COD')}
                >
                  <div className="payment-card__left">
                    <input
                      type="radio"
                      name="payment"
                      checked={paymentMethod === 'COD'}
                      onChange={() => setPaymentMethod('COD')}
                      className="payment-card__radio"
                    />
                    <div className="payment-card__icon-box payment-card__icon-box--cod">💵</div>
                    <div>
                      <div className="payment-card__title">Thanh toán khi nhận hàng (COD)</div>
                      <div className="payment-card__desc">
                        Đồng kiểm rau củ tươi ngon mới thanh toán tiền mặt
                      </div>
                    </div>
                  </div>
                  <span className="payment-card__badge payment-card__badge--gray">
                    Được kiểm tra hàng
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Sticky Summary & Guarantees */}
          <div className="checkout-sidebar">
            {/* Box 1: Voucher */}
            <div className="voucher-section-card">
              <h3 className="voucher-section-card__title">
                <Ticket size={16} className="text-green" />
                <span>Mã ưu đãi Nông Sản</span>
              </h3>

              <div className="voucher-input-row">
                <input
                  type="text"
                  className="voucher-code-input"
                  placeholder="Nhập mã voucher (vd: BIEPXANH20)"
                  value={voucherCode}
                  disabled={voucherApplied}
                  onChange={(e) => {
                    setVoucherCode(e.target.value);
                    if (voucherError) setVoucherError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleApplyVoucher();
                    }
                  }}
                />
                <button
                  type="button"
                  className={`voucher-apply-btn ${voucherApplied ? 'voucher-apply-btn--applied' : ''}`}
                  disabled={isValidatingVoucher}
                  onClick={handleApplyVoucher}
                >
                  {isValidatingVoucher ? 'Đang kiểm tra...' : voucherApplied ? 'Hủy mã' : 'Áp dụng'}
                </button>
              </div>

              {voucherError && (
                <div className="voucher-error-msg">{voucherError}</div>
              )}

              {voucherApplied && (
                <div className="voucher-applied-tag">
                  <div className="voucher-applied-tag__info">
                    <Check size={14} />
                    <span>Mã {appliedVoucherCode}: Giảm {formatVnd(voucherDiscount)}</span>
                  </div>
                  <button
                    type="button"
                    className="voucher-remove-icon-btn"
                    onClick={handleRemoveVoucher}
                    title="Xóa mã giảm giá"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
            </div>

            {/* Box 2: Payment Summary (Matching Image 2 numbers) */}
            <div className="checkout-summary-card">
              <h3 className="checkout-summary-card__title">Tóm tắt thanh toán</h3>

              <div className="checkout-sum-row">
                <span>Tạm tính hàng hóa ({items.length} món):</span>
                <span className="checkout-sum-row__val">{formatVnd(subtotal)}</span>
              </div>

              <div className="checkout-sum-row">
                <span>Phí vận chuyển:</span>
                <span className="checkout-sum-row__val">{shippingFee === 0 ? 'Miễn phí' : formatVnd(shippingFee)}</span>
              </div>

              {shipGroups.length > 1 && (
                <div className="checkout-ship-groups">
                  <p className="checkout-ship-groups__note">
                    Đơn được giao thành {shipGroups.length} kiện riêng từ từng nhà vườn:
                  </p>
                  {shipGroups.map((g) => (
                    <div key={g.vendorId ?? 'platform'} className="checkout-ship-groups__row">
                      <span>
                        {g.vendorName} ({g.itemCount} món)
                      </span>
                      <span>{g.shippingFee === 0 ? 'Miễn phí ship' : formatVnd(g.shippingFee)}</span>
                    </div>
                  ))}
                </div>
              )}

              {voucherDiscount > 0 && (
                <div className="checkout-sum-row">
                  <span>Giảm giá voucher ({appliedVoucherCode}):</span>
                  <span className="checkout-sum-row__val checkout-sum-row__val--discount">
                    -{formatVnd(voucherDiscount)}
                  </span>
                </div>
              )}

              <div className="checkout-sum-divider" />

              <div className="checkout-total-row">
                <span className="checkout-total-title">Tổng thanh toán:</span>
                <div className="checkout-total-box">
                  <div className="checkout-total-num">{formatVnd(total)}</div>
                  <div className="checkout-total-tax">
                    (Đã bao gồm thuế VAT)
                  </div>
                </div>
              </div>

              {/* Member points */}
              <div className="checkout-member-points">
                <Sprout size={16} />
                <span>Điểm tích lũy thành viên: +{points} điểm Sen Xanh</span>
              </div>

              {/* Big CTA */}
              <button
                type="button"
                className="checkout-submit-btn"
                disabled={submitting || items.length === 0}
                onClick={handleConfirmOrder}
              >
                <span>TIẾN HÀNH ĐẶT HÀNG ({formatVnd(total)})</span>
                <ArrowRight size={17} />
              </button>

              <p className="checkout-terms-note">
                Nhấn Đặt hàng đồng nghĩa với việc bạn đồng ý với Điều khoản của Nông Sản Việt.
              </p>
            </div>

            {/* Box 3: Guarantee Commitments */}
            <div className="checkout-guarantee-card">
              <h4 className="checkout-guarantee-card__title">
                <ShieldCheck size={18} />
                <span>Bảo chứng cam kết Nông Sản Việt</span>
              </h4>
              <div className="checkout-guarantee-list">
                <div className="checkout-guarantee-item">
                  <Check size={14} className="checkout-guarantee-item__icon" />
                  <span>
                    <strong>100% hoàn tiền hoặc 1 đổi 1</strong> trong 24h nếu rau củ quả bị dập úa hoặc không đạt độ giòn tươi.
                  </span>
                </div>
                <div className="checkout-guarantee-item">
                  <Truck size={14} className="checkout-guarantee-item__icon" />
                  <span>
                    <strong>Giao hàng hỏa tốc trong ngày</strong>, bảo quản đóng gói cẩn thận đến tận tay khách hàng.
                  </span>
                </div>
                <div className="checkout-guarantee-item">
                  <Sprout size={14} className="checkout-guarantee-item__icon" />
                  <span>
                    <strong>Bao bì sinh học tự phân hủy</strong>, khay giấy kraft tái sinh thân thiện và giảm thiểu rác thải nhựa.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Address Selection Modal */}
      {showAddressModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: 20,
          }}
          onClick={() => setShowAddressModal(false)}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: 16,
              maxWidth: 540,
              width: '100%',
              padding: 24,
              boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {!isAddingNewAddress ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a' }}>Địa chỉ nhận hàng</h3>
                    <p style={{ margin: '4px 0 0 0', fontSize: 13, color: '#64748b' }}>Chọn địa chỉ bạn muốn giao đến</p>
                  </div>
                  <button
                    type="button"
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}
                    onClick={() => setShowAddressModal(false)}
                  >
                    <X size={20} />
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20, maxHeight: 360, overflowY: 'auto' }}>
                  {addresses.length > 0 ? (
                    addresses.map((addr) => {
                      const isSelected = (tempAddressId ?? selectedAddressId) === addr.id;
                      return (
                        <label
                          key={addr.id}
                          style={{
                            border: isSelected ? '1.5px solid #166534' : '1px solid #e2e8f0',
                            borderRadius: 12,
                            padding: 14,
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: 12,
                            background: isSelected ? '#f0fdf4' : '#ffffff',
                            cursor: 'pointer',
                            transition: 'all 0.2s',
                          }}
                          onClick={() => setTempAddressId(addr.id)}
                        >
                          <input
                            type="radio"
                            name="checkout_address_modal_radio"
                            checked={isSelected}
                            onChange={() => setTempAddressId(addr.id)}
                            style={{ accentColor: '#166534', marginTop: 3, cursor: 'pointer' }}
                          />
                          <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <span style={{ fontWeight: 700, fontSize: 14, color: '#0f172a' }}>
                                {addr.receiverName}
                              </span>
                              <span style={{ fontSize: 13, color: '#64748b' }}>| {addr.receiverPhone}</span>
                              {addr.isDefault && (
                                <span className="address-default-badge">Mặc định</span>
                              )}
                            </div>
                            <div style={{ fontSize: 13, color: '#475569', marginTop: 4, lineHeight: 1.4 }}>
                              {addr.detailAddress}
                            </div>
                          </div>
                        </label>
                      );
                    })
                  ) : (
                    <div style={{ textAlign: 'center', padding: '24px 0', color: '#64748b' }}>
                      <p style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>Chưa có địa chỉ nào trong sổ địa chỉ.</p>
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
                  <button
                    type="button"
                    className="cart-checkout-btn"
                    style={{ flex: 1, margin: 0 }}
                    onClick={() => {
                      if (tempAddressId) {
                        setSelectedAddressId(tempAddressId);
                      }
                      setShowAddressModal(false);
                    }}
                  >
                    Xác nhận địa chỉ
                  </button>
                  <button
                    type="button"
                    className="cart-continue-btn"
                    style={{ width: 'auto', padding: '0 16px', margin: 0 }}
                    onClick={() => setIsAddingNewAddress(true)}
                  >
                    + Thêm địa chỉ mới
                  </button>
                </div>

                <div style={{ textAlign: 'center', marginTop: 14 }}>
                  <button
                    type="button"
                    style={{ background: 'none', border: 'none', color: '#166534', fontSize: 13, fontWeight: 600, cursor: 'pointer', textDecoration: 'underline' }}
                    onClick={() => {
                      setShowAddressModal(false);
                      onNavigateProfileAddress();
                    }}
                  >
                    Quản lý toàn bộ sổ địa chỉ tài khoản →
                  </button>
                </div>
              </>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0f172a' }}>Thêm địa chỉ mới</h3>
                    <p style={{ margin: '4px 0 0 0', fontSize: 13, color: '#64748b' }}>Nhập thông tin nhận hàng của bạn</p>
                  </div>
                  <button
                    type="button"
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}
                    onClick={() => setIsAddingNewAddress(false)}
                  >
                    <X size={20} />
                  </button>
                </div>

                <form onSubmit={handleSaveNewAddress}>
                  {addAddressError && (
                    <div style={{ background: '#fee2e2', color: '#b91c1c', padding: '8px 12px', borderRadius: 8, fontSize: 13, marginBottom: 12 }}>
                      {addAddressError}
                    </div>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 16 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                        Họ và tên người nhận <span style={{ color: '#ef4444' }}>*</span>
                      </label>
                      <input
                        type="text"
                        className="driver-note-input"
                        style={{ width: '100%', boxSizing: 'border-box' }}
                        placeholder="Ví dụ: Nguyễn Văn A"
                        value={newReceiverName}
                        onChange={(e) => setNewReceiverName(e.target.value)}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                        Số điện thoại <span style={{ color: '#ef4444' }}>*</span>
                      </label>
                      <input
                        type="tel"
                        className="driver-note-input"
                        style={{ width: '100%', boxSizing: 'border-box' }}
                        placeholder="Ví dụ: 0988123456"
                        value={newReceiverPhone}
                        onChange={(e) => setNewReceiverPhone(e.target.value)}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                        Địa chỉ chi tiết <span style={{ color: '#ef4444' }}>*</span>
                      </label>
                      <input
                        type="text"
                        className="driver-note-input"
                        style={{ width: '100%', boxSizing: 'border-box' }}
                        placeholder="Số nhà, ngõ/ngách, tên đường, phường/xã, quận/huyện, tỉnh/thành"
                        value={newDetailAddress}
                        onChange={(e) => setNewDetailAddress(e.target.value)}
                      />
                    </div>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#334155', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={newIsDefault}
                        onChange={(e) => setNewIsDefault(e.target.checked)}
                        style={{ accentColor: '#166534' }}
                      />
                      <span>Đặt làm địa chỉ mặc định</span>
                    </label>
                  </div>

                  <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
                    <button
                      type="submit"
                      className="cart-checkout-btn"
                      style={{ flex: 1, margin: 0 }}
                      disabled={isSavingAddress}
                    >
                      {isSavingAddress ? 'Đang lưu...' : 'Lưu và giao đến địa chỉ này'}
                    </button>
                    <button
                      type="button"
                      className="cart-continue-btn"
                      style={{ width: 'auto', padding: '0 16px', margin: 0 }}
                      onClick={() => {
                        if (addresses.length === 0) {
                          setShowAddressModal(false);
                        } else {
                          setIsAddingNewAddress(false);
                        }
                      }}
                    >
                      {addresses.length === 0 ? 'Đóng' : 'Quay lại'}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}



      <HomeFooter />
    </div>
  );
};
export default CheckoutPage;

