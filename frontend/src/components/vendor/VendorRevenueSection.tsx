import { useEffect, useMemo, useRef, useState, type FC } from 'react';
import { BarChart3, ImageOff, Info, LoaderCircle, RefreshCw } from 'lucide-react';
import { formatVnd } from '../../services/shoppingService';
import { vendorRevenueService } from '../../services/vendorRevenueService';
import type {
  RevenueGroupBy,
  RevenuePoint,
  RevenueSummary,
  RevenueTopProduct,
} from '../../types/vendorRevenue';
import './VendorProducts.css';
import './VendorRevenue.css';

/**
 * Tab "Doanh thu" của kênh người bán.
 * Doanh thu = tiền hàng của đơn con đã giao (DELIVERED) trừ phần voucher sàn được chia, không gồm phí vận chuyển,
 * tính theo ngày giao. Tỉ lệ hủy tính trên các đơn được đặt trong kỳ. So sánh với kỳ trước có cùng số ngày.
 */

type Preset = '7' | '30' | '90' | 'year' | 'custom';

const PRESETS: { key: Preset; label: string }[] = [
  { key: '7', label: '7 ngày' },
  { key: '30', label: '30 ngày' },
  { key: '90', label: '90 ngày' },
  { key: 'year', label: 'Năm nay' },
  { key: 'custom', label: 'Tùy chọn' },
];

/** Xem theo ngày khi khoảng ≤ 90 ngày, dài hơn thì theo tháng */
const DAY_GROUPING_MAX_DAYS = 90;

// ===== Tiện ích ngày (theo giờ máy người dùng, định dạng yyyy-MM-dd) =====

const pad = (n: number) => String(n).padStart(2, '0');
const toIsoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseIsoDate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const daysBetween = (from: string, to: string) =>
  Math.round((parseIsoDate(to).getTime() - parseIsoDate(from).getTime()) / 86_400_000) + 1;

const presetRange = (p: Exclude<Preset, 'custom'>) => {
  const today = new Date();
  const to = toIsoDate(today);
  if (p === 'year') return { from: `${today.getFullYear()}-01-01`, to };
  const from = new Date(today);
  from.setDate(from.getDate() - (Number(p) - 1));
  return { from: toIsoDate(from), to };
};

const formatDate = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

/** Nhãn kỳ trên trục / tooltip */
const periodLabel = (period: string, groupBy: RevenueGroupBy, long = false) => {
  const [y, m, d] = period.split('-');
  if (groupBy === 'MONTH') return long ? `Tháng ${Number(m)}/${y}` : `${m}/${y.slice(2)}`;
  return long ? `${d}/${m}/${y}` : `${d}/${m}`;
};

// ===== Định dạng số =====

const fmtNumber = (n: number, digits = 1) => n.toLocaleString('vi-VN', { maximumFractionDigits: digits });

