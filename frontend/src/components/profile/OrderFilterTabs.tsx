import type { FC } from 'react';
import { Search, ChevronDown, SlidersHorizontal } from 'lucide-react';
import type { OrderStatus } from '../../types/profile';
import './OrderFilterTabs.css';

interface OrderFilterTabsProps {
  activeTab: OrderStatus;
  onTabChange: (tab: OrderStatus) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  timeRange: string;
  onTimeRangeChange: (val: string) => void;
  orderCounts: {
    all: number;
    cold_delivering: number;
    pending: number;
    completed: number;
    cancelled: number;
  };
  onOpenFilterModal?: () => void;
}

export const OrderFilterTabs: FC<OrderFilterTabsProps> = ({
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  timeRange,
  onTimeRangeChange,
  orderCounts,
  onOpenFilterModal,
}) => {
  const tabs: { key: OrderStatus; label: string; count: number }[] = [
    { key: 'all', label: 'Tất cả', count: orderCounts.all },
    { key: 'cold_delivering', label: 'Đang giao hàng lạnh', count: orderCounts.cold_delivering },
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

      {/* 2. Search & Time Range & Filter Row */}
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

        <div className="order-filters__time-dropdown">
          <select
            className="order-filters__select"
            value={timeRange}
            onChange={(e) => onTimeRangeChange(e.target.value)}
          >
            <option value="30d">30 ngày qua</option>
            <option value="60d">60 ngày qua</option>
            <option value="90d">3 tháng gần đây</option>
            <option value="2024">Năm 2024</option>
            <option value="all">Tất cả thời gian</option>
          </select>
          <ChevronDown size={14} className="order-filters__select-chevron" />
        </div>

        <button
          type="button"
          className="order-filters__filter-btn"
          onClick={onOpenFilterModal}
        >
          <SlidersHorizontal size={14} />
          <span>Lọc</span>
        </button>
      </div>
    </div>
  );
};
