import { useState, type FC } from 'react';
import {
  Search,
  Bell,
  ShoppingBag,
  ChevronDown,
  LogOut,
  User as UserIcon,
  Package,
  Heart,
  SlidersHorizontal,
} from 'lucide-react';
import { Logo } from '../common/Logo';
import type { UserProfile } from '../../types/profile';
import './ProfileNavbar.css';

interface ProfileNavbarProps {
  user: UserProfile;
  cartCount?: number;
  onNavigateHome?: () => void;
  onNavigateAuth?: () => void;
  onLogout?: () => void;
  onSelectTab?: (tabId: string) => void;
}

export const ProfileNavbar: FC<ProfileNavbarProps> = ({
  user,
  cartCount = 3,
  onNavigateHome,
  onNavigateAuth,
  onLogout,
  onSelectTab,
}) => {
  const [showDropdown, setShowDropdown] = useState(false);
  const [searchVal, setSearchVal] = useState('');

  return (
    <header className="profile-navbar">
      <div className="profile-navbar__inner">
        {/* Logo */}
        <div className="profile-navbar__brand" onClick={onNavigateHome} role="button" tabIndex={0}>
          <Logo variant="header" />
        </div>

        {/* Search Bar */}
        <div className="profile-navbar__search-wrapper">
          <div className="profile-navbar__search">
            <Search size={16} className="profile-navbar__search-icon" />
            <input
              type="text"
              placeholder="Tìm nông sản VietGAP..."
              value={searchVal}
              onChange={(e) => setSearchVal(e.target.value)}
              className="profile-navbar__search-input"
            />
            <button
              type="button"
              className="profile-navbar__search-filter-btn"
              title="Bộ lọc nâng cao"
            >
              <SlidersHorizontal size={14} />
            </button>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="profile-navbar__nav">
          <button type="button" className="profile-navbar__link" onClick={onNavigateHome}>
            Trang chủ
          </button>
          <a href="#san-pham" className="profile-navbar__link">
            Sản phẩm
          </a>
          <div className="profile-navbar__link-dropdown">
            <button type="button" className="profile-navbar__link profile-navbar__link--with-chevron">
              <span>Danh mục</span>
              <ChevronDown size={14} />
            </button>
          </div>
          <a href="#truy-xuat" className="profile-navbar__link">
            Truy xuất nguồn gốc
          </a>
          <a href="#khuyen-mai" className="profile-navbar__link">
            Khuyến mãi
          </a>
          <a href="#ve-chung-toi" className="profile-navbar__link">
            Về chúng tôi
          </a>
        </nav>

        {/* Right Action Icons & User Info */}
        <div className="profile-navbar__actions">
          {/* Notifications */}
          <button
            type="button"
            className="profile-navbar__icon-btn"
            aria-label="Thông báo"
            title="3 thông báo mới"
          >
            <Bell size={20} />
            <span className="profile-navbar__notif-badge" />
          </button>

          {/* Cart */}
          <button
            type="button"
            className="profile-navbar__icon-btn"
            aria-label="Giỏ hàng"
            title="Giỏ hàng có 3 sản phẩm"
          >
            <ShoppingBag size={20} />
            <span className="profile-navbar__cart-badge">{cartCount}</span>
          </button>

          {/* User profile dropdown trigger */}
          <div className="profile-navbar__user-menu">
            <button
              type="button"
              className="profile-navbar__user-pill"
              onClick={() => setShowDropdown(!showDropdown)}
              aria-expanded={showDropdown}
            >
              <div className="profile-navbar__avatar-container">
                <svg viewBox="0 0 40 40" className="profile-navbar__avatar-svg">
                  {/* Warm portrait avatar illustration */}
                  <defs>
                    <radialGradient id="avatarGlow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#fef3c7" />
                      <stop offset="100%" stopColor="#dcfce7" />
                    </radialGradient>
                  </defs>
                  <circle cx="20" cy="20" r="19" fill="url(#avatarGlow)" stroke="#16a34a" strokeWidth="1.5" />
                  {/* Woman profile avatar styled */}
                  <circle cx="20" cy="15" r="7" fill="#d97706" opacity="0.85" />
                  <ellipse cx="20" cy="14" rx="6" ry="6.5" fill="#fde68a" />
                  <path d="M14 14C14 10 17 8 20 8C23 8 26 10 26 14C24 12 21 12 14 14Z" fill="#78350f" />
                  <path d="M12 35C12 28 15 25 20 25C25 25 28 28 28 35" fill="#15803d" />
                  <circle cx="18" cy="14" r="1" fill="#78350f" />
                  <circle cx="22" cy="14" r="1" fill="#78350f" />
                  <path d="M19 17C19.5 17.5 20.5 17.5 21 17" stroke="#b45309" strokeWidth="0.8" strokeLinecap="round" />
                </svg>
                <span className="profile-navbar__online-dot" />
              </div>

              <div className="profile-navbar__user-names">
                <span className="profile-navbar__user-fullname">{user.name}</span>
                <span className="profile-navbar__user-tier">
                  <span className="profile-navbar__tier-dot" />
                  {user.tier}
                </span>
              </div>

              <ChevronDown size={14} className="profile-navbar__chevron" />
            </button>

            {/* Dropdown Menu */}
            {showDropdown && (
              <div className="profile-navbar__dropdown">
                <div className="profile-navbar__dropdown-header">
                  <strong>{user.name}</strong>
                  <span>{user.phone}</span>
                </div>
                <div className="profile-navbar__dropdown-divider" />
                <button
                  type="button"
                  className="profile-navbar__dropdown-item"
                  onClick={() => {
                    setShowDropdown(false);
                    if (onSelectTab) onSelectTab('personal_info');
                  }}
                >
                  <UserIcon size={15} />
                  <span>Tài khoản của tôi</span>
                </button>
                <button
                  type="button"
                  className="profile-navbar__dropdown-item"
                  onClick={() => {
                    setShowDropdown(false);
                    if (onSelectTab) onSelectTab('orders');
                  }}
                >
                  <Package size={15} />
                  <span>Đơn mua ({user.tier})</span>
                </button>
                <button
                  type="button"
                  className="profile-navbar__dropdown-item"
                  onClick={() => {
                    setShowDropdown(false);
                    if (onSelectTab) onSelectTab('farms');
                  }}
                >
                  <Heart size={15} />
                  <span>Nông trại yêu thích</span>
                </button>
                <div className="profile-navbar__dropdown-divider" />
                <button
                  type="button"
                  className="profile-navbar__dropdown-item profile-navbar__dropdown-item--logout"
                  onClick={() => {
                    setShowDropdown(false);
                    if (onLogout) onLogout();
                    else if (onNavigateAuth) onNavigateAuth();
                  }}
                >
                  <LogOut size={15} />
                  <span>Đăng xuất</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
