// Client HTTP dùng chung cho E2E / security / perf.
// Mặc định trỏ vào backend test cục bộ (cổng 8081, DB riêng trong docker-compose.test.yml).
export const API = (process.env.API_URL || 'http://localhost:8081/api/v1').replace(/\/+$/, '');
export const AI = (process.env.AI_URL || 'http://localhost:8091').replace(/\/+$/, '');

// Chốt chặn: test tạo user/đơn hàng/xóa dữ liệu nên tuyệt đối không chạy nhầm vào backend dùng chung
const host = new URL(API).hostname;
if (!['localhost', '127.0.0.1', '::1'].includes(host) && process.env.ALLOW_REMOTE !== '1') {
  throw new Error(`Từ chối chạy test trên ${host}: chỉ chạy với backend cục bộ (hoặc đặt ALLOW_REMOTE=1 nếu thật sự muốn).`);
}

export const SEED = {
  admin: { email: 'admin@agrimarket.vn', password: 'Admin@123' },
  customer: { email: 'customer@agrimarket.vn', password: 'Customer@123' },
};

export async function call(method, url, { token, body, headers = {}, raw = false } = {}) {
  const res = await fetch(url, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  if (raw) return { status: res.status, headers: res.headers, buffer: Buffer.from(await res.arrayBuffer()) };
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // không phải JSON
  }
  return { status: res.status, headers: res.headers, text, json, data: json?.data };
}

export const api = (method, path, opts) => call(method, API + path, opts);

export async function login({ email, password }) {
  const r = await api('POST', '/auth/login', { body: { email, password } });
  if (r.status !== 200) throw new Error(`Đăng nhập ${email} thất bại: ${r.status} ${r.text}`);
  return { token: r.data.accessToken, refreshToken: r.data.refreshToken, user: r.data };
}

let counter = 0;
export const uniqueEmail = (prefix = 'e2e') => `${prefix}.${Date.now()}.${process.pid}.${counter++}@test.local`;

export async function registerCustomer(prefix = 'e2e', extra = {}) {
  const email = uniqueEmail(prefix);
  const password = 'Test@12345';
  const r = await api('POST', '/auth/register', { body: { email, password, fullName: `Khách ${prefix}`, phoneNumber: '0912345678', ...extra } });
  if (r.status !== 201) throw new Error(`Đăng ký thất bại: ${r.status} ${r.text}`);
  return { email, password, token: r.data.accessToken, refreshToken: r.data.refreshToken, user: r.data };
}

export async function createAddress(token, overrides = {}) {
  const r = await api('POST', '/addresses', {
    token,
    body: { receiverName: 'Người Nhận', receiverPhone: '0987654321', detailAddress: '1 Lê Lợi, Q1, TP.HCM', isDefault: true, ...overrides },
  });
  if (r.status !== 200 && r.status !== 201) throw new Error(`Tạo địa chỉ thất bại: ${r.status} ${r.text}`);
  return r.data;
}

// Tìm sản phẩm đang bán, giá trong khoảng [min, max] (dùng để dựng giỏ hàng có tổng tiền mong muốn)
export async function findProduct({ minPrice = 0, maxPrice = 1e9, skip = 0 } = {}) {
  const r = await api('GET', `/products?size=100&minPrice=${minPrice}&maxPrice=${maxPrice}`);
  const list = (r.data?.content ?? []).filter((p) => p.status === 'AVAILABLE' || p.status === 'SEASONAL');
  if (list.length <= skip) throw new Error('Không có sản phẩm phù hợp trong dữ liệu seed');
  return list[skip];
}

export const authHeader = (token) => ({ Authorization: `Bearer ${token}` });
