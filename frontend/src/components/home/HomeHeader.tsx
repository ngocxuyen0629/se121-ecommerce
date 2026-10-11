import { useEffect, useRef, useState, type FC, type MouseEvent } from 'react';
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
} from 'lucide-react';
import { Logo } from '../common/Logo';
import './HomeHeader.css';

// id trùng với id của các section trên trang chủ ('home' = đầu trang)
const NAV_ITEMS = [
  { id: 'home', label: 'Trang chủ' },
  { id: 'san-pham', label: 'Sản phẩm' },
  { id: 'giao-nhanh', label: 'Giao nhanh' },
  { id: 'truy-xuat', label: 'Truy xuất nguồn gốc' },
  { id: 'khuyen-mai', label: 'Khuyến mãi' },
  { id: 've-chung-toi', label: 'Về chúng tôi' },
];

interface HomeHeaderProps {
  onNavigateAuth: (tab: 'login' | 'register') => void;
  onNavigateHome: () => void;
  onNavigateProfile?: () => void;
  currentUser?: { fullName?: string; email?: string } | null;
  onLogout?: () => void;
  cartCount?: number;
  onNavigateCart?: () => void;
}

export const HomeHeader: FC<HomeHeaderProps> = ({
  onNavigateAuth,
  onNavigateHome,
  onNavigateProfile,
  currentUser,
  onLogout,
  cartCount = 0,
  onNavigateCart,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [activeNav, setActiveNav] = useState('home');
  // Khi vừa bấm menu, tạm dừng scroll-spy để mục được chọn không bị nhảy trong lúc cuộn
  const lockUntil = useRef(0);

  useEffect(() => {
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
      // Cuối trang: section cuối có thể quá ngắn để chạm tới đường kẻ, chọn mục cuối cùng
      if (atBottom && window.scrollY > 0) current = NAV_ITEMS[NAV_ITEMS.length - 1].id;
      setActiveNav(current);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleNavClick = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    setActiveNav(id);
    lockUntil.current = e.timeStamp + 900;
    if (id === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(id);
    if (!el) return;
    const headerOffset = (document.querySelector('.home-header') as HTMLElement | null)?.offsetHeight ?? 0;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - headerOffset, behavior: 'smooth' });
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
          <div className="home-header__location">
            <div className="home-header__location-btn">
              <MapPin size={16} className="home-header__location-icon" />
              <div className="home-header__location-text">
                <span className="home-header__location-label">Giao tới:</span>
                <span className="home-header__location-address">Ba Đình, Hà Nội</span>
              </div>
              <ChevronDown size={14} className="home-header__chevron" />
            </div>
          </div>

          {/* Search Bar with Popular Keywords */}
          <div className="home-header__search-area">
            <form
              className="home-header__search-form"
              onSubmit={(e) => {
                e.preventDefault();
              }}
            >
              <input
                type="text"
                className="home-header__search-input"
                placeholder="Tìm kiếm rau quả tươi, gạo sạch, nếp nương, đặc sản OCOP..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button type="submit" className="home-header__search-btn">
                <Search size={16} />
                <span>Tìm kiếm</span>
              </button>
            </form>
          </div>

          {/* Right Action Icons & User Account Area */}
          <div className="home-header__actions">
            <button className="home-header__action-icon" aria-label="Thông báo">
              <Bell size={20} />
              <span className="home-header__badge">3</span>
            </button>

            <button className="home-header__action-icon" aria-label="Đơn hàng">
              <Package size={20} />
            </button>

            <button className="home-header__action-icon" aria-label="Giỏ hàng" onClick={onNavigateCart}>
              <ShoppingBag size={20} />
              <span className="home-header__badge">{cartCount}</span>
            </button>

            {/* User Account / Login & Register */}
            <div className="home-header__user-wrapper">
              {currentUser ? (
                /* ĐÃ ĐĂNG NHẬP: Hiển thị tên người dùng */
                <div className="home-header__logged-user">
                  <button
                    type="button"
                    className="home-header__user-btn"
                    onClick={() => setShowUserDropdown(!showUserDropdown)}
                  >
                    <div className="home-header__avatar">
                      {(currentUser.fullName || currentUser.email || 'U')[0].toUpperCase()}
                    </div>
                    <div className="home-header__user-info">
                      <span className="home-header__user-name">
                        {currentUser.fullName || currentUser.email?.split('@')[0]}
                      </span>
                      <span className="home-header__user-role">Thành viên VIP</span>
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
                          if (onNavigateProfile) onNavigateProfile();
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
                          if (onNavigateProfile) onNavigateProfile();
                        }}
                      >
                        <Package size={16} />
                        <span>Đơn mua của tôi</span>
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
              ) : (
                /* CHƯA ĐĂNG NHẬP: Nút Đăng nhập & Đăng ký */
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
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Sub-Navigation Bar */}
      <nav className="home-header__subnav">
        <div className="home-header__container home-header__subnav-inner">
          <ul className="home-header__nav-list">
            {NAV_ITEMS.map((item) => (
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
            ))}
          </ul>

          <div className="home-header__subnav-right">
            <a href="tel:19006868" className="home-header__subnav-hotline">
              <Phone size={14} />
              <span>Hotline: <strong>1900 6868</strong> (8:00 - 21:00)</span>
            </a>
          </div>
        </div>
      </nav>
    </header>
  );
};
