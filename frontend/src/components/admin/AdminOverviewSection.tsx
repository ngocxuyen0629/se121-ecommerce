import React from 'react';
import {
  TrendingUp,
  ShoppingBag,
  UsersRound,
  Award,
  AlertTriangle,
  ArrowRight,
  Clock,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { VendorAvatar } from './VendorAvatar';
import { getBusinessTypeLabel } from './vendorLabels';
import type {
  AdminDashboardMetrics,
  AdminOrderItem,
  VendorItem,
} from '../../types/admin';
import type { AdminTabKey } from './AdminSidebar';

interface AdminOverviewSectionProps {
  metrics: AdminDashboardMetrics;
  recentOrders: AdminOrderItem[];
  pendingVendors: VendorItem[];
  onNavigateTab: (tab: AdminTabKey) => void;
  onSelectOrder: (order: AdminOrderItem) => void;
  onSelectVendor: (vendor: VendorItem) => void;
}

export const AdminOverviewSection: React.FC<AdminOverviewSectionProps> = ({
  metrics,
  recentOrders,
  pendingVendors,
  onNavigateTab,
  onSelectOrder,
  onSelectVendor,
}) => {
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(val);
  };

  return (
    <div className="admin-section-container">
      {/* Page Title & Time filter */}
      <div className="admin-section-header">
        <div>
          <h1 className="admin-page-title">Bảng Điều Hành Toàn Sàn</h1>
          <p className="admin-page-desc">
            Theo dõi dòng tiền, đơn hàng, tiến độ kiểm duyệt nông hộ và truy xuất nguồn gốc nông sản.
          </p>
        </div>
        <div className="admin-date-filter-group">
          <span className="admin-date-badge">Hôm nay</span>
          <span className="admin-date-badge is-active">7 ngày qua</span>
          <span className="admin-date-badge">Tháng này</span>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card card-revenue">
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">TỔNG DOANH THU TOÀN SÀN</span>
            <div className="admin-kpi-icon-box bg-emerald">
              <TrendingUp size={20} />
            </div>
          </div>
          <div className="admin-kpi-value">{formatCurrency(metrics.totalRevenue)}</div>
          <div className="admin-kpi-subtext positive">
            <span className="font-semibold">+{metrics.revenueGrowthPercent}%</span> so với tuần trước
          </div>
        </div>

        <div className="admin-kpi-card card-orders">
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">ĐƠN HÀNG TOÀN SÀN</span>
            <div className="admin-kpi-icon-box bg-blue">
              <ShoppingBag size={20} />
            </div>
          </div>
          <div className="admin-kpi-value">{metrics.totalOrders.toLocaleString()} đơn</div>
          <div className="admin-kpi-subtext neutral">
            <Clock size={13} className="inline mr-1" />
            <span className="font-semibold text-amber-700">{metrics.pendingOrdersCount}</span> đơn đang chờ xử lý
          </div>
        </div>

        <div
          className="admin-kpi-card card-actionable cursor-pointer"
          onClick={() => onNavigateTab('vendors')}
        >
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">NÔNG HỘ CHỜ DUYỆT</span>
            <div className="admin-kpi-icon-box bg-amber">
              <UsersRound size={20} />
            </div>
          </div>
          <div className="admin-kpi-value text-amber-700">
            {metrics.pendingVendorsCount} hồ sơ
          </div>
          <div className="admin-kpi-action-link">
            <span>Duyệt hồ sơ ngay</span>
            <ArrowRight size={14} />
          </div>
        </div>

        <div
          className="admin-kpi-card card-actionable cursor-pointer"
          onClick={() => onNavigateTab('certifications')}
        >
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">CHỨNG NHẬN CHỜ DUYỆT</span>
            <div className="admin-kpi-icon-box bg-purple">
              <Award size={20} />
            </div>
          </div>
          <div className="admin-kpi-value text-purple-700">
            {metrics.pendingCertificationsCount} chứng chỉ
          </div>
          <div className="admin-kpi-action-link">
            <span>VietGAP, OCOP, Organic</span>
            <ArrowRight size={14} />
          </div>
        </div>
      </div>

      {/* Critical Action Alerts Banner */}
      <div className="admin-alert-box">
        <div className="admin-alert-left">
          <div className="admin-alert-icon">
            <AlertTriangle size={20} className="text-amber-600" />
          </div>
          <div>
            <div className="admin-alert-title">
              Cảnh báo: Có {pendingVendors.length} đối tác nông nghiệp mới đăng ký mở gian hàng cần xác minh
            </div>
            <div className="admin-alert-desc">
              Bao gồm HTX Rau An Toàn Ka Đô (Lâm Đồng) và HTX Nông Dược Mộc Châu nộp CCCD và ĐKKD trong 24h qua.
            </div>
          </div>
        </div>
        <button
          className="admin-btn admin-btn-amber admin-btn-sm"
          onClick={() => onNavigateTab('vendors')}
        >
          Mở danh sách duyệt
        </button>
      </div>

      {/* Charts & Breakdown Grid */}
      <div className="admin-charts-grid">
        {/* Left: Revenue Trend Chart Visualizer */}
        <div className="admin-card">
          <div className="admin-card-header">
            <div>
              <h3 className="admin-card-title">Doanh Thu & Tăng Trưởng Đơn Hàng</h3>
              <p className="admin-card-subtitle">Thống kê theo 7 ngày gần nhất (đơn vị: Triệu VNĐ)</p>
            </div>
            <span className="admin-badge badge-green">
              <Sparkles size={12} className="inline mr-1" /> Tăng trưởng ổn định
            </span>
          </div>

          <div className="admin-chart-mock-container">
            <div className="admin-chart-bars">
              {[
                { day: 'T2 (22/10)', val: 32, orders: 180 },
                { day: 'T3 (23/10)', val: 45, orders: 210 },
                { day: 'T4 (24/10)', val: 38, orders: 195 },
                { day: 'T5 (25/10)', val: 56, orders: 280 },
                { day: 'T6 (26/10)', val: 68, orders: 340 },
                { day: 'T7 (27/10)', val: 82, orders: 420 },
                { day: 'CN (28/10)', val: 74, orders: 390 },
              ].map((item, idx) => (
                <div key={idx} className="admin-bar-col">
                  <div className="admin-bar-value">{item.val}M</div>
                  <div className="admin-bar-track">
                    <div
                      className="admin-bar-fill"
                      style={{ height: `${(item.val / 90) * 100}%` }}
                      title={`${item.day}: ${item.val} triệu đ (${item.orders} đơn)`}
                    ></div>
                  </div>
                  <span className="admin-bar-label">{item.day}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Category Distribution */}
        <div className="admin-card">
          <div className="admin-card-header">
            <div>
              <h3 className="admin-card-title">Cơ Cấu Doanh Số Theo Danh Mục</h3>
              <p className="admin-card-subtitle">Phân bổ theo nhóm sản phẩm nông nghiệp</p>
            </div>
          </div>

          <div className="admin-category-distribution-list">
            {[
              { name: 'Rau Lá & Củ Hữu Cơ', pct: 45, amount: '156.9 M', color: '#385723' },
              { name: 'Trái Cây Đặc Sản OCOP', pct: 32, amount: '111.6 M', color: '#94AB71' },
              { name: 'Gạo & Nông Sản Chế Biến', pct: 15, amount: '52.3 M', color: '#E8A838' },
              { name: 'Nấm & Dược Liệu Thảo Mộc', pct: 8, amount: '28.1 M', color: '#6366F1' },
            ].map((cat, idx) => (
              <div key={idx} className="admin-cat-dist-row">
                <div className="admin-cat-dist-info">
                  <div className="flex items-center gap-2">
                    <span
                      className="admin-cat-color-dot"
                      style={{ backgroundColor: cat.color }}
                    ></span>
                    <span className="font-medium text-ink">{cat.name}</span>
                  </div>
                  <div className="text-right">
                    <span className="font-semibold text-ink">{cat.amount}</span>
                    <span className="text-xs text-muted ml-2">({cat.pct}%)</span>
                  </div>
                </div>
                <div className="admin-cat-progress-track">
                  <div
                    className="admin-cat-progress-fill"
                    style={{ width: `${cat.pct}%`, backgroundColor: cat.color }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Two Column Table: Recent Orders & Pending Vendors */}
      <div className="admin-two-col-grid">
        {/* Recent Orders Table */}
        <div className="admin-card">
          <div className="admin-card-header">
            <div>
              <h3 className="admin-card-title">Đơn Hàng Gần Đây</h3>
              <p className="admin-card-subtitle">Cập nhật theo thời gian thực</p>
            </div>
            <button
              className="admin-link-btn"
              onClick={() => onNavigateTab('orders')}
            >
              <span>Xem tất cả</span>
              <ArrowRight size={14} />
            </button>
          </div>

          <div className="admin-table-responsive">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Mã Đơn</th>
                  <th>Khách Hàng</th>
                  <th>Tổng Tiền</th>
                  <th>Thanh Toán</th>
                  <th>Trạng Thái</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.slice(0, 4).map((order) => (
                  <tr key={order.id} className="hover:bg-sand-light">
                    <td className="font-mono font-medium text-ink">
                      {order.orderCode}
                    </td>
                    <td>
                      <div className="font-medium text-ink">{order.customerName}</div>
                      <div className="text-xs text-muted">{order.customerPhone}</div>
                    </td>
                    <td className="font-semibold text-ink">
                      {formatCurrency(order.totalAmount)}
                    </td>
                    <td>
                      <span
                        className={`admin-status-badge badge-${
                          order.payment.status === 'PAID' ? 'green' : 'amber'
                        }`}
                      >
                        {order.payment.paymentMethod} •{' '}
                        {order.payment.status === 'PAID' ? 'Đã TT' : 'Chờ TT'}
                      </span>
                    </td>
                    <td>
                      <span className={`admin-order-status-pill status-${order.status.toLowerCase()}`}>
                        {order.status === 'SHIPPING' && 'Đang giao'}
                        {order.status === 'PROCESSING' && 'Đang chuẩn bị'}
                        {order.status === 'PENDING' && 'Chờ duyệt'}
                        {order.status === 'DELIVERED' && 'Hoàn thành'}
                      </span>
                    </td>
                    <td>
                      <button
                        className="admin-icon-btn"
                        onClick={() => onSelectOrder(order)}
                        title="Xem chi tiết đơn hàng"
                      >
                        <ExternalLink size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Quick Pending Vendors Preview */}
        <div className="admin-card">
          <div className="admin-card-header">
            <div>
              <h3 className="admin-card-title">Nông Hộ Đăng Ký Chờ Duyệt</h3>
              <p className="admin-card-subtitle">Hồ sơ pháp lý & giấy phép kinh doanh nông hộ</p>
            </div>
            <button
              className="admin-link-btn"
              onClick={() => onNavigateTab('vendors')}
            >
              <span>Tất cả ({pendingVendors.length})</span>
              <ArrowRight size={14} />
            </button>
          </div>

          <div className="admin-pending-vendors-list">
            {pendingVendors.map((vendor) => (
              <div key={vendor.id} className="admin-pending-vendor-item">
                <VendorAvatar vendor={vendor} className="admin-vendor-thumb" />
                <div className="admin-vendor-summary">
                  <div className="font-semibold text-ink line-clamp-1">{vendor.name}</div>
                  <div className="text-xs text-muted">
                    {vendor.representativeName} • {vendor.phoneNumber}
                  </div>
                  <div className="admin-vendor-tags">
                    <span className="admin-tag-pill">{getBusinessTypeLabel(vendor.businessType)}</span>
                    <span className="admin-tag-pill">{vendor.province}</span>
                  </div>
                </div>
                <button
                  className="admin-btn admin-btn-primary admin-btn-xs"
                  onClick={() => onSelectVendor(vendor)}
                >
                  Duyệt hồ sơ
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
