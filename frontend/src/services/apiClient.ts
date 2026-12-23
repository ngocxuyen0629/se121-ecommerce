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

const findStorage = (): Storage | null =>
  localStorage.getItem('accessToken') ? localStorage : sessionStorage.getItem('accessToken') ? sessionStorage : null;

let refreshing: Promise<boolean> | null = null;

// Access token chỉ sống 15 phút: dùng refresh token (lưu trong object 'user') để lấy token mới
async function refreshAccessToken(): Promise<boolean> {
  const storage = findStorage();
  if (!storage) return false;
  try {
    const user = JSON.parse(storage.getItem('user') || '{}');
    if (!user.refreshToken) return false;
    const res = await fetch(`${BASE_URL}/auth/refresh-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: user.refreshToken }),
    });
    if (!res.ok) return false;
    const data = (await res.json()).data;
    storage.setItem('accessToken', data.accessToken);
    storage.setItem('user', JSON.stringify({ ...user, ...data }));
    return true;
  } catch {
    return false;
  }
}

export async function request<T>(endpoint: string, options: RequestInit = {}, retried = false): Promise<T> {
  const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');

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

  // Token hết hạn: thử làm mới một lần rồi gọi lại (bỏ qua các endpoint /auth)
  if (response.status === 401 && token && !retried && !endpoint.startsWith('/auth/')) {
    refreshing = refreshing ?? refreshAccessToken().finally(() => { refreshing = null; });
    if (await refreshing) return request<T>(endpoint, options, true);
  }

  // Xử lý khi Token hết hạn hoặc không hợp lệ (401)
  if (response.status === 401) {
    localStorage.removeItem('accessToken');
    sessionStorage.removeItem('accessToken');
    // Phiên đã chết thật (refresh cũng thất bại): bỏ luôn 'user' kèm refresh token để không bị đọc nhầm ở lần đăng nhập sau
    if (token && !endpoint.startsWith('/auth/')) {
      for (const storage of [localStorage, sessionStorage]) {
        storage.removeItem('user');
        storage.removeItem('refreshToken');
      }
    }
    throw fail('Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại!');
  }

  if (!response.ok) {
    throw fail(`Yêu cầu thất bại với mã lỗi HTTP ${response.status}`);
  }

  return resData as T;
}
