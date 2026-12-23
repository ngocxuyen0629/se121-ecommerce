import { useEffect, useState, type FC, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  FileWarning,
  Hourglass,
  MapPin,
  Package,
  PackageX,
  PackagePlus,
  RefreshCw,
  Sparkles,
  Sprout,
  Store,
} from 'lucide-react';
import { formatVnd } from '../../services/shoppingService';
import { ORDER_STATUS_LABEL, vendorOrderService, type VendorOrder } from '../../services/vendorOrderService';
import { vendorDashboardService } from '../../services/vendorDashboardService';
import type { VendorDashboard } from '../../types/vendorDashboard';
import type { BusinessType, VendorProfile } from '../../types/vendor';
import { VENDOR_SECTIONS, type VendorSectionKey } from './vendorSections';
import './VendorOrders.css';
import './VendorOverview.css';

interface VendorOverviewSectionProps {
  vendor: VendorProfile | null;
  onNavigateSection: (section: VendorSectionKey) => void;
  /** Mở hồ sơ đăng ký gian hàng (nút "Xem hồ sơ") */
  onOpenStoreProfile?: () => void;
}

const RECENT_ORDER_COUNT = 5;

const BUSINESS_TYPE_LABEL: Record<BusinessType, string> = {
  INDIVIDUAL: 'Hộ cá nhân',
  COOPERATIVE: 'Hợp tác xã',
  ENTERPRISE: 'Doanh nghiệp',
};

const formatDate = (iso?: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('vi-VN');
};

const formatDateTime = (iso?: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
};