/** VND rút gọn cho trục biểu đồ: 1,2 tỷ / 1,2tr / 120k */
const formatVndCompact = (n: number) => {
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${fmtNumber(n / 1e9)} tỷ`;
  if (abs >= 1e6) return `${fmtNumber(n / 1e6)}tr`;
  if (abs >= 1e3) return `${fmtNumber(n / 1e3, 0)}k`;
  return fmtNumber(n, 0);
};

/** Bước chia trục tròn (1, 2, 2.5, 5 × 10^k) sao cho ~4 vạch phủ hết giá trị lớn nhất */
const niceStep = (max: number, ticks = 4) => {
  if (max <= 0) return 1;
  const raw = max / ticks;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => s >= raw) ?? 10 * mag;
  return step;
};

// ===== Ô chỉ số =====

interface ChangeBadgeProps {
  value: number | null;
  /** Tỉ lệ hủy: tăng là xấu, và đơn vị là điểm % */
  inverse?: boolean;
  unit?: string;
}

const ChangeBadge: FC<ChangeBadgeProps> = ({ value, inverse = false, unit = '%' }) => {
  if (value === null || value === undefined) {
    return (
      <span className="vrev-change vrev-change--none" title="Kỳ trước không có dữ liệu để so sánh">
        —
      </span>
    );
  }
  if (value === 0) {
    return <span className="vrev-change vrev-change--flat">0{unit}</span>;
  }
  const up = value > 0;
  const good = inverse ? !up : up;
  return (
    <span className={`vrev-change ${good ? 'vrev-change--good' : 'vrev-change--bad'}`}>
      {up ? '▲' : '▼'} {fmtNumber(Math.abs(value))}
      {unit}
    </span>
  );
};

interface KpiProps {
  label: string;
  value: string;
  sub?: string;
  change: number | null;
  inverse?: boolean;
  unit?: string;
}

const Kpi: FC<KpiProps> = ({ label, value, sub, change, inverse, unit }) => (
  <div className="vrev-kpi">
    <span className="vrev-kpi__label">{label}</span>
    <strong className="vrev-kpi__value">{value}</strong>
    <span className="vrev-kpi__foot">
      <ChangeBadge value={change} inverse={inverse} unit={unit} />
      <span className="vrev-kpi__vs">so với kỳ trước</span>
    </span>
    {sub && <span className="vrev-kpi__sub">{sub}</span>}
  </div>
);

// ===== Biểu đồ cột (SVG thuần) =====

interface ChartProps {
  points: RevenuePoint[];
  groupBy: RevenueGroupBy;
}

const CHART_HEIGHT = 240;
const PAD = { top: 16, right: 12, bottom: 30, left: 52 };

const RevenueChart: FC<ChartProps> = ({ points, groupBy }) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState<number | null>(null);

  // viewBox theo đúng bề rộng thực để chữ trên trục không bị co nhỏ khi xem trên điện thoại
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setWidth(Math.max(280, Math.round(el.clientWidth)));
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const innerW = width - PAD.left - PAD.right;
  const innerH = CHART_HEIGHT - PAD.top - PAD.bottom;
  const maxRevenue = Math.max(0, ...points.map((p) => p.revenue));
  const step = niceStep(maxRevenue);
  const yMax = Math.max(step * 4, step * Math.ceil(maxRevenue / step));
  const ticks = Array.from({ length: Math.round(yMax / step) + 1 }, (_, i) => i * step);

  const slot = points.length > 0 ? innerW / points.length : innerW;
  const barW = Math.max(2, Math.min(36, slot * 0.68));
  const y = (v: number) => PAD.top + innerH - (yMax > 0 ? (v / yMax) * innerH : 0);

  // Thưa nhãn trục x để không chồng chữ (mỗi nhãn ~52px)
  const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(1, Math.floor(innerW / 52))));

  const active = hover !== null ? points[hover] : null;
  const activeX = hover !== null ? PAD.left + slot * hover + slot / 2 : 0;

  return (
    <div className="vrev-chart" ref={wrapRef} onMouseLeave={() => setHover(null)}>
      <svg
        className="vrev-chart__svg"
        viewBox={`0 0 ${width} ${CHART_HEIGHT}`}
        width="100%"
        height={CHART_HEIGHT}
        role="img"
        aria-label={`Biểu đồ doanh thu theo ${groupBy === 'DAY' ? 'ngày' : 'tháng'}`}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line className="vrev-chart__grid" x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} />
            <text className="vrev-chart__axis" x={PAD.left - 8} y={y(t)} textAnchor="end" dominantBaseline="middle">
              {formatVndCompact(t)}
            </text>
          </g>
        ))}

        {points.map((p, i) => {
          const cx = PAD.left + slot * i + slot / 2;
          const top = y(p.revenue);
          const h = PAD.top + innerH - top;
          return (
            <g key={p.period}>
              {p.revenue > 0 && (
                <rect
                  className={`vrev-chart__bar ${hover === i ? 'vrev-chart__bar--on' : ''}`}
                  x={cx - barW / 2}
                  y={top}
                  width={barW}
                  height={Math.max(h, 1)}
                  rx={Math.min(4, barW / 2)}
                />
              )}
              {/* Vùng bắt chuột/chạm phủ cả cột để dễ trỏ vào kỳ không có doanh thu */}
              <rect
                className="vrev-chart__hit"
                x={PAD.left + slot * i}
                y={PAD.top}
                width={slot}
                height={innerH}
                tabIndex={0}
                aria-label={`${periodLabel(p.period, groupBy, true)}: ${formatVnd(p.revenue)}, ${p.orders} đơn`}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                onClick={() => setHover(i)}
              />
              {i % labelEvery === 0 && (
                <text className="vrev-chart__axis" x={cx} y={CHART_HEIGHT - 10} textAnchor="middle">
                  {periodLabel(p.period, groupBy)}
                </text>
              )}
            </g>
          );
        })}

        <line
          className="vrev-chart__baseline"
          x1={PAD.left}
          x2={width - PAD.right}
          y1={PAD.top + innerH}
          y2={PAD.top + innerH}
        />
      </svg>

      {active && (
        <div
          className={`vrev-tooltip ${activeX > width * 0.65 ? 'vrev-tooltip--left' : ''}`}
          style={{ left: `${(activeX / width) * 100}%`, top: Math.max(4, y(active.revenue) - 8) }}
          role="status"
        >
          <span className="vrev-tooltip__period">{periodLabel(active.period, groupBy, true)}</span>
          <strong>{formatVnd(active.revenue)}</strong>
          <span>{active.orders} đơn hoàn thành</span>
        </div>
      )}
    </div>
  );
};

// ===== Section =====

interface Range {
  from: string;
  to: string;
}

export const VendorRevenueSection: FC = () => {
  const [preset, setPreset] = useState<Preset>('30');
  const [range, setRange] = useState<Range>(() => presetRange('30'));
  const [customFrom, setCustomFrom] = useState(range.from);
  const [customTo, setCustomTo] = useState(range.to);
  const [customError, setCustomError] = useState<string | null>(null);

  const [summary, setSummary] = useState<RevenueSummary | null>(null);
  const [series, setSeries] = useState<RevenuePoint[]>([]);
  const [top, setTop] = useState<RevenueTopProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const groupBy: RevenueGroupBy = daysBetween(range.from, range.to) <= DAY_GROUPING_MAX_DAYS ? 'DAY' : 'MONTH';

  // Tải lại cả 3 phần khi đổi khoảng thời gian; bỏ kết quả cũ nếu người dùng đã đổi khoảng khác
  useEffect(() => {
    let active = true;
    Promise.all([
      vendorRevenueService.summary(range.from, range.to),
      vendorRevenueService.series(range.from, range.to, groupBy),
      vendorRevenueService.topProducts(range.from, range.to, 5),
    ])
      .then(([s, pts, tp]) => {
        if (!active) return;
        setSummary(s);
        setSeries(pts);
        setTop(tp);
        setError(null);
      })
      .catch((err) => active && setError(err instanceof Error ? err.message : 'Không tải được báo cáo doanh thu'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [range, groupBy, reloadKey]);

  const applyRange = (next: Range) => {
    setLoading(true);
    setRange(next);
    setReloadKey((k) => k + 1);
  };

  const choosePreset = (p: Preset) => {
    setPreset(p);
    setCustomError(null);
    if (p === 'custom') {
      setCustomFrom(range.from);
      setCustomTo(range.to);
      return;
    }
    applyRange(presetRange(p));
  };

  const applyCustom = () => {
    if (!customFrom || !customTo) {
      setCustomError('Vui lòng chọn đủ ngày bắt đầu và ngày kết thúc');
      return;
    }
    if (customFrom > customTo) {
      setCustomError('Ngày bắt đầu phải trước hoặc bằng ngày kết thúc');
      return;
    }
    // Giống backend: to phải trước (from + 5 năm)
    const limit = parseIsoDate(customFrom);
    limit.setFullYear(limit.getFullYear() + 5);
    if (limit <= parseIsoDate(customTo)) {
      setCustomError('Khoảng thời gian tối đa 5 năm');
      return;
    }
    setCustomError(null);
    applyRange({ from: customFrom, to: customTo });
  };

  const cur = summary?.current;
  const change = summary?.change;
  const hasDelivered = (cur?.deliveredOrders ?? 0) > 0;
  const shareBase = cur?.grossSales ?? 0;
  const today = useMemo(() => toIsoDate(new Date()), []);

  return (
    <>
      <header className="vendor-channel__page-head">
        <div>
          <h1 className="vendor-channel__page-title">Doanh thu</h1>
          <p className="vendor-channel__page-desc">
            Theo dõi doanh thu, đơn hoàn thành và sản phẩm bán chạy của gian hàng theo thời gian.
          </p>
        </div>
        <button
          type="button"
          className="vendor-channel__btn vendor-channel__btn--ghost"
          onClick={() => applyRange({ ...range })}
          disabled={loading}
        >
          <RefreshCw size={16} /> Làm mới
        </button>
      </header>

      <section className="vendor-channel__panel vrev-panel">
        <div className="vrev-filter">
          <div className="vprod-tabs vrev-presets" role="tablist" aria-label="Chọn khoảng thời gian">
            {PRESETS.map((p) => (
              <button
                key={p.key}
                type="button"
                role="tab"
                aria-selected={preset === p.key}
                className={`vprod-tab ${preset === p.key ? 'vprod-tab--on' : ''}`}
                onClick={() => choosePreset(p.key)}
              >
                {p.label}
              </button>
            ))}
          </div>

          {preset === 'custom' && (
            <div className="vrev-custom">
              <label className="vrev-custom__field">
                <span>Từ ngày</span>
                <input
                  type="date"
                  className="vprod-input"
                  value={customFrom}
                  max={customTo || today}
                  onChange={(e) => setCustomFrom(e.target.value)}
                />
              </label>
              <label className="vrev-custom__field">
                <span>Đến ngày</span>
                <input
                  type="date"
                  className="vprod-input"
                  value={customTo}
                  min={customFrom || undefined}
                  max={today}
                  onChange={(e) => setCustomTo(e.target.value)}
                />
              </label>
              <button type="button" className="vendor-channel__btn vendor-channel__btn--primary" onClick={applyCustom}>
                Xem
              </button>
              {customError && <span className="vrev-custom__error">{customError}</span>}
            </div>
          )}

          <p className="vrev-range">
            {formatDate(range.from)} – {formatDate(range.to)}
            {summary && (
              <span className="vrev-range__prev">
                {' '}
                · so với {formatDate(summary.previousFrom)} – {formatDate(summary.previousTo)}
              </span>
            )}
          </p>
        </div>

        {loading ? (
          <div className="vprod-state">
            <LoaderCircle size={26} className="vendor-channel__spinner" />
            <span>Đang tải báo cáo doanh thu...</span>
          </div>
        ) : error || !summary || !cur || !change ? (
          <div className="vprod-state vprod-state--error">
            <span>{error ?? 'Không tải được báo cáo doanh thu'}</span>
            <button
              type="button"
              className="vendor-channel__btn vendor-channel__btn--ghost"
              onClick={() => applyRange({ ...range })}
            >
              <RefreshCw size={16} /> Thử lại
            </button>
          </div>
        ) : (
          <>
            <div className="vrev-kpis">
              <Kpi
                label="Doanh thu"
                value={formatVnd(cur.revenue)}
                sub={cur.discount > 0 ? `Tiền hàng ${formatVnd(cur.grossSales)} − voucher ${formatVnd(cur.discount)}` : undefined}
                change={change.revenue}
              />
              <Kpi
                label="Đơn hoàn thành"
                value={cur.deliveredOrders.toLocaleString('vi-VN')}
                sub={`Đã bán ${fmtNumber(cur.itemsSold, 2)} sản phẩm (theo số lượng)`}
                change={change.deliveredOrders}
              />
              <Kpi label="Giá trị TB/đơn" value={formatVnd(cur.averageOrderValue)} change={change.averageOrderValue} />
              <Kpi
                label="Tỉ lệ hủy"
                value={cur.cancellationRate === null ? '—' : `${fmtNumber(cur.cancellationRate)}%`}
                sub={`${cur.cancelledOrders}/${cur.totalOrders} đơn đặt trong kỳ bị hủy`}
                change={change.cancellationRate}
                inverse
                unit=" điểm %"
              />
            </div>

            {!hasDelivered ? (
              <div className="vprod-state vrev-empty">
                <span className="vendor-channel__center-icon">
                  <BarChart3 size={26} />
                </span>
                <strong>Chưa có đơn hoàn thành trong khoảng thời gian này</strong>
                <span>Doanh thu được ghi nhận khi đơn của bạn được giao thành công.</span>
              </div>
            ) : (
              <>
                <div className="vrev-block">
                  <div className="vrev-block__head">
                    <h2 className="vrev-block__title">Doanh thu theo {groupBy === 'DAY' ? 'ngày' : 'tháng'}</h2>
                    <span className="vrev-block__hint">Di chuột hoặc chạm vào cột để xem chi tiết</span>
                  </div>
                  <RevenueChart points={series} groupBy={groupBy} />
                </div>

                <div className="vrev-block">
                  <div className="vrev-block__head">
                    <h2 className="vrev-block__title">Sản phẩm bán chạy</h2>
                    <span className="vrev-block__hint">Xếp theo tiền hàng (trước voucher)</span>
                  </div>
                  {top.length === 0 ? (
                    <p className="vrev-block__hint">Chưa có dữ liệu sản phẩm.</p>
                  ) : (
                    <ol className="vrev-top">
                      <li className="vrev-top__row vrev-top__row--head" aria-hidden="true">
                        <span>#</span>
                        <span>Sản phẩm</span>
                        <span className="vrev-top__num">Đã bán</span>
                        <span className="vrev-top__num">Tiền hàng</span>
                        <span>Tỉ trọng</span>
                      </li>
                      {top.map((p, i) => {
                        const share = shareBase > 0 ? Math.min(100, (p.revenue / shareBase) * 100) : 0;
                        return (
                          <li key={p.productId} className="vrev-top__row">
                            <span className="vrev-top__rank">{i + 1}</span>
                            <span className="vrev-top__product">
                              {p.imageUrl ? (
                                <img className="vprod-thumb" src={p.imageUrl} alt="" loading="lazy" />
                              ) : (
                                <span className="vprod-thumb vprod-thumb--empty" aria-hidden="true">
                                  <ImageOff size={18} />
                                </span>
                              )}
                              <span className="vrev-top__name">{p.productName}</span>
                            </span>
                            <span className="vrev-top__num" data-label="Đã bán">
                              {fmtNumber(p.quantitySold, 2)}
                            </span>
                            <span className="vrev-top__num vrev-top__revenue" data-label="Tiền hàng">
                              {formatVnd(p.revenue)}
                            </span>
                            <span className="vrev-top__share" title={`${fmtNumber(share)}% tổng tiền hàng`}>
                              <span className="vrev-top__bar">
                                <span style={{ width: `${share}%` }} />
                              </span>
                              <span className="vrev-top__pct">{fmtNumber(share)}%</span>
                            </span>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </div>
              </>
            )}

            <p className="vrev-note">
              <Info size={15} />
              <span>
                Doanh thu = tiền hàng của các đơn đã giao thành công trừ phần voucher sàn, không gồm phí vận chuyển, tính
                theo ngày giao hàng. Tỉ lệ hủy tính trên các đơn được đặt trong kỳ. Các khoản hoàn tiền chưa được trừ vì
                hệ thống chưa ghi nhận hoàn tiền riêng cho từng gian hàng.
              </span>
            </p>
          </>
        )}
      </section>
    </>
  );
};
