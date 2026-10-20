import { useEffect, useState, type FC } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  Clock,
  ExternalLink,
  Leaf,
  MapPin,
  Package,
  QrCode,
  ShieldAlert,
  ShoppingBag,
  Sprout,
} from 'lucide-react';
import { Logo } from '../components/common/Logo';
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
}

const fmtDate = (iso?: string) => {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}/${m}/${y}` : iso;
};

export const TracePage: FC<TracePageProps> = ({ code, onNavigateHome, onNavigateProductDetail }) => {
  // Kết quả gắn với mã đã tra cứu; mã đổi thì coi như đang tải lại
  const [result, setResult] = useState<{ code: string; data: TraceResult | null; error: string | null } | null>(null);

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
      <header className="trace-header">
        <button type="button" className="trace-header__logo" onClick={onNavigateHome} aria-label="Về trang chủ">
          <Logo variant="header" showTagline={false} />
        </button>
        <button type="button" className="trace-header__back" onClick={onNavigateHome}>
          <ArrowLeft size={16} /> Về cửa hàng
        </button>
      </header>

      <main className="trace-main">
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

            <div className="trace-grid">
              {/* Thông tin lô */}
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
                    <dt>Trạng thái</dt>
                    <dd>{BATCH_STATUS_LABELS[data.batch.status] ?? data.batch.status}</dd>
                  </div>
                  <div>
                    <dt>Ngày sản xuất</dt>
                    <dd>{fmtDate(data.batch.productionDate)}</dd>
                  </div>
                  <div>
                    <dt>Ngày thu hoạch</dt>
                    <dd>{fmtDate(data.batch.harvestDate)}</dd>
                  </div>
                  <div>
                    <dt>Hạn sử dụng</dt>
                    <dd>{fmtDate(data.batch.expiryDate)}</dd>
                  </div>
                  <div>
                    <dt>Sản lượng lô</dt>
                    <dd>{data.batch.quantity != null ? data.batch.quantity : '—'}</dd>
                  </div>
                </dl>
                {data.product.freshnessNote && (
                  <p className="trace-note">
                    <Leaf size={14} /> {data.product.freshnessNote}
                  </p>
                )}
              </section>

              {/* Nông trại */}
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
            </div>

            {/* Nhật ký canh tác */}
            <section className="trace-card">
              <h2>
                <Clock size={18} /> Nhật ký canh tác &amp; thu hoạch
              </h2>
              {data.product.cultivationProcess && <p className="trace-muted">{data.product.cultivationProcess}</p>}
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

            {/* Chứng nhận */}
            <section className="trace-card">
              <h2>
                <BadgeCheck size={18} /> Chứng nhận ({approvedCount}/{data.certifications.length} đã xác thực)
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
          </>
        )}
      </main>
    </div>
  );
};

export default TracePage;
