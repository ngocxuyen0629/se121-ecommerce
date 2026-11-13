import { useEffect, useRef, useState, type FC, type MouseEvent as ReactMouseEvent } from 'react';
import {
  MapPin,
  Search,
  Bell,
  Package,
  ShoppingBag,
  User as UserIcon,
  Phone,
  ChevronDown,
  LogOut,
  Sparkles,
  Check,
  Plus,
  LogIn,
  Pencil,
  X,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { Logo } from '../common/Logo';
import { scrollToSection, setPendingSection } from '../../utils/scrollToSection';
import { navigateToVendorChannel } from '../../utils/navigation';
import { getStoredUser, hasRole } from '../../utils/roles';
import { addressService } from '../../services/addressService';
import type { AddressItem } from '../../types/profile';
import { useStoreCategories } from '../../hooks/useStoreCategories';
import './HomeHeader.css';

// id trùng với id của các section trên trang chủ ('home' = đầu trang)
const NAV_ITEMS = [
  { id: 'home', label: 'Trang chủ' },
  { id: 'danh-muc', label: 'Danh mục' },
  { id: 'truy-xuat', label: 'Truy xuất nguồn gốc' },
  { id: 'khuyen-mai', label: 'Khuyến mãi' },
  { id: 've-chung-toi', label: 'Về chúng tôi' },
];

interface HomeHeaderProps {
  onNavigateAuth: (tab: 'login' | 'register') => void;
  onNavigateHome: () => void;
  onNavigateProfile?: (tab?: string) => void;
  currentUser?: { fullName?: string; email?: string; role?: string; roles?: string[] } | null;
  onLogout?: () => void;
  cartCount?: number;
  onNavigateCart?: () => void;
  activeNavId?: string;
  onNavigateProducts?: (categoryId?: number, keyword?: string) => void;
  initialSearchQuery?: string;
}

export const HomeHeader: FC<HomeHeaderProps> = ({
  onNavigateAuth,
  onNavigateHome,
  onNavigateProfile,
  currentUser,
  onLogout,
  cartCount = 0,
  onNavigateCart,
  activeNavId,
  onNavigateProducts,
  initialSearchQuery,
}) => {
  const [searchQuery, setSearchQuery] = useState(() => {
    if (initialSearchQuery !== undefined) return initialSearchQuery;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('q') || params.get('keyword') || '';
    }
    return '';
  });

  // Đồng bộ khi initialSearchQuery thay đổi (điều chỉnh state ngay trong lúc render)
  const [prevInitialSearchQuery, setPrevInitialSearchQuery] = useState(initialSearchQuery);
  if (initialSearchQuery !== prevInitialSearchQuery) {
    setPrevInitialSearchQuery(initialSearchQuery);
    if (initialSearchQuery !== undefined) {
      setSearchQuery(initialSearchQuery);
    }
  }

  const handleSearchSubmit = (e?: React.FormEvent, customKeyword?: string) => {
    if (e) e.preventDefault();
    const queryToUse = customKeyword !== undefined ? customKeyword : searchQuery;
    const trimmed = queryToUse.trim();
    if (trimmed) {
      if (onNavigateProducts) {
        onNavigateProducts(undefined, trimmed);
      } else {
        window.location.href = `/products?q=${encodeURIComponent(trimmed)}`;
      }
    } else {
      if (onNavigateProducts) {
        onNavigateProducts(undefined, undefined);
      } else {
        window.location.href = '/products';
      }
    }
  };
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const storeCategories = useStoreCategories();
  const catDropdownTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // --- Tính năng từ feat/home: Notifications, Address, Click outside ---
  const [showNotifications, setShowNotifications] = useState(false);
  const [showLocationDropdown, setShowLocationDropdown] = useState(false);
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [selectedAddress, setSelectedAddress] = useState<AddressItem | null>(null);

  // Guest address state (persisted in localStorage)
  const [guestAddress, setGuestAddress] = useState<string>(() => {
    return localStorage.getItem('guestDeliveryAddress') || '';
  });
  const [guestAddressInput, setGuestAddressInput] = useState<string>('');
  const [isEditingGuestAddress, setIsEditingGuestAddress] = useState<boolean>(false);

  // Prop không mang thông tin role thì đọc từ user đã lưu (localStorage/sessionStorage 'user')
  const roleSource = currentUser?.roles || currentUser?.role ? currentUser : getStoredUser();
  const isVendor = Boolean(currentUser) && hasRole(roleSource, 'VENDOR');
  const isAdmin = Boolean(currentUser) && hasRole(roleSource, 'ADMIN');

  const userWrapperRef = useRef<HTMLDivElement>(null);
  const notifWrapperRef = useRef<HTMLDivElement>(null);
  const locationWrapperRef = useRef<HTMLDivElement>(null);

  // Đăng xuất thì xóa danh sách địa chỉ (điều chỉnh state ngay trong lúc render)
  const [prevCurrentUser, setPrevCurrentUser] = useState(currentUser);
  if (currentUser !== prevCurrentUser) {
    setPrevCurrentUser(currentUser);
    if (!currentUser) {
      setAddresses([]);
      setSelectedAddress(null);
    }
  }

  // Fetch addresses when logged in
  useEffect(() => {
    if (currentUser) {
      addressService
        .getMyAddresses()
        .then((data) => {
          if (data && data.length > 0) {
            setAddresses(data);
            const def = data.find((a) => a.isDefault) || data[0];
            setSelectedAddress(def);
          } else {
            setAddresses([]);
            setSelectedAddress(null);
          }
        })
        .catch(() => {
          setAddresses([]);
          setSelectedAddress(null);
        });
    }
  }, [currentUser]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (userWrapperRef.current && !userWrapperRef.current.contains(target)) {
        setShowUserDropdown(false);
      }
      if (notifWrapperRef.current && !notifWrapperRef.current.contains(target)) {
        setShowNotifications(false);
      }
      if (locationWrapperRef.current && !locationWrapperRef.current.contains(target)) {
        setShowLocationDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSaveGuestAddress = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = guestAddressInput.trim();
    if (!trimmed) return;
    localStorage.setItem('guestDeliveryAddress', trimmed);
    setGuestAddress(trimmed);
    setIsEditingGuestAddress(false);
    setShowLocationDropdown(false);
  };

  const handleQuickSelectCity = (city: string) => {
    localStorage.setItem('guestDeliveryAddress', city);
    setGuestAddress(city);
    setGuestAddressInput(city);
    setIsEditingGuestAddress(false);
    setShowLocationDropdown(false);
  };

  const handleClearGuestAddress = () => {
    localStorage.removeItem('guestDeliveryAddress');
    setGuestAddress('');
    setGuestAddressInput('');
    setIsEditingGuestAddress(false);
  };

  // --- Scroll-spy Navigation ---
  const isHomePage =
    typeof window !== 'undefined' &&
    (window.location.pathname === '/' || window.location.pathname === '/home');
  const isCartPage =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/cart');

  const [activeNav, setActiveNav] = useState(() => {
    if (activeNavId !== undefined) return activeNavId;
    return isHomePage ? 'home' : '';
  });
  const lockUntil = useRef(0);

  // Trang chỉ định activeNavId hoặc không phải trang chủ: cập nhật mục active ngay trong lúc render
  const [navSource, setNavSource] = useState({ activeNavId, isHomePage });
  if (navSource.activeNavId !== activeNavId || navSource.isHomePage !== isHomePage) {
    setNavSource({ activeNavId, isHomePage });
    if (activeNavId !== undefined) {
      setActiveNav(activeNavId);
    } else if (!isHomePage) {
      // Nếu không phải trang chủ, không chạy scroll-spy gạch chân 'home'
      setActiveNav('');
    }
  }

  useEffect(() => {
    // Chỉ chạy scroll-spy trên trang chủ khi không có activeNavId
    if (activeNavId !== undefined || !isHomePage) return;

    const onScroll = () => {
      if (performance.now() < lockUntil.current) return;
      const headerOffset = (document.querySelector('.home-header') as HTMLElement | null)?.offsetHeight ?? 0;
      const line = headerOffset + 40;
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let current = 'home';
      for (const item of NAV_ITEMS) {
        if (item.id === 'home') continue;
        const el = document.getElementById(item.id);
        if (el && el.getBoundingClientRect().top <= line) current = item.id;
      }
      if (atBottom && window.scrollY > 0) current = NAV_ITEMS[NAV_ITEMS.length - 1].id;
      setActiveNav(current);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [activeNavId, isHomePage]);

  const handleNavClick = (e: ReactMouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    setActiveNav(id);
    lockUntil.current = e.timeStamp + 900;
    if (id === 'home') {
      onNavigateHome();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if ((id === 'danh-muc' || id === 'san-pham') && onNavigateProducts) {
      onNavigateProducts(0);
      return;
    }
    const targetId = id === 'danh-muc' ? 'san-pham' : id;
    if (!scrollToSection(targetId)) {
      // Đang ở trang khác (sản phẩm, giỏ hàng, truy xuất...): về trang chủ rồi cuộn tới section
      setPendingSection(targetId);
      onNavigateHome();
    }
  };

  return (
    <header className="home-header">
      {/* 1. Top Announcement Bar */}
      <div className="home-header__topbar">
        <div className="home-header__container home-header__topbar-inner">
          <div className="home-header__announcement">
            <span className="home-header__announcement-icon">🚚</span>
            <span>
              <strong>Miễn phí vận chuyển toàn quốc</strong> cho đơn hàng nông sản từ 300.000đ
            </span>
            <span className="home-header__topbar-divider">|</span>
            <span className="home-header__announcement-commit">
              Cam kết: Đổi mới trong ngày • Hoàn tiền 100% nếu không hài lòng
            </span>
          </div>
          <a href="#cam-ket" className="home-header__topbar-link">
            Tìm hiểu thêm
          </a>
        </div>
      </div>

      {/* 2. Main Navigation Header */}
      <div className="home-header__main">
        <div className="home-header__container home-header__main-inner">
          {/* Brand Logo */}
          <div className="home-header__logo-area" onClick={onNavigateHome}>
            <Logo variant="header" />
          </div>

          {/* Location Delivery Selector */}
          <div className="home-header__location" ref={locationWrapperRef}>
            <button
              type="button"
              className="home-header__location-btn"
              onClick={() => {
                setShowLocationDropdown((prev) => !prev);
                setShowUserDropdown(false);
                setShowNotifications(false);
              }}
              title={
                currentUser
                  ? 'Chọn địa chỉ nhận hàng'
                  : guestAddress
                  ? `Giao tới: ${guestAddress}`
                  : 'Bạn ở đâu? Nhấn để chọn khu vực giao hàng'
              }
            >
              <MapPin size={16} className="home-header__location-icon" />
              <div className="home-header__location-text">
                {currentUser ? (
                  <>
                    <span className="home-header__location-label">Giao tới:</span>
                    <span
                      className="home-header__location-address"
                      title={selectedAddress?.detailAddress || 'Chưa có địa chỉ'}
                    >
                      {selectedAddress ? selectedAddress.detailAddress : 'Chưa có địa chỉ'}
                    </span>
                  </>
                ) : guestAddress ? (
                  <>
                    <span className="home-header__location-label">Giao tới:</span>
                    <span className="home-header__location-address" title={guestAddress}>
                      {guestAddress}
                    </span>
                  </>
                ) : (
                  <span className="home-header__location-question">Bạn ở đâu?</span>
                )}
              </div>
              <ChevronDown
                size={14}
                className={`home-header__chevron ${showLocationDropdown ? 'home-header__chevron--rotated' : ''}`}
              />
            </button>

            {/* Dropdown danh sách địa chỉ hoặc 2 option cho khách */}
            {showLocationDropdown && (
              <div className="home-header__location-dropdown">
                <div className="home-header__location-dropdown-header">
                  <span className="home-header__location-dropdown-title">
                    {currentUser ? 'Địa chỉ nhận hàng' : 'Địa chỉ giao hàng'}
                  </span>
                  {currentUser && (
                    <button
                      type="button"
                      className="home-header__location-manage-btn"
                      onClick={() => {
                        setShowLocationDropdown(false);
                        if (onNavigateProfile) onNavigateProfile('addresses');
                      }}
                    >
                      <span>Sổ địa chỉ</span>
                    </button>
                  )}
                </div>

                {currentUser ? (
                  /* ĐÃ ĐĂNG NHẬP: Danh sách địa chỉ từ BE */
                  addresses.length > 0 ? (
                    <div className="home-header__location-list">
                      {addresses.map((addr) => {
                        const isSelected = selectedAddress?.id === addr.id;
                        return (
                          <div
                            key={addr.id}
                            className={`home-header__location-item ${isSelected ? 'home-header__location-item--selected' : ''}`}
                            onClick={() => {
                              setSelectedAddress(addr);
                              setShowLocationDropdown(false);
                            }}
                          >
                            <div className="home-header__location-item-info">
                              <div className="home-header__location-item-top">
                                <span className="home-header__location-item-name">{addr.receiverName}</span>
                                <span className="home-header__location-item-phone">({addr.receiverPhone})</span>
                                {addr.isDefault && (
                                  <span className="home-header__location-item-badge">Mặc định</span>
                                )}
                              </div>
                              <p className="home-header__location-item-address">{addr.detailAddress}</p>
                            </div>
                            {isSelected && <Check size={16} className="home-header__location-item-check" />}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="home-header__location-empty">
                      <p>Bạn chưa lưu địa chỉ nhận hàng nào.</p>
                      <button
                        type="button"
                        className="home-header__location-add-btn"
                        onClick={() => {
                          setShowLocationDropdown(false);
                          if (onNavigateProfile) onNavigateProfile('address_book');
                        }}
                      >
                        <Plus size={14} />
                        <span>Thêm địa chỉ mới</span>
                      </button>
                    </div>
                  )
                ) : (
                  /* GIAO DIỆN CHỌN ĐỊA CHỈ CHO KHÁCH (CHƯA ĐĂNG NHẬP) */
                  <div className="home-header__guest-location">
                    {/* 1. Đăng nhập để xem địa chỉ đã lưu */}
                    <div className="home-header__guest-auth-banner">
                      <div className="home-header__guest-auth-info">
                        <span className="home-header__guest-auth-title">
                          Đăng nhập để xem địa chỉ giao hàng
                        </span>
                        <p className="home-header__guest-auth-desc">
                          Chọn nhanh từ sổ địa chỉ đã lưu và nhận nhiều ưu đãi
                        </p>
                      </div>
                      <button
                        type="button"
                        className="home-header__guest-auth-btn"
                        onClick={() => {
                          setShowLocationDropdown(false);
                          onNavigateAuth('login');
                        }}
                      >
                        <LogIn size={14} />
                        <span>Đăng nhập</span>
                      </button>
                    </div>

                    <div className="home-header__guest-divider">
                      <span>Hoặc giao đến khu vực khác</span>
                    </div>

                    {/* 2. Nhập hoặc chọn khu vực nhận hàng */}
                    <div className="home-header__guest-manual-box">
                      {guestAddress && !isEditingGuestAddress ? (
                        <div className="home-header__guest-saved-address">
                          <div className="home-header__guest-saved-info">
                            <MapPin size={15} className="home-header__guest-saved-icon" />
                            <div className="home-header__guest-saved-texts">
                              <span className="home-header__guest-saved-tag">Đang giao đến:</span>
                              <span className="home-header__guest-saved-text" title={guestAddress}>
                                {guestAddress}
                              </span>
                            </div>
                          </div>
                          <div className="home-header__guest-saved-actions">
                            <button
                              type="button"
                              className="home-header__guest-action-btn"
                              title="Thay đổi khu vực"
                              onClick={() => {
                                setGuestAddressInput(guestAddress);
                                setIsEditingGuestAddress(true);
                              }}
                            >
                              <Pencil size={12} />
                              <span>Đổi</span>
                            </button>
                            <button
                              type="button"
                              className="home-header__guest-action-btn home-header__guest-action-btn--delete"
                              title="Xóa khu vực này"
                              onClick={handleClearGuestAddress}
                            >
                              <X size={12} />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="home-header__guest-input-wrap">
                          <label className="home-header__guest-input-label">
                            Nhập địa chỉ hoặc khu vực:
                          </label>
                          <form onSubmit={handleSaveGuestAddress} className="home-header__guest-form">
                            <div className="home-header__guest-input-group">
                              <input
                                type="text"
                                className="home-header__guest-input"
                                placeholder="Ví dụ: Ba Đình, Hà Nội hoặc Q.1, TP.HCM..."
                                value={guestAddressInput}
                                onChange={(e) => setGuestAddressInput(e.target.value)}
                                autoFocus={isEditingGuestAddress}
                              />
                              <button
                                type="submit"
                                className="home-header__guest-submit-btn"
                                disabled={!guestAddressInput.trim()}
                              >
                                Áp dụng
                              </button>
                            </div>
                            {isEditingGuestAddress && (
                              <button
                                type="button"
                                className="home-header__guest-cancel-btn"
                                onClick={() => setIsEditingGuestAddress(false)}
                              >
                                Hủy bỏ
                              </button>
                            )}
                          </form>
                        </div>
                      )}

                      {/* Gợi ý khu vực nhanh */}
                      <div className="home-header__guest-chips-area">
                        <span className="home-header__guest-chips-title">Khu vực phổ biến:</span>
                        <div className="home-header__guest-chips-list">
                          {['Hà Nội', 'TP. Hồ Chí Minh', 'Đà Nẵng', 'Cần Thơ', 'Hải Phòng'].map((city) => (
                            <button
                              key={city}
                              type="button"
                              className={`home-header__guest-chip ${guestAddress === city ? 'home-header__guest-chip--active' : ''}`}
                              onClick={() => handleQuickSelectCity(city)}
                            >
                              {city}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="home-header__guest-hint">
                        <span>💡 Dùng để ước tính thời gian giao hàng và phí vận chuyển.</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Search Bar with Popular Keywords */}
          <div className="home-header__search-area">
            <form
              className="home-header__search-form"
              onSubmit={handleSearchSubmit}
            >
              <input
                type="text"
                className="home-header__search-input"
                placeholder="Tìm kiếm rau quả tươi, gạo sạch, nếp nương, đặc sản OCOP..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="home-header__search-clear-btn"
                  onClick={() => setSearchQuery('')}
                  title="Xóa từ khóa"
                  aria-label="Xóa từ khóa"
                >
                  <X size={14} />
                </button>
              )}
              <button type="submit" className="home-header__search-btn">
                <Search size={16} />
                <span>Tìm kiếm</span>
              </button>
            </form>
            <div className="home-header__search-tags">
              {['Rau sạch Đà Lạt', 'Bưởi da xanh', 'Gạo ST25', 'Cam sành', 'Nấm hương'].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="home-header__tag-btn"
                  onClick={() => {
                    setSearchQuery(tag);
                    handleSearchSubmit(undefined, tag);
                  }}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          {/* Right Action Icons & User Account Area */}
          <div className="home-header__actions">
            {/* Khu vực tài khoản / thông báo cá nhân */}
            {currentUser ? (
              <>
                {/* 1. Notifications với dropdown */}
                <div className="home-header__notif-wrapper" ref={notifWrapperRef}>
                  <button
                    type="button"
                    className="home-header__action-icon"
                    aria-label="Thông báo"
                    title="Thông báo"
                    onClick={() => {
                      setShowNotifications((prev) => !prev);
                      setShowUserDropdown(false);
                    }}
                  >
                    <Bell size={20} />
                    <span className="home-header__badge">3</span>
                  </button>

                  {showNotifications && (
                    <div className="home-header__dropdown-menu home-header__notif-dropdown">
                      <div className="home-header__dropdown-header">
                        <p className="home-header__dropdown-name">Thông báo của bạn</p>
                        <p className="home-header__dropdown-email">3 thông báo mới chưa đọc</p>
                      </div>
                      <div className="home-header__notif-list">
                        <div className="home-header__notif-item">
                          <span className="home-header__notif-dot" />
                          <div className="home-header__notif-content">
                            <p className="home-header__notif-title">Đơn hàng #DH-2024-8849</p>
                            <p className="home-header__notif-desc">Đơn hàng nông sản đang trên đường giao tới bạn.</p>
                            <span className="home-header__notif-time">15 phút trước</span>
                          </div>
                        </div>
                        <div className="home-header__notif-item">
                          <span className="home-header__notif-dot" />
                          <div className="home-header__notif-content">
                            <p className="home-header__notif-title">Ưu đãi mùa vụ 15%</p>
                            <p className="home-header__notif-desc">Mã GIAM15 áp dụng cho tất cả trái cây miền Tây.</p>
                            <span className="home-header__notif-time">2 giờ trước</span>
                          </div>
                        </div>
                        <div className="home-header__notif-item">
                          <span className="home-header__notif-dot" />
                          <div className="home-header__notif-content">
                            <p className="home-header__notif-title">Chào mừng thành viên mới!</p>
                            <p className="home-header__notif-desc">Bạn đã nhận được voucher 50.000đ cho đơn đầu tiên.</p>
                            <span className="home-header__notif-time">1 ngày trước</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. My Orders */}
                <button
                  type="button"
                  className="home-header__action-icon"
                  aria-label="Đơn mua của tôi"
                  title="Đơn mua của tôi"
                  onClick={() => onNavigateProfile && onNavigateProfile('orders')}
                >
                  <Package size={20} />
                </button>

                {/* 3. Shopping Cart */}
                <button
                  type="button"
                  className={`home-header__action-icon ${isCartPage ? 'home-header__action-icon--active' : ''}`}
                  aria-label="Giỏ hàng"
                  title="Giỏ hàng của bạn"
                  onClick={onNavigateCart}
                >
                  <ShoppingBag size={20} />
                  {cartCount > 0 && <span className="home-header__badge">{cartCount}</span>}
                </button>

                {/* 4. Logged User Avatar & Dropdown */}
                <div className="home-header__user-wrapper" ref={userWrapperRef}>
                  <div className="home-header__logged-user">
                    <button
                      type="button"
                      className="home-header__user-btn"
                      onClick={() => {
                        setShowUserDropdown((prev) => !prev);
                        setShowNotifications(false);
                      }}
                    >
                      <div className="home-header__avatar">
                        {(currentUser.fullName || currentUser.email || 'U')[0].toUpperCase()}
                      </div>
                      <div className="home-header__user-info">
                        <span className="home-header__user-name">
                          {currentUser.fullName || currentUser.email?.split('@')[0]}
                        </span>
                        <span className="home-header__user-role">
                          {isVendor ? 'Người bán' : 'Thành viên VIP'}
                        </span>
                      </div>
                      <ChevronDown size={14} />
                    </button>

                    {/* Dropdown menu */}
                    {showUserDropdown && (
                      <div className="home-header__dropdown-menu">
                        <div className="home-header__dropdown-header">
                          <p className="home-header__dropdown-name">
                            {currentUser.fullName || 'Khách hàng'}
                          </p>
                          <p className="home-header__dropdown-email">{currentUser.email}</p>
                        </div>
                        <div className="home-header__dropdown-divider" />
                        <button
                          type="button"
                          className="home-header__dropdown-item"
                          onClick={() => {
                            setShowUserDropdown(false);
                            if (onNavigateProfile) onNavigateProfile('personal_info');
                          }}
                        >
                          <UserIcon size={16} />
                          <span>Tài khoản của tôi</span>
                        </button>
                        <button
                          type="button"
                          className="home-header__dropdown-item"
                          onClick={() => {
                            setShowUserDropdown(false);
                            if (onNavigateProfile) onNavigateProfile('orders');
                          }}
                        >
                          <Package size={16} />
                          <span>Đơn mua của tôi</span>
                        </button>
                        {isVendor && (
                          <button
                            type="button"
                            className="home-header__dropdown-item"
                            onClick={() => {
                              setShowUserDropdown(false);
                              navigateToVendorChannel();
                            }}
                          >
                            <Store size={16} className="text-leaf" />
                            <span>Kênh người bán</span>
                          </button>
                        )}
                        <button
                          type="button"
                          className="home-header__dropdown-item"
                          onClick={() => {
                            setShowUserDropdown(false);
                            window.history.pushState({ page: 'admin' }, '', '/admin');
                            window.dispatchEvent(new PopStateEvent('popstate'));
                          }}
                        >
                          <ShieldCheck size={16} className="text-leaf" />
                          <span>Trang Quản Trị (Admin)</span>
                        </button>
                        <div className="home-header__dropdown-divider" />
                        <button
                          type="button"
                          className="home-header__dropdown-item home-header__dropdown-item--logout"
                          onClick={() => {
                            setShowUserDropdown(false);
                            if (onLogout) onLogout();
                          }}
                        >
                          <LogOut size={16} />
                          <span>Đăng xuất</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </>
            ) : (
              /* CHƯA ĐĂNG NHẬP: HIỆN GIỎ HÀNG + NÚT ĐĂNG NHẬP / ĐĂNG KÝ */
              <>
                <button
                  type="button"
                  className={`home-header__action-icon ${isCartPage ? 'home-header__action-icon--active' : ''}`}
                  aria-label="Giỏ hàng"
                  title="Giỏ hàng của bạn"
                  onClick={onNavigateCart}
                >
                  <ShoppingBag size={20} />
                  {cartCount > 0 && <span className="home-header__badge">{cartCount}</span>}
                </button>
                <div className="home-header__auth-buttons">
                  <button
                    type="button"
                    className="home-header__btn-login"
                    onClick={() => onNavigateAuth('login')}
                  >
                    Đăng nhập
                  </button>
                  <button
                    type="button"
                    className="home-header__btn-register"
                    onClick={() => onNavigateAuth('register')}
                  >
                    <Sparkles size={14} />
                    <span>Đăng ký</span>
                    <span className="home-header__register-bonus">+50K</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 3. Sub-Navigation Bar */}
      <nav className="home-header__subnav">
        <div className="home-header__container home-header__subnav-inner">
          <ul className="home-header__nav-list">
            {NAV_ITEMS.map((item) => {
              if (item.id === 'danh-muc') {
                const isActive = activeNav === 'danh-muc' || activeNav === 'san-pham';
                return (
                  <li
                    key={item.id}
                    className={`home-header__nav-item home-header__nav-item--dropdown ${isActive ? 'home-header__nav-item--active' : ''}`}
                    onMouseEnter={() => {
                      if (catDropdownTimeoutRef.current) clearTimeout(catDropdownTimeoutRef.current);
                      setShowCategoryDropdown(true);
                    }}
                    onMouseLeave={() => {
                      catDropdownTimeoutRef.current = setTimeout(() => setShowCategoryDropdown(false), 200);
                    }}
                  >
                    <a
                      href="#san-pham"
                      aria-current={isActive ? 'true' : undefined}
                      className="home-header__nav-link--dropdown"
                      onClick={(e) => {
                        e.preventDefault();
                        setShowCategoryDropdown(false);
                        if (onNavigateProducts) onNavigateProducts(0);
                      }}
                    >
                      <span>{item.label}</span>
                      <ChevronDown size={14} className={`home-header__nav-chevron ${showCategoryDropdown ? 'is-open' : ''}`} />
                    </a>

                    {/* Category Dropdown Menu */}
                    {showCategoryDropdown && (
                      <div
                        className="home-header__cat-dropdown"
                        onMouseEnter={() => {
                          if (catDropdownTimeoutRef.current) clearTimeout(catDropdownTimeoutRef.current);
                          setShowCategoryDropdown(true);
                        }}
                        onMouseLeave={() => {
                          catDropdownTimeoutRef.current = setTimeout(() => setShowCategoryDropdown(false), 200);
                        }}
                      >
                        <div className="home-header__cat-dropdown-inner">
                          {/* Danh mục thật từ backend */}
                          <div className="home-header__cat-grid">
                            {storeCategories.map((cat) => (
                              <button
                                key={cat.id}
                                type="button"
                                className="home-header__cat-item"
                                onClick={() => {
                                  setShowCategoryDropdown(false);
                                  if (onNavigateProducts) onNavigateProducts(cat.id);
                                }}
                              >
                                <img src={cat.imageUrl || '/products/p2.jpg'} alt="" className="home-header__cat-thumb" />
                                <div className="home-header__cat-info">
                                  <strong>{cat.name}</strong>
                                  <small>{cat.productCount ?? 0} sản phẩm</small>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </li>
                );
              }

              return (
                <li
                  key={item.id}
                  className={`home-header__nav-item ${activeNav === item.id ? 'home-header__nav-item--active' : ''}`}
                >
                  <a
                    href={`#${item.id}`}
                    aria-current={activeNav === item.id ? 'true' : undefined}
                    onClick={(e) => handleNavClick(e, item.id)}
                  >
                    {item.label}
                  </a>
                </li>
              );
            })}
          </ul>

          <div className="home-header__subnav-right">
            <a href="tel:19006868" className="home-header__subnav-hotline">
              <Phone size={14} />
              <span>Hotline: <strong>1900 6868</strong> (8:00 - 21:00)</span>
            </a>
            {isAdmin && (
            <button
              type="button"
              onClick={() => {
                window.history.pushState({ page: 'admin' }, '', '/admin');
                window.dispatchEvent(new PopStateEvent('popstate'));
              }}
              className="home-header__subnav-hotline"
              style={{
                background: '#f0fdf4',
                color: '#274017',
                border: '1px solid #bbf7d0',
                borderRadius: '6px',
                padding: '0.2rem 0.65rem',
                cursor: 'pointer',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
              }}
              title="Vào giao diện quản trị viên Admin"
            >
              <ShieldCheck size={14} className="text-leaf" />
              <span>Cổng Admin</span>
            </button>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
};
