/*
 * Phiên đăng nhập: `accessToken` và `user` (chứa refreshToken) luôn nằm CÙNG một storage
 * (localStorage nếu "Duy trì đăng nhập", ngược lại sessionStorage). Mọi nơi đọc/ghi `user` đi qua đây
 * để không lấy nhầm `user` cũ còn sót ở storage kia.
 */

export interface SessionUser {
  userId?: number;
  id?: number;
  email?: string;
  fullName?: string;
  name?: string;
  phoneNumber?: string;
  role?: string;
  roles?: string[];
  refreshToken?: string;
}

const SESSION_KEYS = ['accessToken', 'refreshToken', 'user']; // refreshToken: khóa cũ, chỉ còn để dọn
const SESSION_ENDED_EVENT = 'nongsanviet_session_ended';

/** Storage đang giữ phiên (nơi có accessToken); null nếu chưa đăng nhập */
const getSessionStorage = (): Storage | null =>
  localStorage.getItem('accessToken') ? localStorage : sessionStorage.getItem('accessToken') ? sessionStorage : null;

export const getAccessToken = (): string | null => getSessionStorage()?.getItem('accessToken') ?? null;

/** User của phiên hiện tại; null nếu chưa đăng nhập hoặc dữ liệu hỏng */
export function getSessionUser(): SessionUser | null {
  try {
    return JSON.parse(getSessionStorage()?.getItem('user') || 'null') as SessionUser | null;
  } catch {
    return null;
  }
}

/** Xóa phiên khỏi cả hai storage */
export function clearSession(): void {
  for (const storage of [localStorage, sessionStorage]) {
    for (const key of SESSION_KEYS) storage.removeItem(key);
  }
}

/** Lưu phiên mới sau khi đăng nhập (xóa hết phiên cũ trước) */
export function saveSession(user: SessionUser & { accessToken: string }, remember: boolean): void {
  clearSession();
  const storage = remember ? localStorage : sessionStorage;
  storage.setItem('accessToken', user.accessToken);
  storage.setItem('user', JSON.stringify(user));
}

/**
 * Cập nhật phiên hiện tại; trường null/undefined thì giữ giá trị cũ.
 * Bỏ qua nếu đã hết phiên, hoặc `userId` thuộc tài khoản khác (response về trễ sau khi đổi tài khoản).
 */
export function updateSession(patch: SessionUser & { accessToken?: string }): void {
  const storage = getSessionStorage();
  if (!storage) return;
  const user = getSessionUser() ?? {};
  if (patch.userId != null && user.userId != null && patch.userId !== user.userId) return;
  const changes = Object.fromEntries(Object.entries(patch).filter(([, value]) => value != null));
  if (patch.accessToken) storage.setItem('accessToken', patch.accessToken);
  storage.setItem('user', JSON.stringify({ ...user, ...changes }));
}

/** Phiên bị server từ chối (401): xóa phiên và báo cho giao diện */
export function expireSession(): void {
  clearSession();
  window.dispatchEvent(new Event(SESSION_ENDED_EVENT));
}

/** Nhận báo khi phiên hết hạn (không gọi khi người dùng tự đăng xuất) */
export function subscribeSessionEnded(onEnded: () => void): () => void {
  window.addEventListener(SESSION_ENDED_EVENT, onEnded);
  return () => window.removeEventListener(SESSION_ENDED_EVENT, onEnded);
}
