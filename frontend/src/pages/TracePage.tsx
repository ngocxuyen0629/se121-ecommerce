import { useEffect, useState, type FC } from 'react';
import {
  BadgeCheck,
  CalendarDays,
  Clock,
  ExternalLink,
  Hourglass,
  Layers,
  Leaf,
  MapPin,
  Package,
  QrCode,
  ShieldAlert,
  ShoppingBag,
  Sprout,
  Truck,
} from 'lucide-react';
import { HomeHeader } from '../components/home/HomeHeader';
import { HomeFooter } from '../components/home/HomeFooter';
import { getStoredCartCount, subscribeCartCount } from '../services/cartStorage';
import {
  traceabilityService,
  BATCH_STATUS_LABELS,
  CERT_STATUS_LABELS,
  type TraceResult,
} from '../services/traceabilityService';
import { CERT_LABELS, SEASON_LABELS } from '../services/shoppingService';
import './TracePage.css';

interface TracePageProps {
  code: string;
  onNavigateHome: () => void;
  onNavigateProductDetail: (productId: number) => void;
  onNavigateAuth: (tab?: 'login' | 'register') => void;
  onNavigateProfile?: (tab?: string) => void;
  onNavigateCart: () => void;
  onNavigateProducts?: (categoryId?: number, keyword?: string) => void;
  currentUser?: { fullName?: string; email?: string } | null;
  onLogout?: () => void;
}

