import React, { useCallback, useEffect, useState } from 'react';
import {
  TrendingUp,
  ShoppingBag,
  UsersRound,
  Award,
  BadgeCheck,
  ArrowRight,
  Receipt,
  UserPlus,
  ExternalLink,
  RefreshCw,
  BarChart3,
  ImageOff,
  Store,
  Info,
} from 'lucide-react';
import { VendorAvatar } from './VendorAvatar';
import { getBusinessTypeLabel } from './vendorLabels';
import { RevenueBarChart } from '../charts/RevenueBarChart';
import { fmtNumber } from '../charts/chartFormat';
import { adminService } from '../../services/adminService';
import { formatVnd } from '../../services/shoppingService';
import type { AdminDashboard, AdminOrderItem, OrderStatus, VendorItem } from '../../types/admin';
import type { AdminTabKey } from './AdminSidebar';
import './AdminOverview.css';

interface AdminOverviewSectionProps {
  recentOrders: AdminOrderItem[];
  pendingVendors: VendorItem[];
  onNavigateTab: (tab: AdminTabKey) => void;
  onSelectOrder: (order: AdminOrderItem) => void;
  onSelectVendor: (vendor: VendorItem) => void;
}

type Preset = 'today' | '7' | '30' | 'month';

const PRESETS: { key: Preset; label: string }[] = [
  { key: 'today', label: 'Hôm nay' },
  { key: '7', label: '7 ngày qua' },
  { key: '30', label: '30 ngày qua' },
  { key: 'month', label: 'Tháng này' },
];

const pad = (n: number) => String(n).padStart(2, '0');
const toIsoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const formatDate = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

const presetRange = (p: Preset) => {
  const today = new Date();
  const to = toIsoDate(today);
  if (p === 'today') return { from: to, to };
  if (p === 'month') return { from: `${today.getFullYear()}-${pad(today.getMonth() + 1)}-01`, to };
  const from = new Date(today);
  from.setDate(from.getDate() - (Number(p) - 1));
  return { from: toIsoDate(from), to };
};

const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  PROCESSING: 'Đang chuẩn bị',
  SHIPPING: 'Đang giao',
  DELIVERED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
};

/** % so với kỳ trước: ▲ xanh / ▼ đỏ; null = kỳ trước không có dữ liệu */
const ChangeBadge: React.FC<{ value: number | null }> = ({ value }) => {
  if (value === null) {
    return (
      <span className="aov-change aov-change--none" title="Kỳ trước không có dữ liệu để so sánh">
        —
      </span>
    );
  }
  if (value === 0) return <span className="aov-change aov-change--none">0%</span>;
  const up = value > 0;
  return (
    <span className={`aov-change ${up ? 'aov-change--up' : 'aov-change--down'}`}>
      {up ? '▲' : '▼'} {fmtNumber(Math.abs(value))}%
    </span>
  );
};

interface KpiCardProps {
  label: string;
  value: string;
  change: number | null;
  icon: React.ReactNode;
  iconClass: string;
  sub?: React.ReactNode;
}

const KpiCard: React.FC<KpiCardProps> = ({ label, value, change, icon, iconClass, sub }) => (
  <div className="admin-kpi-card">
    <div className="admin-kpi-top">
      <span className="admin-kpi-label">{label}</span>
      <div className={`admin-kpi-icon-box ${iconClass}`}>{icon}</div>
    </div>
    <div className="admin-kpi-value">{value}</div>
    <div className="aov-kpi-foot">
      <ChangeBadge value={change} />
      <span className="text-muted">so với kỳ trước</span>
    </div>
    {sub && <div className="aov-kpi-sub">{sub}</div>}
  </div>
);

