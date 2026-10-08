const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';

export async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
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
    throw new Error('Không thể kết nối đến máy chủ Backend (Port 8080 chưa khởi động hoặc mất mạng).');
  }

  // Đọc text trước để tránh lỗi "Unexpected end of JSON input" nếu Backend trả về rỗng (VD: 401 Unauthorized, 204 No Content)
  const text = await response.text();
  let resData: any = null;
  if (text) {
    try {
      resData = JSON.parse(text);
    } catch {
      resData = { message: text };
    }
  }

  // Xử lý khi Token hết hạn hoặc không hợp lệ (401)
  if (response.status === 401) {
    localStorage.removeItem('accessToken');
    sessionStorage.removeItem('accessToken');
    throw new Error(resData?.message || 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại!');
  }

  if (!response.ok) {
    throw new Error(resData?.message || `Yêu cầu thất bại với mã lỗi HTTP ${response.status}`);
  }

  return resData;
}
