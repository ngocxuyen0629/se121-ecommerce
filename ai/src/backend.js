import { config } from './config.js';

export class BackendError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Gọi API backend; token của khách (nếu có) được chuyển tiếp nên AI chỉ thấy đúng dữ liệu khách được phép thấy
export async function backendGet(path, token) {
  const res = await fetch(`${config.backendUrl}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    signal: AbortSignal.timeout(15_000),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new BackendError(res.status, body?.message || `Backend lỗi HTTP ${res.status}`);
  }
  return body?.data;
}
