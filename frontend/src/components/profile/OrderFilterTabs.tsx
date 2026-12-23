import type { FC } from 'react';
import { Search } from 'lucide-react';
import type { OrderStatus } from '../../types/profile';
import './OrderFilterTabs.css';

interface OrderFilterTabsProps {
  activeTab: OrderStatus;
  onTabChange: (tab: OrderStatus) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  orderCounts: {
    all: number;
    cold_delivering: number;
    pending: number;
    completed: number;
    cancelled: number;
  };
}

export const OrderFilterTabs: FC<OrderFilterTabsProps> = ({
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  orderCounts,
}) => {
  const tabs: { key: OrderStatus; label: string; count: number }[] = [
    { key: 'all', label: 'Tất cả', count: orderCounts.all },
    { key: 'cold_delivering', label: 'Đang xử lý & giao', count: orderCounts.cold_delivering },
    { key: 'pending', label: 'Chờ xác nhận', count: orderCounts.pending },
    { key: 'completed', label: 'Hoàn tất', count: orderCounts.completed },
    { key: 'cancelled', label: 'Đã hủy', count: orderCounts.cancelled },
  ];

  return (
    <div className="order-filters">
      {/* 1. Status Tabs */}
      <div className="order-filters__tabs" role="tablist">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`order-filters__tab-btn ${
                isActive ? 'order-filters__tab-btn--active' : ''
              }`}
              onClick={() => onTabChange(tab.key)}
            >
              <span>{tab.label}</span>
              <span className="order-filters__tab-count">({tab.count})</span>
            </button>
          );
        })}
      </div>

      {/* 2. Search */}
      <div className="order-filters__row">
        <div className="order-filters__search-wrap">
          <Search size={16} className="order-filters__search-icon" />
          <input
            type="text"
            className="order-filters__search-input"
            placeholder="Tìm theo Mã đơn hàng (ví dụ: NSV-89428) hoặc tên nông sản..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
      </div>
    </div>
  );
};
