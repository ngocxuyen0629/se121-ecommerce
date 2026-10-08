import { useState, type FC } from 'react';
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

interface HomeHeaderProps {
  onNavigateAuth: (tab: 'login' | 'register') => void;
  onNavigateHome: () => void;
  onNavigateProfile?: () => void;
  currentUser?: { fullName?: string; email?: string } | null;
  onLogout?: () => void;
  cartCount?: number;
}

export const HomeHeader: FC<HomeHeaderProps> = ({
  onNavigateAuth,
  onNavigateHome,
  onNavigateProfile,
  currentUser,
  onLogout,
  cartCount = 2,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showUserDropdown, setShowUserDropdown] = useState(false);

  const popularTags = [
    'Rau xà lách',
    'Dưa lưới Huỳnh Long',
    'Cà chua bi Dalat',
    'Gạo ST25',
  ];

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

            <div className="home-header__search-tags">
              {popularTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="home-header__tag-btn"
                  onClick={() => setSearchQuery(tag)}
                >
                  {tag}
                </button>
              ))}
            </div>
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

            <button className="home-header__action-icon" aria-label="Giỏ hàng">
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
            <li className="home-header__nav-item home-header__nav-item--active">
              <a href="#home">Trang chủ</a>
            </li>
            <li className="home-header__nav-item">
              <a href="#san-pham">Sản phẩm</a>
            </li>
            <li className="home-header__nav-item">
              <a href="#giao-nhanh">Giao nhanh</a>
            </li>
            <li className="home-header__nav-item">
              <a href="#truy-xuat">Truy xuất nguồn gốc</a>
            </li>
            <li className="home-header__nav-item">
              <a href="#khuyen-mai">Khuyến mãi</a>
            </li>
            <li className="home-header__nav-item">
              <a href="#ve-chung-toi">Về chúng tôi</a>
            </li>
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
