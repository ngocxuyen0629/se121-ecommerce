import React from 'react';
import {
  Search,
  Bell,
  ArrowUpRight,
  ShieldCheck,
  Store,
  ChevronDown,
  Sparkles,
} from 'lucide-react';

interface AdminHeaderProps {
  onNavigateHome: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  pendingCount: number;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  onNavigateHome,
  searchQuery,
  onSearchChange,
  pendingCount,
}) => {
  return (
    <header className="admin-header">
      <div className="admin-header-left">
        <div className="admin-brand">
          <div className="admin-brand-icon">
            <ShieldCheck size={24} className="text-leaf" />
          </div>
          <div>
            <div className="admin-brand-title">AgriEco Admin</div>
            <div className="admin-brand-subtitle">Hệ Thống Quản Trị Sàn Nông Sản</div>
          </div>
        </div>

        <div className="admin-search-wrapper">
          <Search size={18} className="admin-search-icon" />
          <input
            type="text"
            className="admin-search-input"
            placeholder="Tìm nông hộ, mã đơn, mã lô QR, người dùng..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
      </div>

      <div className="admin-header-right">
        {/* Quick link back to customer store */}
        <button
          className="admin-switch-shop-btn"
          onClick={onNavigateHome}
          title="Xem trang bán lẻ nông sản của khách hàng"
        >
          <Store size={16} />
          <span>Về Cửa Hàng</span>
          <ArrowUpRight size={14} />
        </button>

        {/* Notification bell */}
        <div className="admin-notify-btn" title="Thông báo hệ thống">
          <Bell size={20} />
          {pendingCount > 0 && (
            <span className="admin-notify-badge">{pendingCount}</span>
          )}
        </div>

        {/* User profile dropdown avatar */}
        <div className="admin-profile-pill">
          <img
            src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80"
            alt="Admin Avatar"
            className="admin-profile-avatar"
          />
          <div className="admin-profile-info">
            <span className="admin-profile-name">Ban Quản Trị</span>
            <span className="admin-profile-role">
              <Sparkles size={11} className="inline mr-1" /> Super Admin
            </span>
          </div>
          <ChevronDown size={14} className="admin-profile-arrow" />
        </div>
      </div>
    </header>
  );
};