const greeting = () => {
  const h = new Date().getHours();
  if (h < 11) return 'Chào buổi sáng';
  if (h < 14) return 'Chào buổi trưa';
  if (h < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
};

type TodoTone = 'urgent' | 'warn' | 'info';

interface TodoItem {
  key: string;
  tone: TodoTone;
  icon: ReactNode;
  title: string;
  hint: string;
  section: VendorSectionKey;
}

/** Sinh danh sách "Việc cần làm" từ số liệu tổng quan; việc gấp đứng trước */
const buildTodos = (d: VendorDashboard): TodoItem[] => {
  const todos: TodoItem[] = [];
  const o = d.orders.byStatus;
  const c = d.certifications;

  if (o.PENDING > 0) {
    todos.push({
      key: 'orders-pending',
      tone: 'urgent',
      icon: <ClipboardList size={18} />,
      title: `${o.PENDING} đơn chờ xác nhận`,
      hint: 'Xác nhận sớm để khách yên tâm chờ hàng',
      section: 'orders',
    });
  }
  if (o.CONFIRMED > 0) {
    todos.push({
      key: 'orders-confirmed',
      tone: 'warn',
      icon: <Package size={18} />,
      title: `${o.CONFIRMED} đơn cần chuẩn bị hàng`,
      hint: 'Đơn đã xác nhận, chờ đóng gói và giao',
      section: 'orders',
    });
  }
  if (d.batches.expiringSoon > 0) {
    todos.push({
      key: 'batches-expiring',
      tone: 'urgent',
      icon: <CalendarClock size={18} />,
      title: `${d.batches.expiringSoon} lô sắp hết hạn`,
      hint: 'Hạn sử dụng trong 7 ngày tới — ưu tiên bán hoặc cập nhật trạng thái lô',
      section: 'traceability',
    });
  }
  if (d.products.byStatus.OUT_OF_STOCK > 0) {
    todos.push({
      key: 'products-oos',
      tone: 'warn',
      icon: <PackageX size={18} />,
      title: `${d.products.byStatus.OUT_OF_STOCK} sản phẩm hết hàng`,
      hint: 'Nhập thêm hàng hoặc ẩn sản phẩm khỏi gian hàng',
      section: 'products',
    });
  }
  if (d.products.total === 0) {
    todos.push({
      key: 'products-empty',
      tone: 'info',
      icon: <PackagePlus size={18} />,
      title: 'Đăng sản phẩm đầu tiên',
      hint: 'Gian hàng chưa có sản phẩm nào để khách mua',
      section: 'products',
    });
  }
  if (c.expiringSoon > 0) {
    todos.push({
      key: 'certs-expiring',
      tone: 'warn',
      icon: <CalendarClock size={18} />,
      title: `${c.expiringSoon} chứng nhận sắp hết hạn`,
      hint: 'Hết hạn trong 30 ngày tới — chuẩn bị gia hạn và nộp lại giấy mới',
      section: 'certifications',
    });
  }
  if (c.byStatus.EXPIRED > 0) {
    todos.push({
      key: 'certs-expired',
      tone: 'warn',
      icon: <FileWarning size={18} />,
      title: `${c.byStatus.EXPIRED} chứng nhận đã hết hạn`,
      hint: 'Sản phẩm gắn chứng nhận này không còn hiển thị nhãn chất lượng',
      section: 'certifications',
    });
  }
  if (c.byStatus.REJECTED > 0) {
    todos.push({
      key: 'certs-rejected',
      tone: 'warn',
      icon: <AlertTriangle size={18} />,
      title: `${c.byStatus.REJECTED} chứng nhận bị từ chối`,
      hint: 'Xem lý do và nộp lại hồ sơ',
      section: 'certifications',
    });
  }
  if (c.pendingProductLinks > 0) {
    todos.push({
      key: 'cert-links-pending',
      tone: 'info',
      icon: <Hourglass size={18} />,
      title: `${c.pendingProductLinks} sản phẩm chờ xác minh chứng nhận`,
      hint: 'Quản trị viên đang đối chiếu sản phẩm với giấy chứng nhận',
      section: 'products',
    });
  }
  if (c.byStatus.PENDING > 0) {
    todos.push({
      key: 'certs-pending',
      tone: 'info',
      icon: <Hourglass size={18} />,
      title: `${c.byStatus.PENDING} chứng nhận đang chờ duyệt`,
      hint: 'Bạn sẽ được cập nhật khi quản trị viên xét duyệt',
      section: 'certifications',
    });
  }

  const rank: Record<TodoTone, number> = { urgent: 0, warn: 1, info: 2 };
  return todos.sort((a, b) => rank[a.tone] - rank[b.tone]);
};

export const VendorOverviewSection: FC<VendorOverviewSectionProps> = ({
  vendor,
  onNavigateSection,
  onOpenStoreProfile,
}) => {
  const [dashboard, setDashboard] = useState<VendorDashboard | null>(null);
  const [recent, setRecent] = useState<VendorOrder[]>([]);
  const [recentError, setRecentError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Tải số liệu tổng quan và đơn gần đây song song; đơn gần đây lỗi thì chỉ báo trong khung của nó
  useEffect(() => {
    let active = true;
    Promise.allSettled([vendorDashboardService.get(), vendorOrderService.list(null, 0, RECENT_ORDER_COUNT)])
      .then(([dash, orders]) => {
        if (!active) return;
        if (dash.status === 'fulfilled') {
          setDashboard(dash.value);
          setError(null);
        } else {
          setError(dash.reason instanceof Error ? dash.reason.message : 'Không tải được số liệu gian hàng');
        }
        if (orders.status === 'fulfilled') {
          setRecent(orders.value.content);
          setRecentError(null);
        } else {
          setRecentError(orders.reason instanceof Error ? orders.reason.message : 'Không tải được đơn hàng');
        }
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const reload = () => {
    setLoading(true);
    setReloadKey((k) => k + 1);
  };

  const joinedAt = formatDate(vendor?.createdAt);
  const location = [vendor?.district, vendor?.province].filter(Boolean).join(', ');
  const tools = VENDOR_SECTIONS.filter((s) => s.key !== 'overview' && s.key !== 'settings');
  const todos = dashboard ? buildTodos(dashboard) : [];

  const kpis = dashboard
    ? [
        {
          key: 'orders',
          section: 'orders' as const,
          icon: <ClipboardList size={20} />,
          label: 'Đơn cần xử lý',
          value: dashboard.orders.needsAction,
          sub: `${dashboard.orders.byStatus.PENDING} chờ xác nhận · ${dashboard.orders.total} đơn tổng cộng`,
          alert: dashboard.orders.needsAction > 0,
        },
        {
          key: 'products',
          section: 'products' as const,
          icon: <Package size={20} />,
          label: 'Sản phẩm đang bán',
          value: dashboard.products.byStatus.AVAILABLE,
          sub: `trên ${dashboard.products.total} sản phẩm · ${dashboard.products.byStatus.OUT_OF_STOCK} hết hàng`,
          alert: false,
        },
        {
          key: 'batches',
          section: 'traceability' as const,
          icon: <Sprout size={20} />,
          label: 'Lô đang canh tác',
          value: dashboard.batches.growing,
          sub: `${dashboard.batches.byStatus.IN_STOCK} lô đang có hàng · ${dashboard.batches.total} lô tổng cộng`,
          alert: false,
        },
        {
          key: 'certs',
          section: 'certifications' as const,
          icon: <BadgeCheck size={20} />,
          label: 'Chứng nhận đã duyệt',
          value: dashboard.certifications.byStatus.APPROVED,
          sub: `${dashboard.certifications.byStatus.PENDING} chờ duyệt · ${dashboard.certifications.expiringSoon} sắp hết hạn`,
          alert: false,
        },
      ]
    : [];

  return (
    <>
      <header className="vendor-channel__page-head">
        <div>
          <h1 className="vendor-channel__page-title">
            {vendor?.name ? `${greeting()}, ${vendor.name}` : 'Chào mừng đến Kênh người bán'}
          </h1>
          <p className="vendor-channel__page-desc">Tình hình gian hàng hôm nay và những việc bạn nên làm trước.</p>
        </div>
        <button
          type="button"
          className="vendor-channel__btn vendor-channel__btn--ghost"
          onClick={reload}
          disabled={loading}
        >
          <RefreshCw size={16} className={loading ? 'vover-spin' : undefined} /> Làm mới
        </button>
      </header>

      <section className="vendor-channel__panel vendor-channel__store">
        {vendor?.avatarUrl ? (
          <img className="vendor-channel__store-avatar" src={vendor.avatarUrl} alt="" />
        ) : (
          <span className="vendor-channel__store-avatar" aria-hidden="true">
            <Store size={26} />
          </span>
        )}
        <div className="vendor-channel__store-body">
          <div className="vendor-channel__store-name-row">
            <h2 className="vendor-channel__store-name">{vendor?.name || 'Gian hàng của bạn'}</h2>
            <span className="vendor-channel__status">Đang hoạt động</span>
          </div>
          <p className="vendor-channel__store-meta">
            {[
              vendor?.businessType ? BUSINESS_TYPE_LABEL[vendor.businessType] : null,
              vendor?.representativeName ? `Đại diện: ${vendor.representativeName}` : null,
              joinedAt ? `Tham gia ${joinedAt}` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {location && (
            <p className="vendor-channel__store-meta">
              <MapPin size={14} /> {location}
            </p>
          )}
        </div>
        {onOpenStoreProfile && (
          <button
            type="button"
            className="vendor-channel__btn vendor-channel__btn--ghost"
            onClick={onOpenStoreProfile}
          >
            Xem hồ sơ
          </button>
        )}
      </section>

      {loading && !dashboard ? (
        <div className="vover-kpis" aria-busy="true" aria-label="Đang tải số liệu">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="vover-kpi vover-kpi--skeleton">
              <span className="vover-skel vover-skel--icon" />
              <span className="vover-skel vover-skel--value" />
              <span className="vover-skel vover-skel--line" />
            </div>
          ))}
        </div>
      ) : error && !dashboard ? (
        <section className="vendor-channel__panel vover-error" role="alert">
          <AlertTriangle size={26} />
          <strong>Không tải được số liệu gian hàng</strong>
          <span>{error}</span>
          <button type="button" className="vendor-channel__btn vendor-channel__btn--primary" onClick={reload}>
            <RefreshCw size={16} /> Thử lại
          </button>
        </section>
      ) : (
        <>
          <div className="vover-kpis">
            {kpis.map((k) => (
              <button
                key={k.key}
                type="button"
                className={`vover-kpi ${k.alert ? 'vover-kpi--alert' : ''}`}
                onClick={() => onNavigateSection(k.section)}
              >
                <span className="vover-kpi__icon">{k.icon}</span>
                <span className="vover-kpi__value">{k.value.toLocaleString('vi-VN')}</span>
                <span className="vover-kpi__label">{k.label}</span>
                <span className="vover-kpi__sub">{k.sub}</span>
              </button>
            ))}
          </div>
          {error && (
            <p className="vover-inline-error" role="alert">
              Không cập nhật được số liệu mới nhất: {error}
            </p>
          )}
        </>
      )}

      <div className="vover-columns">
        <section className="vendor-channel__panel vover-panel" aria-labelledby="vover-todo-title">
          <h2 id="vover-todo-title" className="vendor-channel__section-title">
            Việc cần làm
          </h2>
          {loading && !dashboard ? (
            <ul className="vover-todos">
              {Array.from({ length: 3 }, (_, i) => (
                <li key={i} className="vover-skel vover-skel--row" />
              ))}
            </ul>
          ) : !dashboard ? (
            <p className="vover-muted">Chưa có số liệu để gợi ý việc cần làm.</p>
          ) : todos.length === 0 ? (
            <div className="vover-allgood">
              <span className="vover-allgood__icon">
                <CheckCircle2 size={26} />
              </span>
              <strong>Mọi thứ đã ổn</strong>
              <span>Không có đơn chờ xử lý hay việc gì cần bạn chú ý lúc này.</span>
            </div>
          ) : (
            <ul className="vover-todos">
              {todos.map((t) => (
                <li key={t.key}>
                  <button
                    type="button"
                    className={`vover-todo vover-todo--${t.tone}`}
                    onClick={() => onNavigateSection(t.section)}
                  >
                    <span className="vover-todo__icon">{t.icon}</span>
                    <span className="vover-todo__body">
                      <span className="vover-todo__title">{t.title}</span>
                      <span className="vover-todo__hint">{t.hint}</span>
                    </span>
                    <ArrowRight size={16} className="vover-todo__arrow" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="vendor-channel__panel vover-panel" aria-labelledby="vover-recent-title">
          <div className="vover-panel__head">
            <h2 id="vover-recent-title" className="vendor-channel__section-title">
              Đơn hàng gần đây
            </h2>
            <button type="button" className="vover-link" onClick={() => onNavigateSection('orders')}>
              Xem tất cả <ArrowRight size={14} />
            </button>
          </div>
          {loading && recent.length === 0 ? (
            <ul className="vover-orders">
              {Array.from({ length: 3 }, (_, i) => (
                <li key={i} className="vover-skel vover-skel--row" />
              ))}
            </ul>
          ) : recentError && recent.length === 0 ? (
            <p className="vover-muted vover-muted--error">{recentError}</p>
          ) : recent.length === 0 ? (
            <div className="vover-allgood">
              <span className="vover-allgood__icon vover-allgood__icon--muted">
                <ClipboardList size={24} />
              </span>
              <strong>Chưa có đơn hàng</strong>
              <span>Khi khách đặt nông sản của bạn, đơn sẽ hiện ở đây.</span>
            </div>
          ) : (
            <ul className="vover-orders">
              {recent.map((o) => (
                <li key={o.id}>
                  <button type="button" className="vover-order" onClick={() => onNavigateSection('orders')}>
                    <span className="vover-order__main">
                      <strong className="vover-order__code">{o.code}</strong>
                      <span className="vover-order__date">{formatDateTime(o.createdAt)}</span>
                    </span>
                    <span className="vover-order__side">
                      <span className="vover-order__total">{formatVnd(o.totalAmount)}</span>
                      <span className={`vord-status vord-status--${o.status.toLowerCase()}`}>
                        {ORDER_STATUS_LABEL[o.status]}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section aria-labelledby="vendor-tools-title">
        <h2 id="vendor-tools-title" className="vendor-channel__section-title">
          Công cụ quản lý
        </h2>
        <div className="vendor-channel__grid">
          {tools.map((t) => (
            <button
              key={t.key}
              type="button"
              className="vendor-channel__feature"
              onClick={() => onNavigateSection(t.key)}
            >
              <div className="vendor-channel__feature-top">
                <span className="vendor-channel__feature-icon">{t.icon}</span>
                {t.comingSoon && (
                  <span className="vendor-channel__badge">
                    <Sparkles size={12} /> Sắp ra mắt
                  </span>
                )}
              </div>
              <span className="vendor-channel__feature-title">{t.label}</span>
              <span className="vendor-channel__feature-desc">{t.desc}</span>
              <span className="vendor-channel__feature-link">
                Mở <ArrowRight size={14} />
              </span>
            </button>
          ))}
        </div>
      </section>
    </>
  );
};

export default VendorOverviewSection;