const fmtDate = (iso?: string) => {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}/${m}/${y}` : iso;
};

export const TracePage: FC<TracePageProps> = ({
  code,
  onNavigateHome,
  onNavigateProductDetail,
  onNavigateAuth,
  onNavigateProfile,
  onNavigateCart,
  onNavigateProducts,
  currentUser,
  onLogout,
}) => {
  // Kết quả gắn với mã đã tra cứu; mã đổi thì coi như đang tải lại
  const [result, setResult] = useState<{ code: string; data: TraceResult | null; error: string | null } | null>(null);
  const [cartCount, setCartCount] = useState<number>(() => getStoredCartCount());

  useEffect(() => subscribeCartCount(setCartCount), []);

  useEffect(() => {
    let alive = true;
    traceabilityService
      .trace(code)
      .then((r) => alive && setResult({ code, data: r, error: null }))
      .catch((e) =>
        alive &&
        setResult({ code, data: null, error: e instanceof Error ? e.message : 'Không thể tải thông tin truy xuất' }),
      );
    return () => {
      alive = false;
    };
  }, [code]);

  const loading = result?.code !== code;
  const data = loading ? null : result.data;
  const error = loading ? null : result.error;

  const farmPlace = data?.farm
    ? [data.farm.ward, data.farm.district, data.farm.province].filter(Boolean).join(', ')
    : '';
  const approvedCount = data?.certifications.filter((c) => c.status === 'APPROVED').length ?? 0;

  return (
    <div className="trace-page">
      <HomeHeader
        onNavigateAuth={onNavigateAuth}
        onNavigateHome={onNavigateHome}
        onNavigateProfile={onNavigateProfile}
        currentUser={currentUser}
        onLogout={onLogout}
        cartCount={cartCount}
        onNavigateCart={onNavigateCart}
        onNavigateProducts={onNavigateProducts}
        activeNavId="truy-xuat"
      />

      <main className="trace-main">
        <nav className="trace-breadcrumb" aria-label="Đường dẫn">
          <button type="button" onClick={onNavigateHome}>
            Trang chủ
          </button>
          <span aria-hidden="true">›</span>
          <span>Truy xuất nguồn gốc</span>
          {data && (
            <>
              <span aria-hidden="true">›</span>
              <strong>{data.product.name}</strong>
            </>
          )}
        </nav>

        {loading && (
          <div className="trace-state" role="status">
            <div className="trace-spinner" />
            <p>Đang truy xuất nguồn gốc…</p>
          </div>
        )}

        {!loading && error && (
          <div className="trace-state trace-state--error" role="alert">
            <ShieldAlert size={40} />
            <h1>Không tìm thấy mã truy xuất</h1>
            <p>{error}</p>
            <button type="button" className="trace-btn" onClick={onNavigateHome}>
              Về trang chủ
            </button>
          </div>
        )}

        {!loading && data && (
          <>
            {/* Hero sản phẩm */}
            <section className="trace-hero">
              {data.product.imageUrl && (
                <img className="trace-hero__img" src={data.product.imageUrl} alt={data.product.name} />
              )}
              <div className="trace-hero__body">
                <span className="trace-hero__badge">
                  <BadgeCheck size={14} /> Mã truy xuất hợp lệ
                </span>
                <h1>{data.product.name}</h1>
                <p className="trace-hero__meta">
                  {data.product.region && (
                    <span>
                      <MapPin size={14} /> {data.product.region}
                    </span>
                  )}
                  {data.product.season && (
                    <span>
                      <Sprout size={14} /> Mùa {SEASON_LABELS[data.product.season] ?? data.product.season}
                    </span>
                  )}
                  <span>
                    <Package size={14} /> Lô {data.batch.batchCode}
                  </span>
                </p>
                {data.farm && (
                  <p className="trace-hero__farm">
                    Sản xuất bởi <strong>{data.farm.name}</strong>
                    {farmPlace ? ` · ${farmPlace}` : ''}
                  </p>
                )}
                <div className="trace-hero__actions">
                  <button
                    type="button"
                    className="trace-btn"
                    onClick={() => onNavigateProductDetail(data.product.id)}
                  >
                    <ShoppingBag size={16} /> Xem sản phẩm
                  </button>
                </div>
              </div>
              <div className="trace-hero__qr">
                <img src={traceabilityService.qrImageUrl(data.qrCode, 240)} alt={`Mã QR ${data.qrCode}`} />
                <span>
                  <QrCode size={13} /> {data.qrCode}
                </span>
              </div>
            </section>

            {/* Dải số liệu nhanh */}
            <section className="trace-stats" aria-label="Thông tin nhanh về lô hàng">
              <div className="trace-stat">
                <Sprout size={20} />
                <div>
                  <span>Ngày thu hoạch</span>
                  <strong>{fmtDate(data.batch.harvestDate)}</strong>
                </div>
              </div>
              <div className="trace-stat">
                <Hourglass size={20} />
                <div>
                  <span>Hạn sử dụng</span>
                  <strong>{fmtDate(data.batch.expiryDate)}</strong>
                </div>
              </div>
              <div className="trace-stat">
                <Truck size={20} />
                <div>
                  <span>Trạng thái lô</span>
                  <strong>{BATCH_STATUS_LABELS[data.batch.status] ?? data.batch.status}</strong>
                </div>
              </div>
              <div className="trace-stat">
                <Layers size={20} />
                <div>
                  <span>Sản lượng lô</span>
                  <strong>{data.batch.quantity != null ? data.batch.quantity : '—'}</strong>
                </div>
              </div>
            </section>

            <div className="trace-layout">
              {/* Cột chính: hành trình canh tác */}
              <div className="trace-col">
                <section className="trace-card">
                  <h2>
                    <Clock size={18} /> Hành trình canh tác &amp; thu hoạch
                  </h2>
                  {data.product.cultivationProcess && (
                    <p className="trace-process">{data.product.cultivationProcess}</p>
                  )}
                  {data.farmingLogs.length === 0 ? (
                    <p className="trace-empty">Lô này chưa có nhật ký canh tác chi tiết.</p>
                  ) : (
                    <ol className="trace-timeline">
                      {data.farmingLogs.map((log) => (
                        <li key={log.id}>
                          <span className="trace-timeline__dot" aria-hidden="true" />
                          <time>{fmtDate(log.activityDate)}</time>
                          <strong>{log.activityLabel}</strong>
                          {log.description && <p>{log.description}</p>}
                        </li>
                      ))}
                    </ol>
                  )}
                </section>

                {data.product.freshnessNote && (
                  <section className="trace-card trace-card--note">
                    <h2>
                      <Leaf size={18} /> Hướng dẫn bảo quản
                    </h2>
                    <p>{data.product.freshnessNote}</p>
                  </section>
                )}
              </div>

              {/* Cột phụ: nông trại, chứng nhận, thông tin lô */}
              <aside className="trace-col">
                <section className="trace-card">
                  <h2>
                    <MapPin size={18} /> Nông trại sản xuất
                  </h2>
                  {data.farm ? (
                    <>
                      <div className="trace-farm">
                        {data.farm.avatarUrl && <img src={data.farm.avatarUrl} alt={data.farm.name} />}
                        <div>
                          <strong>{data.farm.name}</strong>
                          <span>{farmPlace || data.farm.address}</span>
                        </div>
                      </div>
                      {data.farm.description && <p className="trace-muted">{data.farm.description}</p>}
                      {data.farm.address && <p className="trace-muted">{data.farm.address}</p>}
                      {data.farm.latitude != null && data.farm.longitude != null && (
                        <a
                          className="trace-link"
                          href={`https://www.google.com/maps?q=${data.farm.latitude},${data.farm.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Xem vị trí trên bản đồ <ExternalLink size={14} />
                        </a>
                      )}
                    </>
                  ) : (
                    <p className="trace-muted">Chưa có thông tin nông trại cho sản phẩm này.</p>
                  )}
                </section>

                <section className="trace-card">
                  <h2>
                    <BadgeCheck size={18} /> Chứng nhận ({approvedCount}/{data.certifications.length})
                  </h2>
                  {data.certifications.length === 0 ? (
                    <p className="trace-empty">Sản phẩm chưa gắn chứng nhận.</p>
                  ) : (
                    <div className="trace-certs">
                      {data.certifications.map((c) => (
                        <article key={c.id} className={`trace-cert trace-cert--${c.status.toLowerCase()}`}>
                          <div className="trace-cert__head">
                            <strong>{CERT_LABELS[c.type] ?? c.type}</strong>
                            <span className="trace-cert__status">{CERT_STATUS_LABELS[c.status] ?? c.status}</span>
                          </div>
                          <p>Mã: {c.certificateCode}</p>
                          {c.issuer && <p>Cấp bởi: {c.issuer}</p>}
                          <p>
                            Hiệu lực: {fmtDate(c.issueDate)} – {fmtDate(c.expiryDate)}
                          </p>
                          {c.documentUrl && (
                            <a className="trace-link" href={c.documentUrl} target="_blank" rel="noreferrer">
                              Xem giấy chứng nhận <ExternalLink size={14} />
                            </a>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </section>

                <section className="trace-card">
                  <h2>
                    <CalendarDays size={18} /> Thông tin lô hàng
                  </h2>
                  <dl className="trace-dl">
                    <div>
                      <dt>Mã lô</dt>
                      <dd>{data.batch.batchCode}</dd>
                    </div>
                    <div>
                      <dt>Ngày sản xuất</dt>
                      <dd>{fmtDate(data.batch.productionDate)}</dd>
                    </div>
                    <div>
                      <dt>Mã truy xuất</dt>
                      <dd>{data.qrCode}</dd>
                    </div>
                    <div>
                      <dt>Còn lại trong kho</dt>
                      <dd>{data.batch.remainingQuantity != null ? data.batch.remainingQuantity : '—'}</dd>
                    </div>
                  </dl>
                </section>
              </aside>
            </div>
          </>
        )}
      </main>

      <HomeFooter />
    </div>
  );
};

export default TracePage;
