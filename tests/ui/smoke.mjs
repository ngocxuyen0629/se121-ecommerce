// UI smoke + hiệu năng tải trang bằng trình duyệt thật (Edge/Chrome headless qua DevTools Protocol, không cần cài thêm gói).
// Kiểm tra: trang hiển thị được dữ liệu thật, không có lỗi console/ngoại lệ JS/request API lỗi, và thời gian hiển thị < 3s.
//
//   (frontend đã build với VITE_API_BASE_URL trỏ vào backend test và đang phục vụ ở WEB_URL)
//   WEB_URL=http://localhost:5173 API_URL=http://localhost:8082/api/v1 node ui/smoke.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { API, api, login, SEED } from '../lib/api.js';

const WEB = (process.env.WEB_URL || 'http://localhost:5173').replace(/\/+$/, '');
const BROWSER =
  process.env.BROWSER_PATH ||
  ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((p) => fs.existsSync(p));
const PORT = 9333;
const TARGET_MS = 3000;
const SHOTS = process.env.SHOT_DIR;
if (!BROWSER) throw new Error('Không tìm thấy Edge/Chrome. Đặt BROWSER_PATH.');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- DevTools Protocol tối giản ----------
class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.handlers = [];
    ws.addEventListener('message', (e) => {
      const m = JSON.parse(e.data);
      if (m.id) {
        const p = this.pending.get(m.id);
        this.pending.delete(m.id);
        m.error ? p?.reject(new Error(m.error.message)) : p?.resolve(m.result);
      } else this.handlers.forEach((h) => h(m));
    });
  }
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((res, rej) => {
      ws.addEventListener('open', res);
      ws.addEventListener('error', rej);
    });
    return new Cdp(ws);
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  on(cb) {
    this.handlers.push(cb);
  }
  close() {
    this.ws.close();
  }
}

async function launch() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-smoke-'));
  const proc = spawn(BROWSER, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--window-size=1366,900', 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok) return { proc, dir };
    } catch {
      // chưa sẵn sàng
    }
    await sleep(250);
  }
  throw new Error('Trình duyệt không khởi động được');
}

async function visit(s) {
  const tab = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
  const cdp = await Cdp.connect(tab.webSocketDebuggerUrl);
  const problems = [];
  const apiCalls = [];
  const reqUrls = new Map();
  cdp.on((m) => {
    const { method, params } = m;
    if (method === 'Runtime.exceptionThrown') problems.push(`Ngoại lệ JS: ${params.exceptionDetails.exception?.description?.split('\n')[0] ?? params.exceptionDetails.text}`);
    if (method === 'Runtime.consoleAPICalled' && params.type === 'error') problems.push(`console.error: ${params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200)}`);
    if (method === 'Network.requestWillBeSent') reqUrls.set(params.requestId, params.request.url);
    if (method === 'Network.responseReceived' && /\/api\/v1\/|:8090\//.test(params.response.url)) {
      apiCalls.push(params.response.url);
      if (params.response.status >= 400 && !(s.allowStatus ?? []).includes(params.response.status)) problems.push(`API ${params.response.status}: ${params.response.url.replace(/^https?:\/\/[^/]+/, '')}`);
    }
    if (method === 'Network.loadingFailed' && !params.canceled) problems.push(`Request lỗi: ${reqUrls.get(params.requestId) ?? ''} (${params.errorText})`);
  });
  await Promise.all(['Page', 'Runtime', 'Network'].map((d) => cdp.send(`${d}.enable`)));
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true }); // đo lần tải đầu tiên (không có cache trình duyệt)
  if (s.storage) {
    const entries = Object.entries(s.storage);
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: entries.map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join('') });
  }
  const t0 = Date.now();
  await cdp.send('Page.navigate', { url: WEB + s.path });
  let ready = false;
  while (Date.now() - t0 < 20_000) {
    const r = await cdp.send('Runtime.evaluate', { expression: s.waitJs, returnByValue: true }).catch(() => null);
    if (r?.result?.value === true) {
      ready = true;
      break;
    }
    await sleep(50);
  }
  const ms = Date.now() - t0;
  await sleep(s.settleMs ?? 600); // chờ các request phụ (đánh giá, gợi ý...) hoàn tất để bắt lỗi muộn
  const text = (await cdp.send('Runtime.evaluate', { expression: 'document.body.innerText', returnByValue: true })).result.value ?? '';
  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true });
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SHOTS, `${s.name.replace(/[^\w]+/g, '_')}.png`), Buffer.from(shot.data, 'base64'));
  }
  cdp.close();
  await fetch(`http://127.0.0.1:${PORT}/json/close/${tab.id}`).catch(() => {});
  return { ...s, ready, ms, problems: [...new Set(problems)], apiCalls: apiCalls.length, hasText: (s.mustContain ?? []).every((t) => text.includes(t)) };
}

