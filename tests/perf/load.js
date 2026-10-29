// Kiểm thử tải: N người dùng ảo đồng thời duyệt cửa hàng trong D giây, báo cáo độ trễ p50/p95/p99, RPS, tỉ lệ lỗi.
// Mục tiêu Sprint 8: thời gian tải trung bình < 3s cho trang danh mục/sản phẩm, chịu 50–100 người dùng đồng thời.
//
//   node perf/load.js                 # chạy 50 rồi 100 người dùng, mỗi mức 20 giây
//   USERS=100 DURATION=30 node perf/load.js
import { API } from '../lib/api.js';

const LEVELS = process.env.USERS ? [Number(process.env.USERS)] : [50, 100];
const DURATION_S = Number(process.env.DURATION || 20);
const THINK_MS = Number(process.env.THINK_MS || 200); // thời gian "suy nghĩ" giữa hai thao tác của một người dùng
const TARGET_AVG_MS = 3000;
const TARGET_P95_MS = 3000;
const MAX_ERROR_RATE = 0.01;

async function timed(url) {
  const t0 = performance.now();
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    await res.arrayBuffer();
    return { ms: performance.now() - t0, ok: res.ok };
  } catch {
    return { ms: performance.now() - t0, ok: false };
  }
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const KEYWORDS = ['cà chua', 'rau', 'xoài', 'gạo', 'mật ong', 'cam', 'sầu riêng', 'nấm'];

async function discover() {
  const list = await (await fetch(`${API}/products?size=100`)).json();
  const ids = list.data.content.map((p) => p.id);
  const cats = (await (await fetch(`${API}/categories`)).json()).data.map((c) => c.id);
  const batches = [];
  for (const id of ids.slice(0, 15)) {
    const b = await (await fetch(`${API}/traceability/products/${id}`)).json();
    if (b.data?.length) batches.push(b.data[0].qrCode);
  }
  return { ids, cats, batches };
}

// Các thao tác của một lượt duyệt web điển hình (có trọng số)
function scenarios({ ids, cats, batches }) {
  return [
    ['Trang chủ: danh mục', 2, () => `${API}/categories`],
    ['Danh sách sản phẩm', 5, () => `${API}/products?size=12&page=${Math.floor(Math.random() * 3)}`],
    ['Lọc theo danh mục', 3, () => `${API}/products?categoryId=${pick(cats)}&size=12`],
    ['Tìm kiếm + sắp xếp', 3, () => `${API}/products?keyword=${encodeURIComponent(pick(KEYWORDS))}&sort=price_asc`],
    ['Chi tiết sản phẩm', 6, () => `${API}/products/${pick(ids)}`],
    ['Đánh giá sản phẩm', 2, () => `${API}/products/${pick(ids)}/reviews?size=5`],
    ['Truy xuất nguồn gốc', 2, () => `${API}/traceability/${encodeURIComponent(pick(batches.length ? batches : ['x']))}`],
  ];
}

const percentile = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] ?? 0;
const fmt = (n) => `${Math.round(n)}ms`.padStart(8);

async function runLevel(users, ctx) {
  const defs = scenarios(ctx);
  const weighted = defs.flatMap((d) => Array(d[1]).fill(d));
  const stats = new Map(defs.map((d) => [d[0], []]));
  const errors = new Map(defs.map((d) => [d[0], 0]));
  const endAt = Date.now() + DURATION_S * 1000;

  const t0 = performance.now();
  await Promise.all(
    Array.from({ length: users }, async () => {
      while (Date.now() < endAt) {
        const [name, , url] = pick(weighted);
        const r = await timed(url());
        stats.get(name).push(r.ms);
        if (!r.ok) errors.set(name, errors.get(name) + 1);
        await new Promise((res) => setTimeout(res, THINK_MS * (0.5 + Math.random())));
      }
    }),
  );
  const elapsed = (performance.now() - t0) / 1000;

  const all = [...stats.values()].flat().sort((a, b) => a - b);
  const total = all.length;
  const failed = [...errors.values()].reduce((a, b) => a + b, 0);
  const avg = all.reduce((a, b) => a + b, 0) / total;

  console.log(`\n=== ${users} người dùng đồng thời, ${DURATION_S}s ===`);
  console.log('Thao tác'.padEnd(24), 'số lượt'.padStart(8), 'trung bình'.padStart(10), 'p95'.padStart(8), 'p99'.padStart(8), 'lỗi'.padStart(5));
  for (const [name, arr] of stats) {
    const s = [...arr].sort((a, b) => a - b);
    if (!s.length) continue;
    console.log(name.padEnd(24), String(s.length).padStart(8), fmt(s.reduce((a, b) => a + b, 0) / s.length).padStart(10), fmt(percentile(s, 95)), fmt(percentile(s, 99)), String(errors.get(name)).padStart(5));
  }
  const result = { users, total, rps: total / elapsed, avg, p50: percentile(all, 50), p95: percentile(all, 95), p99: percentile(all, 99), max: all.at(-1), errorRate: failed / total };
  console.log(`Tổng: ${total} request, ${result.rps.toFixed(1)} req/s | trung bình ${fmt(avg).trim()} | p50 ${fmt(result.p50).trim()} | p95 ${fmt(result.p95).trim()} | p99 ${fmt(result.p99).trim()} | max ${fmt(result.max).trim()} | lỗi ${(result.errorRate * 100).toFixed(2)}%`);
  return result;
}

const ctx = await discover();
console.log(`Backend: ${API} | sản phẩm: ${ctx.ids.length}, danh mục: ${ctx.cats.length}`);
// khởi động nóng JIT/connection pool để số liệu không bị lệch bởi lần gọi đầu tiên
for (const [, , url] of scenarios(ctx)) await timed(url());

const results = [];
for (const users of LEVELS) results.push(await runLevel(users, ctx));

console.log('\n=== Đánh giá mục tiêu ===');
let pass = true;
for (const r of results) {
  const ok = r.avg < TARGET_AVG_MS && r.p95 < TARGET_P95_MS && r.errorRate <= MAX_ERROR_RATE;
  pass &&= ok;
  console.log(`${ok ? 'ĐẠT ' : 'KHÔNG ĐẠT'} ${String(r.users).padStart(3)} người dùng: trung bình ${Math.round(r.avg)}ms (<${TARGET_AVG_MS}), p95 ${Math.round(r.p95)}ms (<${TARGET_P95_MS}), lỗi ${(r.errorRate * 100).toFixed(2)}% (≤${MAX_ERROR_RATE * 100}%)`);
}
process.exit(pass ? 0 : 1);