export const AdminOverviewSection: React.FC<AdminOverviewSectionProps> = ({
  recentOrders,
  pendingVendors,
  onNavigateTab,
  onSelectOrder,
  onSelectVendor,
}) => {
  const [preset, setPreset] = useState<Preset>('7');
  // Tăng lên để tải lại cùng khoảng thời gian
  const [reloadKey, setReloadKey] = useState(0);
  const [data, setData] = useState<AdminDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Bật trạng thái tải ngay khi người dùng thao tác; effect chỉ cập nhật state khi có kết quả
  const reload = useCallback((p: Preset) => {
    setLoading(true);
    setError(null);
    setPreset(p);
    setReloadKey((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;
    const { from, to } = presetRange(preset);
    adminService
      .getDashboard(from, to)
      .then((d) => active && setData(d))
      .catch((e) => active && setError(e instanceof Error ? e.message : 'Không tải được số liệu tổng quan'))
      .finally(() => active && setLoading(false));
    // Đổi khoảng thời gian liên tục: bỏ kết quả của lần gọi cũ để không ghi đè số liệu mới
    return () => {
      active = false;
    };
  }, [preset, reloadKey]);

  const k = data?.kpis;
  const s = data?.snapshot;
  const maxCategory = Math.max(0, ...(data?.categories ?? []).map((c) => c.revenue));
  const maxVendor = Math.max(0, ...(data?.topVendors ?? []).map((v) => v.revenue));

  const actionItems: { key: AdminTabKey; label: string; count: number; icon: React.ReactNode }[] = s
    ? [
        { key: 'vendors', label: 'Nông hộ / HTX chờ duyệt', count: s.pendingVendors, icon: <UsersRound size={18} /> },
        { key: 'certifications', label: 'Giấy chứng nhận chờ duyệt', count: s.pendingCertifications, icon: <Award size={18} /> },
        {
          key: 'product_certifications',
          label: 'Chứng nhận sản phẩm chờ xác minh',
          count: s.pendingProductCertifications,
          icon: <BadgeCheck size={18} />,
        },
        { key: 'orders', label: 'Đơn hàng cần xử lý', count: s.ordersNeedingAction, icon: <ShoppingBag size={18} /> },
      ]
    : [];

  return (
    <div className="admin-section-container">
      {/* Tiêu đề & chọn khoảng thời gian */}
      <div className="admin-section-header aov-header">
        <div>
          <h1 className="admin-page-title">Bảng Điều Hành Toàn Sàn</h1>
          <p className="admin-page-desc">
            {data
              ? `Số liệu từ ${formatDate(data.from)} đến ${formatDate(data.to)}, so với ${formatDate(data.previousFrom)} – ${formatDate(data.previousTo)}.`
              : 'Theo dõi dòng tiền, đơn hàng, tiến độ kiểm duyệt nông hộ và chứng nhận.'}
          </p>
        </div>
        <div className="aov-toolbar">
          <div className="admin-date-filter-group" role="group" aria-label="Khoảng thời gian">
            {PRESETS.map((p) => (
              <button
                key={p.key}
                type="button"
                className={`admin-date-badge aov-preset ${preset === p.key ? 'is-active' : ''}`}
                aria-pressed={preset === p.key}
                onClick={() => reload(p.key)}
                disabled={loading && preset === p.key}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="admin-btn admin-btn-outline admin-btn-sm"
            onClick={() => reload(preset)}
            disabled={loading}
            title="Tải lại số liệu"
          >
            <RefreshCw size={14} className={loading ? 'aov-spin' : ''} />
          </button>
        </div>
      </div>

      {error && !data ? (
        <div className="aov-state aov-state--error">
          {error}
          <div>
            <button type="button" className="admin-btn admin-btn-outline admin-btn-sm" onClick={() => reload(preset)}>
              Thử lại
            </button>
          </div>
        </div>
      ) : !data || !k || !s ? (
        <div className="aov-state">Đang tải số liệu tổng quan...</div>
      ) : (
        <div className={`aov-body ${loading ? 'is-refreshing' : ''}`}>
          {error && <div className="aov-inline-error">{error}</div>}

          {/* KPI */}
          <div className="admin-kpi-grid">
            <KpiCard
              label="DOANH THU TOÀN SÀN"
              value={formatVnd(k.revenue)}
              change={k.revenueChange}
              icon={<TrendingUp size={20} />}
              iconClass="bg-emerald"
              sub={
                k.discount > 0
                  ? `${k.deliveredOrders} đơn đã giao · voucher ${formatVnd(k.discount)}`
                  : `${k.deliveredOrders} đơn đã giao`
              }
            />
            <KpiCard
              label="ĐƠN HÀNG MỚI"
              value={`${k.newOrders.toLocaleString('vi-VN')} đơn`}
              change={k.newOrdersChange}
              icon={<Receipt size={20} />}
              iconClass="bg-blue"
              sub={
                k.cancellationRate === null
                  ? 'Chưa có đơn trong kỳ'
                  : `${k.cancelledOrders} đơn đã hủy (${fmtNumber(k.cancellationRate)}%)`
              }
            />
            <KpiCard
              label="GIÁ TRỊ TRUNG BÌNH / ĐƠN"
              value={formatVnd(k.averageOrderValue)}
              change={k.averageOrderValueChange}
              icon={<ShoppingBag size={20} />}
              iconClass="bg-amber"
              sub="Tính trên đơn đã giao"
            />
            <KpiCard
              label="KHÁCH HÀNG MỚI"
              value={`${k.newCustomers.toLocaleString('vi-VN')} khách`}
              change={k.newCustomersChange}
              icon={<UserPlus size={20} />}
              iconClass="bg-purple"
              sub={`Tổng ${s.totalCustomers.toLocaleString('vi-VN')} khách · ${s.approvedVendors} nhà vườn đang bán`}
            />
          </div>

          {/* Việc cần xử lý (số liệu hiện tại, không phụ thuộc khoảng thời gian) */}
          <div className="aov-actions">
            {actionItems.map((a) => (
              <button
                key={a.key}
                type="button"
                className={`aov-action ${a.count > 0 ? 'has-items' : ''}`}
                onClick={() => onNavigateTab(a.key)}
              >
                <span className="aov-action__icon">{a.icon}</span>
                <span className="aov-action__text">
                  <strong>{a.count}</strong>
                  <span>{a.label}</span>
                </span>
                <ArrowRight size={15} className="aov-action__arrow" />
              </button>
            ))}
          </div>

          {/* Biểu đồ doanh thu + cơ cấu theo danh mục */}
          <div className="admin-charts-grid">
            <div className="admin-card">
              <div className="admin-card-header">
                <div>
                  <h3 className="admin-card-title">Doanh Thu Theo {data.groupBy === 'DAY' ? 'Ngày' : 'Tháng'}</h3>
                  <p className="admin-card-subtitle">Đơn đã giao, tính theo ngày giao hàng</p>
                </div>
              </div>
              {data.series.length <= 1 ? (
                <div className="aov-single">
                  <span className="text-muted text-xs">Doanh thu hôm nay</span>
                  <strong>{formatVnd(data.series[0]?.revenue ?? 0)}</strong>
                  <span className="text-muted text-xs">
                    {data.series[0]?.deliveredOrders ?? 0} đơn đã giao · {data.series[0]?.newOrders ?? 0} đơn mới
                  </span>
                </div>
              ) : k.revenue === 0 ? (
                <div className="aov-empty">
                  <BarChart3 size={26} />
                  <span>Chưa có đơn nào được giao trong khoảng thời gian này.</span>
                </div>
              ) : (
                <RevenueBarChart
                  groupBy={data.groupBy}
                  points={data.series.map((p) => ({ period: p.period, revenue: p.revenue, orders: p.deliveredOrders }))}
                  ordersLabel="đơn đã giao"
                />
              )}
            </div>

            <div className="admin-card">
              <div className="admin-card-header">
                <div>
                  <h3 className="admin-card-title">Cơ Cấu Doanh Số Theo Danh Mục</h3>
                  <p className="admin-card-subtitle">Tiền hàng trước voucher của đơn đã giao</p>
                </div>
              </div>
              {data.categories.length === 0 ? (
                <div className="aov-empty">Chưa có doanh số trong kỳ.</div>
              ) : (
                <ul className="aov-bars">
                  {data.categories.map((c) => (
                    <li key={c.categoryId ?? c.categoryName} className="aov-bars__row">
                      <div className="aov-bars__info">
                        <span className="aov-bars__name">{c.categoryName}</span>
                        <span className="aov-bars__value">
                          {formatVnd(c.revenue)} <span className="text-muted">({fmtNumber(c.percent)}%)</span>
                        </span>
                      </div>
                      <div className="aov-bars__track">
                        <div
                          className="aov-bars__fill"
                          style={{ width: `${maxCategory > 0 ? (c.revenue / maxCategory) * 100 : 0}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Top sản phẩm + top nhà vườn */}
          <div className="admin-two-col-grid">
            <div className="admin-card">
              <div className="admin-card-header">
                <div>
                  <h3 className="admin-card-title">Sản Phẩm Bán Chạy</h3>
                  <p className="admin-card-subtitle">Xếp theo tiền hàng trong kỳ</p>
                </div>
              </div>
              {data.topProducts.length === 0 ? (
                <div className="aov-empty">Chưa có sản phẩm nào được giao trong kỳ.</div>
              ) : (
                <ol className="aov-rank">
                  {data.topProducts.map((p, i) => (
                    <li key={p.productId} className="aov-rank__row">
                      <span className="aov-rank__no">{i + 1}</span>
                      {p.imageUrl ? (
                        <img className="aov-rank__img" src={p.imageUrl} alt="" />
                      ) : (
                        <span className="aov-rank__img" aria-hidden="true">
                          <ImageOff size={16} />
                        </span>
                      )}
                      <div className="aov-rank__main">
                        <span className="aov-rank__name">{p.productName}</span>
                        <span className="text-xs text-muted">
                          {p.vendorName || 'Sàn tự bán'} · đã bán {fmtNumber(p.quantitySold, 2)}
                        </span>
                      </div>
                      <strong className="aov-rank__value">{formatVnd(p.revenue)}</strong>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <div className="admin-card">
              <div className="admin-card-header">
                <div>
                  <h3 className="admin-card-title">Nhà Vườn Doanh Thu Cao</h3>
                  <p className="admin-card-subtitle">Doanh thu sau voucher của đơn đã giao</p>
                </div>
              </div>
              {data.topVendors.length === 0 ? (
                <div className="aov-empty">Chưa có nhà vườn nào có đơn giao trong kỳ.</div>
              ) : (
                <ol className="aov-rank">
                  {data.topVendors.map((v, i) => (
                    <li key={v.vendorId ?? 'platform'} className="aov-rank__row">
                      <span className="aov-rank__no">{i + 1}</span>
                      <span className="aov-rank__img" aria-hidden="true">
                        <Store size={16} />
                      </span>
                      <div className="aov-rank__main">
                        <span className="aov-rank__name">{v.vendorName}</span>
                        <div className="aov-bars__track aov-bars__track--thin">
                          <div
                            className="aov-bars__fill"
                            style={{ width: `${maxVendor > 0 ? (v.revenue / maxVendor) * 100 : 0}%` }}
                          />
                        </div>
                      </div>
                      <span className="aov-rank__value">
                        <strong>{formatVnd(v.revenue)}</strong>
                        <span className="text-xs text-muted">{v.deliveredOrders} đơn</span>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>

          <p className="aov-note">
            <Info size={13} />
            Doanh thu = tiền hàng − voucher của các đơn đã giao, không gồm phí vận chuyển (giống báo cáo của nhà vườn).
            Đơn mới, tỉ lệ hủy và khách hàng mới tính theo ngày tạo.
          </p>
        </div>
      )}

      {/* Đơn gần đây + hồ sơ chờ duyệt */}
      <div className="admin-two-col-grid">
        <div className="admin-card">
          <div className="admin-card-header">
            <div>
              <h3 className="admin-card-title">Đơn Hàng Gần Đây</h3>
              <p className="admin-card-subtitle">5 đơn mới nhất trên sàn</p>
            </div>
            <button type="button" className="admin-link-btn" onClick={() => onNavigateTab('orders')}>
              <span>Xem tất cả</span>
              <ArrowRight size={14} />
            </button>
          </div>

          {recentOrders.length === 0 ? (
            <div className="aov-empty">Chưa có đơn hàng nào.</div>
          ) : (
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
                  {recentOrders.slice(0, 5).map((order) => (
                    <tr key={order.id} className="hover:bg-sand-light">
                      <td className="font-mono font-medium text-ink">{order.orderCode}</td>
                      <td>
                        <div className="font-medium text-ink">{order.customerName}</div>
                        <div className="text-xs text-muted">{order.customerPhone}</div>
                      </td>
                      <td className="font-semibold text-ink">{formatVnd(order.totalAmount)}</td>
                      <td>
                        <span
                          className={`admin-status-badge badge-${order.payment.status === 'PAID' ? 'green' : 'amber'}`}
                        >
                          {order.payment.paymentMethod} • {order.payment.status === 'PAID' ? 'Đã TT' : 'Chờ TT'}
                        </span>
                      </td>
                      <td>
                        <span className={`admin-order-status-pill status-${order.status.toLowerCase()}`}>
                          {ORDER_STATUS_LABEL[order.status] ?? order.status}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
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
          )}
        </div>

        <div className="admin-card">
          <div className="admin-card-header">
            <div>
              <h3 className="admin-card-title">Nông Hộ Đăng Ký Chờ Duyệt</h3>
              <p className="admin-card-subtitle">Hồ sơ pháp lý & giấy phép kinh doanh nông hộ</p>
            </div>
            <button type="button" className="admin-link-btn" onClick={() => onNavigateTab('vendors')}>
              <span>Tất cả ({pendingVendors.length})</span>
              <ArrowRight size={14} />
            </button>
          </div>

          {pendingVendors.length === 0 ? (
            <div className="aov-empty">Không có hồ sơ nào đang chờ duyệt.</div>
          ) : (
            <div className="admin-pending-vendors-list">
              {pendingVendors.slice(0, 5).map((vendor) => (
                <div key={vendor.id} className="admin-pending-vendor-item">
                  <VendorAvatar vendor={vendor} className="admin-vendor-thumb" />
                  <div className="admin-vendor-summary">
                    <div className="font-semibold text-ink line-clamp-1">{vendor.name}</div>
                    <div className="text-xs text-muted">
                      {vendor.representativeName} • {vendor.phoneNumber}
                    </div>
                    <div className="admin-vendor-tags">
                      <span className="admin-tag-pill">{getBusinessTypeLabel(vendor.businessType)}</span>
                      {vendor.province && <span className="admin-tag-pill">{vendor.province}</span>}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="admin-btn admin-btn-primary admin-btn-xs"
                    onClick={() => onSelectVendor(vendor)}
                  >
                    Duyệt hồ sơ
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