// ---------- Dữ liệu thật để dựng kịch bản ----------
const products = (await api('GET', '/products?size=100')).data.content;
const sample = products.find((p) => p.status === 'AVAILABLE');
let batch;
for (const p of products) {
  const b = (await api('GET', `/traceability/products/${p.id}`)).data;
  if (b?.length) {
    batch = { ...b[0], product: p };
    break;
  }
}
const customer = await login(SEED.customer);
const admin = await login(SEED.admin);
const storageFor = (a) => ({ accessToken: a.token, refreshToken: a.refreshToken, user: JSON.stringify(a.user) });
// đảm bảo giỏ hàng của khách demo có 1 sản phẩm để kiểm tra trang giỏ hàng/thanh toán
await api('DELETE', '/cart', { token: customer.token });
await api('POST', '/cart/items', { token: customer.token, body: { productId: sample.id, quantity: 2 } });

const exists = (sel) => `document.querySelectorAll(${JSON.stringify(sel)}).length > 0`;
const hasText = (t) => `document.body.innerText.includes(${JSON.stringify(t)})`;

const scenarios = [
  { name: 'Trang chủ', path: '/home', waitJs: exists('.plist-card'), mustContain: ['Nông sản'] },
  { name: 'Danh sách sản phẩm', path: '/products', waitJs: exists('.plist-card') },
  { name: 'Tìm kiếm "cà chua"', path: `/products?keyword=${encodeURIComponent('cà chua')}`, waitJs: exists('.plist-card') },
  { name: 'Chi tiết sản phẩm', path: `/product?id=${sample.id}`, waitJs: hasText(sample.name), mustContain: [sample.name] },
  { name: 'Truy xuất nguồn gốc (QR)', path: `/trace/${encodeURIComponent(batch.qrCode)}`, waitJs: hasText(batch.product.name), mustContain: [batch.product.name] },
  { name: 'Đăng nhập', path: '/login', waitJs: exists('input') },
  { name: 'Giỏ hàng (khách)', path: '/cart', storage: storageFor(customer), waitJs: hasText(sample.name), mustContain: [sample.name] },
  { name: 'Thanh toán (khách)', path: '/checkout', storage: storageFor(customer), waitJs: hasText(sample.name), mustContain: [sample.name] },
  { name: 'Hồ sơ (khách)', path: '/profile', storage: storageFor(customer), waitJs: hasText('customer@agrimarket.vn') + ' || ' + hasText('Khách'), settleMs: 1200 },
  { name: 'Trang quản trị (admin)', path: '/admin', storage: storageFor(admin), waitJs: hasText('Bảng Điều Hành'), settleMs: 1500 },
  { name: 'Sản phẩm không tồn tại', path: '/product?id=99999999', waitJs: 'true', allowStatus: [404], settleMs: 1500 },
];

console.log(`Web: ${WEB} | API: ${API} | Trình duyệt: ${path.basename(BROWSER)}`);
const { proc, dir } = await launch();
const results = [];
try {
  // Mỗi trang đo RUNS lượt (mặc định 3) và lấy trung vị để bớt nhiễu do máy bận
  const RUNS = Number(process.env.RUNS || 3);
  const byName = new Map();
  for (let i = 0; i < RUNS; i++) {
    for (const s of scenarios) {
      const r = await visit(s);
      byName.set(s.name, [...(byName.get(s.name) ?? []), r]);
    }
  }
  for (const runs of byName.values()) {
    const sorted = [...runs].sort((a, b) => a.ms - b.ms);
    const median = sorted[Math.floor(sorted.length / 2)];
    results.push({ ...median, runsMs: runs.map((r) => r.ms), ready: runs.every((r) => r.ready), hasText: runs.every((r) => r.hasText), problems: [...new Set(runs.flatMap((r) => r.problems))] });
  }
} finally {
  proc.kill();
  await sleep(1500);
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
  } catch {
    // Windows có thể còn giữ khóa thư mục hồ sơ tạm của trình duyệt; không ảnh hưởng kết quả
  }
}

console.log('\nTrang'.padEnd(30), 'hiển thị dữ liệu'.padEnd(17), 'trung vị'.padStart(9), 'các lượt (ms)'.padEnd(22), 'API'.padStart(4), '  lỗi');
let failed = 0;
for (const r of results) {
  const slow = r.ms > TARGET_MS;
  const bad = !r.ready || !r.hasText || slow || r.problems.length > 0;
  if (bad) failed++;
  console.log(`${bad ? '✖' : '✔'} ${r.name}`.padEnd(30), String(r.ready && r.hasText ? 'có' : 'KHÔNG').padEnd(17), `${r.ms}ms`.padStart(9), `(${r.runsMs.join('/')})`.padEnd(22), String(r.apiCalls).padStart(4), r.problems.length ? `  ${r.problems.length} lỗi` : '');
  for (const p of r.problems) console.log(`     - ${p}`);
  if (slow) console.log(`     - chậm hơn mục tiêu ${TARGET_MS}ms`);
}
const avg = results.reduce((a, r) => a + r.ms, 0) / results.length;
console.log(`\nThời gian hiển thị trung bình (trung vị mỗi trang): ${Math.round(avg)}ms (mục tiêu < ${TARGET_MS}ms) | ${results.length - failed}/${results.length} trang đạt`);
process.exit(failed ? 1 : 0);
