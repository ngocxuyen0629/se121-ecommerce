import React from 'react';
import {
  LayoutDashboard,
  UsersRound,
  Award,
  BadgeCheck,
  Layers,
  Package,
  QrCode,
  ShoppingBag,
  TicketPercent,
  MessageSquareCheck,
  ChevronRight,
  HelpCircle,
  Database,
} from 'lucide-react';

export type AdminTabKey =
  | 'overview'
  | 'vendors'
  | 'certifications'
  | 'product_certifications'
  | 'categories'
  | 'products'
  | 'traceability'
  | 'orders'
  | 'vouchers'
  | 'users_reviews';

interface AdminSidebarProps {
  activeTab: AdminTabKey;
  onTabChange: (tab: AdminTabKey) => void;
  pendingVendorsCount: number;
  pendingCertsCount: number;
  pendingCertLinksCount?: number;
  pendingOrdersCount: number;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  activeTab,
  onTabChange,
  pendingVendorsCount,
  pendingCertsCount,
  pendingCertLinksCount = 0,
  pendingOrdersCount,
}) => {
  const menuItems: {
    key: AdminTabKey;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    badgeColor?: 'amber' | 'blue' | 'red';
  }[] = [
      {
        key: 'overview',
        label: 'Tổng Quan Hệ Thống',
        icon: <LayoutDashboard size={19} />,
      },
      {
        key: 'vendors',
        label: 'Duyệt Nông Hộ / HTX',
        icon: <UsersRound size={19} />,
        badge: pendingVendorsCount,
        badgeColor: 'amber',
      },
      {
        key: 'certifications',
        label: 'Chứng Nhận Nông Nghiệp',
        icon: <Award size={19} />,
        badge: pendingCertsCount,
        badgeColor: 'amber',
      },
      {
        key: 'product_certifications',
        label: 'Xác Minh CN Sản Phẩm',
        icon: <BadgeCheck size={19} />,
        badge: pendingCertLinksCount,
        badgeColor: 'amber',
      },
      {
        key: 'categories',
        label: 'Danh Mục',
        icon: <Layers size={19} />,
      },
      {
        key: 'products',
        label: 'Sản Phẩm',
        icon: <Package size={19} />,
      },
      {
        key: 'traceability',
        label: 'Lô Hàng & Truy Xuất QR',
        icon: <QrCode size={19} />,
      },
      {
        key: 'orders',
        label: 'Đơn Hàng',
        icon: <ShoppingBag size={19} />,
        badge: pendingOrdersCount,
        badgeColor: 'blue',
      },
      {
        key: 'vouchers',
        label: 'Mã Giảm Giá',
        icon: <TicketPercent size={19} />,
      },
      {
        key: 'users_reviews',
        label: 'Tài Khoản & Đánh Giá',
        icon: <MessageSquareCheck size={19} />,
      },
    ];

  return (
    <aside className="admin-sidebar">
      <div className="admin-sidebar-section-title">CHỨC NĂNG QUẢN TRỊ</div>
      <nav className="admin-sidebar-nav">
        {menuItems.map((item) => {
          const isActive = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              className={`admin-nav-item ${isActive ? 'is-active' : ''}`}
              onClick={() => onTabChange(item.key)}
            >
              <span className="admin-nav-item-icon">{item.icon}</span>
              <span className="admin-nav-item-label">{item.label}</span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span className={`admin-nav-item-badge badge-${item.badgeColor || 'amber'}`}>
                  {item.badge}
                </span>
              )}
              {isActive && <ChevronRight size={15} className="admin-nav-active-arrow" />}
            </button>
          );
        })}
      </nav>

      {/* Database Schema reference quick footer widget */}
      <div className="admin-sidebar-footer">
        <div className="admin-db-status-card">
          <div className="admin-db-status-header">
            <Database size={15} className="text-leaf" />
            <span>Database SE121 Connected</span>
          </div>
          <p className="admin-db-status-desc">
            Hệ thống quản trị chuỗi cung ứng nông sản an toàn
          </p>
          <div className="admin-db-status-meta">
            <span className="admin-dot-online"></span>
            <span>Hệ thống sẵn sàng (FE Prototype)</span>
          </div>
        </div>

        <div className="admin-help-box">
          <HelpCircle size={15} />
          <span>Hỗ trợ kỹ thuật SE121</span>
        </div>
      </div>
    </aside>
  );
};
