import { expireSession, getAccessToken, getSessionUser, updateSession } from '../utils/session';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';

/** Lỗi gọi API: giữ nguyên message như trước, thêm mã HTTP (0 = lỗi mạng), errorCode và data của backend */
export class ApiError extends Error {
  readonly status: number;
  readonly errorCode: string | null;
  readonly data: unknown;

  constructor(message: string, status: number, errorCode: string | null = null, data: unknown = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errorCode = errorCode;
    this.data = data;
  }
}

let refreshing: Promise<boolean> | null = null;

const REFRESH_RETRY_MESSAGE = 'Chưa thể gia hạn phiên đăng nhập do máy chủ đang bận hoặc mất mạng. Vui lòng thử lại sau!';

// Access token chỉ sống 15 phút: dùng refresh token (lưu trong object 'user') để lấy token mới.
// Trả về false khi server từ chối refresh token (hết phiên thật); lỗi mạng/5xx/429 thì ném ApiError và giữ phiên.
async function refreshAccessToken(): Promise<boolean> {
  const refreshToken = getSessionUser()?.refreshToken;
  if (!refreshToken) return false;

  let status: number;
  let data: { accessToken?: string } | null = null;
  try {
    const res = await fetch(`${BASE_URL}/auth/refresh-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    status = res.status;
    if (res.ok) data = (await res.json()).data;
  } catch {
    status = 0;
  }

  // Trong lúc chờ, phiên đã đổi (đăng xuất, đăng nhập lại, đổi mật khẩu ở tab khác): không dùng kết quả này
  const current = getSessionUser()?.refreshToken;
  if (current !== refreshToken) return current ? refreshAccessToken() : false;

  if (data?.accessToken) {
    updateSession(data);
    return true;
  }
  if (status >= 400 && status < 500 && status !== 429) return false;
  throw new ApiError(REFRESH_RETRY_MESSAGE, status >= 400 ? status : 0);
}

export async function request<T>(endpoint: string, options: RequestInit = {}, retried = false): Promise<T> {
  const token = getAccessToken();
  const userId = getSessionUser()?.userId;

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError('Không thể kết nối đến máy chủ Backend (Port 8080 chưa khởi động hoặc mất mạng).', 0);
  }

  // Đọc text trước để tránh lỗi "Unexpected end of JSON input" nếu Backend trả về rỗng (VD: 401 Unauthorized, 204 No Content)
  const text = await response.text();
  let resData: unknown = null;
  if (text) {
    try {
      resData = JSON.parse(text);
    } catch {
      resData = { message: text };
    }
  }

  const envelope = resData as { message?: string; errorCode?: string | null; data?: unknown } | null;
  const errorMessage = envelope?.message;
  const fail = (fallback: string) =>
    new ApiError(errorMessage || fallback, response.status, envelope?.errorCode ?? null, envelope?.data ?? null);

  // Token hết hạn hoặc không hợp lệ (bỏ qua các endpoint /auth: 401 ở đó là sai mật khẩu, không phải hết phiên)
  if (response.status === 401 && token && !endpoint.startsWith('/auth/')) {
    let refreshed = false;
    // Thử làm mới một lần; token đã được request khác thay trong lúc chờ thì khỏi làm mới
    if (!retried && getAccessToken() === token) {
      refreshing = refreshing ?? refreshAccessToken().finally(() => { refreshing = null; });
      refreshed = await refreshing;
    }
    const current = getAccessToken();
    // Chỉ gọi lại khi vẫn là tài khoản đã gửi request này
    if (current && (refreshed || current !== token) && getSessionUser()?.userId === userId) {
      return request<T>(endpoint, options, retried || refreshed);
    }
    if (current === token) expireSession();
  }

  if (response.status === 401) {
    throw fail('Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại!');
  }

  if (!response.ok) {
    throw fail(`Yêu cầu thất bại với mã lỗi HTTP ${response.status}`);
  }

  return resData as T;
}
