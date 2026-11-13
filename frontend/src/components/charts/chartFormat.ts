import type { RevenueGroupBy } from '../../types/vendorRevenue';

/** Số theo kiểu Việt Nam, tối đa `digits` chữ số thập phân */
export const fmtNumber = (n: number, digits = 1) => n.toLocaleString('vi-VN', { maximumFractionDigits: digits });

/** VND rút gọn cho trục biểu đồ: 1,2 tỷ / 1,2tr / 120k */
export const formatVndCompact = (n: number) => {
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${fmtNumber(n / 1e9)} tỷ`;
  if (abs >= 1e6) return `${fmtNumber(n / 1e6)}tr`;
  if (abs >= 1e3) return `${fmtNumber(n / 1e3, 0)}k`;
  return fmtNumber(n, 0);
};

/** Bước chia trục tròn (1, 2, 2.5, 5 × 10^k) sao cho ~4 vạch phủ hết giá trị lớn nhất */
export const niceStep = (max: number, ticks = 4) => {
  if (max <= 0) return 1;
  const raw = max / ticks;
  const mag = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => s >= raw) ?? 10 * mag;
};

/** Nhãn kỳ trên trục / tooltip; period dạng yyyy-MM-dd (DAY) hoặc yyyy-MM (MONTH) */
export const periodLabel = (period: string, groupBy: RevenueGroupBy, long = false) => {
  const [y, m, d] = period.split('-');
  if (groupBy === 'MONTH') return long ? `Tháng ${Number(m)}/${y}` : `${m}/${y.slice(2)}`;
  return long ? `${d}/${m}/${y}` : `${d}/${m}`;
};
