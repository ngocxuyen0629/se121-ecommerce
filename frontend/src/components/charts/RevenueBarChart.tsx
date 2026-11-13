import { useEffect, useRef, useState, type FC } from 'react';
import { formatVnd } from '../../services/shoppingService';
import type { RevenueGroupBy } from '../../types/vendorRevenue';
import { formatVndCompact, niceStep, periodLabel } from './chartFormat';
import './RevenueBarChart.css';

export interface RevenueBarPoint {
  /** yyyy-MM-dd (DAY) hoặc yyyy-MM (MONTH) */
  period: string;
  revenue: number;
  /** Số đơn của kỳ, chỉ hiện trong tooltip (không vẽ trục thứ hai) */
  orders: number;
}

interface RevenueBarChartProps {
  points: RevenueBarPoint[];
  groupBy: RevenueGroupBy;
  /** Chữ sau số đơn trong tooltip */
  ordersLabel?: string;
}

const CHART_HEIGHT = 240;
const PAD = { top: 16, right: 12, bottom: 30, left: 52 };

/** Biểu đồ cột doanh thu (SVG thuần, một chuỗi số liệu), có tooltip khi trỏ / chạm / focus bàn phím */
export const RevenueBarChart: FC<RevenueBarChartProps> = ({ points, groupBy, ordersLabel = 'đơn hoàn thành' }) => {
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
                aria-label={`${periodLabel(p.period, groupBy, true)}: ${formatVnd(p.revenue)}, ${p.orders} ${ordersLabel}`}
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
          <span>
            {active.orders} {ordersLabel}
          </span>
        </div>
      )}
    </div>
  );
};
