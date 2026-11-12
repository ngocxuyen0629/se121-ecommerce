import { type FC } from 'react';
import {
  ClipboardList,
  UserCheck,
  MapPin,
  Ticket,
  Sprout,
  Heart,
  FileCheck2,
  LogOut,
  ChevronRight,
  Headphones,
  PhoneCall,
  Camera,
  Award,
  Store,
  ArrowRight,
} from 'lucide-react';
import type { UserProfile, ProfileNavItem } from '../../types/profile';
import { navigateToVendorChannel } from '../../utils/navigation';
import { hasRole } from '../../utils/roles';
import './ProfileSidebar.css';

interface ProfileSidebarProps {
  user: UserProfile;
  navItems: ProfileNavItem[];
  activeNavId: string;
  onSelectNav: (id: string) => void;
  onLogout?: () => void;
  onStartSelling?: () => void;
}

export const ProfileSidebar: FC<ProfileSidebarProps> = ({
  user,
  navItems,
  activeNavId,
  onSelectNav,
  onLogout,
  onStartSelling,
}) => {
  const isVendor = hasRole(user, 'VENDOR');

  // Calculate progress percentage for loyalty tier
  const totalTierRange = user.maxPointsForTier - user.minPointsForTier;
  const currentProgress = user.points - user.minPointsForTier;
  const progressPercent = Math.min(
    Math.max(Math.round((currentProgress / totalTierRange) * 100), 10),
    100
  );

  const getIcon = (iconName: string) => {
    switch (iconName) {
      case 'orders':
        return <ClipboardList size={18} />;
      case 'user':
        return <UserCheck size={18} />;
      case 'map-pin':
        return <MapPin size={18} />;
      case 'ticket':
        return <Ticket size={18} />;
      case 'heart':
        return <Heart size={18} />;
      case 'sprout':
        return <Sprout size={18} />;
      case 'file-text':
        return <FileCheck2 size={18} />;
      case 'logout':
        return <LogOut size={18} />;
      default:
        return <ClipboardList size={18} />;
    }
  };

  return (
    <aside className="profile-sidebar">
      {/* 1. User Profile & Loyalty Tier Card */}
      <div className="profile-sidebar__card profile-sidebar__user-card">
        <div className="profile-sidebar__avatar-wrap">
          <div className="profile-sidebar__avatar">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name || 'Ảnh đại diện'}
                className="profile-sidebar__avatar-real-img"
              />
            ) : (
              <svg viewBox="0 0 64 64" className="profile-sidebar__avatar-img" fill="none">
                <defs>
                  <radialGradient id="sideAvatarGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#fef3c7" />
                    <stop offset="100%" stopColor="#dcfce7" />
                  </radialGradient>
                </defs>
                <circle cx="32" cy="32" r="31" fill="url(#sideAvatarGlow)" stroke="#16a34a" strokeWidth="2" />
                <circle cx="32" cy="24" r="12" fill="#78350f" />
                <ellipse cx="32" cy="23" rx="10" ry="11" fill="#fde68a" />
                <path d="M22 23C22 17 27 13 32 13C37 13 42 17 42 23C38 20 33 20 22 23Z" fill="#78350f" />
                <circle cx="28" cy="22" r="1.5" fill="#78350f" />
                <circle cx="36" cy="22" r="1.5" fill="#78350f" />
                <path d="M30 27Q32 29 34 27" stroke="#b45309" strokeWidth="1.2" strokeLinecap="round" />
                <path d="M19 56C19 45 24 40 32 40C40 40 45 45 45 56" fill="#15803d" />
              </svg>
            )}
            <button
              type="button"
              className="profile-sidebar__avatar-edit-btn"
              title="Đổi ảnh đại diện"
              aria-label="Đổi ảnh đại diện"
              onClick={() => onSelectNav('personal_info')}
            >
              <Camera size={11} />
            </button>
          </div>

          <div className="profile-sidebar__user-details">
            <h3 className="profile-sidebar__user-name">{user.name || user.email || 'Khách hàng'}</h3>
            <p className="profile-sidebar__user-phone">{user.phone || user.email}</p>
            <div className="profile-sidebar__tier-badge">
              <Award size={13} className="profile-sidebar__tier-icon" />
              <span>{user.tier} ({(user.points ?? 0).toLocaleString('vi-VN')} điểm)</span>
            </div>
          </div>
        </div>

        {/* Tier Progress bar */}
        <div className="profile-sidebar__progress-section">
          <div className="profile-sidebar__progress-labels">
            <span className="profile-sidebar__progress-current">
              Hạng hiện tại: <strong>{user.tier}</strong>
            </span>
            <span className="profile-sidebar__progress-target">
              Lên {user.nextTier} ({user.pointsNeeded} đ nữa)
            </span>
          </div>

          <div className="profile-sidebar__progress-track">
            <div
              className="profile-sidebar__progress-fill"
              style={{ width: `${progressPercent}%` }}
              role="progressbar"
              aria-valuenow={user.points}
              aria-valuemin={user.minPointsForTier}
              aria-valuemax={user.maxPointsForTier}
            />
          </div>

          <div className="profile-sidebar__progress-limits">
            <span>{user.minPointsForTier.toLocaleString('vi-VN')} điểm</span>
            <span>{user.maxPointsForTier.toLocaleString('vi-VN')} điểm</span>
          </div>
        </div>
      </div>

      {/* 2. Navigation Menu */}
      <nav className="profile-sidebar__nav-menu">
        <ul className="profile-sidebar__nav-list">
          {navItems.map((item) => {
            const isActive = activeNavId === item.id;
            return (
              <li key={item.id} className="profile-sidebar__nav-item-wrap">
                <button
                  type="button"
                  className={`profile-sidebar__nav-btn ${
                    isActive ? 'profile-sidebar__nav-btn--active' : ''
                  } ${item.isDanger ? 'profile-sidebar__nav-btn--danger' : ''}`}
                  onClick={() => {
                    if (item.id === 'logout') {
                      if (onLogout) onLogout();
                    } else {
                      onSelectNav(item.id);
                    }
                  }}
                >
                  <span className="profile-sidebar__nav-icon">{getIcon(item.icon)}</span>
                  <span className="profile-sidebar__nav-text">{item.label}</span>

                  {item.badge && (
                    <span
                      className={`profile-sidebar__nav-badge profile-sidebar__nav-badge--${item.badge.variant}`}
                    >
                      {item.badge.text}
                    </span>
                  )}

                  {!item.isDanger && !isActive && (
                    <ChevronRight size={15} className="profile-sidebar__nav-chevron" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* 3. Kênh người bán: VENDOR vào kênh người bán, người khác mở trang đăng ký nhà cung cấp */}
      {(isVendor || onStartSelling) && (
        <div className="profile-sidebar__seller-cta">
          <div className="profile-sidebar__seller-head">
            <span className="profile-sidebar__seller-icon">
              <Store size={18} />
            </span>
            <div>
              <h4 className="profile-sidebar__seller-title">
                {isVendor ? 'Gian hàng của bạn' : 'Bán hàng cùng Nông Sản Việt'}
              </h4>
              <p className="profile-sidebar__seller-desc">
                {isVendor
                  ? 'Quản lý sản phẩm và đơn hàng trong kênh người bán.'
                  : 'Đưa nông sản sạch của bạn đến tay người tiêu dùng.'}
              </p>
            </div>
          </div>
          {isVendor ? (
            <>
              <button
                type="button"
                className="profile-sidebar__seller-btn"
                onClick={navigateToVendorChannel}
              >
                Vào kênh người bán
                <ArrowRight size={15} />
              </button>
              {onStartSelling && (
                <button
                  type="button"
                  className="profile-sidebar__seller-link"
                  onClick={onStartSelling}
                >
                  Xem hồ sơ gian hàng
                </button>
              )}
            </>
          ) : (
            <button type="button" className="profile-sidebar__seller-btn" onClick={onStartSelling}>
              Bắt đầu bán hàng
              <ArrowRight size={15} />
            </button>
          )}
        </div>
      )}

      {/* 4. Priority Support Box */}
      <div className="profile-sidebar__support-box">
        <div className="profile-sidebar__support-header">
          <div className="profile-sidebar__support-icon-wrap">
            <Headphones size={20} />
          </div>
          <div className="profile-sidebar__support-text">
            <h4 className="profile-sidebar__support-title">Hỗ trợ ưu tiên 24/7</h4>
            <p className="profile-sidebar__support-desc">
              Chuyên viên nông nghiệp &amp; chuỗi cung ứng lạnh sẵn sàng hỗ trợ bạn.
            </p>
          </div>
        </div>

        <a href="tel:19006868" className="profile-sidebar__support-call-btn">
          <PhoneCall size={15} />
          <span className="profile-sidebar__support-number">1900 6868</span>
          <span className="profile-sidebar__support-tag">Miễn cước VIP</span>
        </a>
      </div>
    </aside>
  );
};
