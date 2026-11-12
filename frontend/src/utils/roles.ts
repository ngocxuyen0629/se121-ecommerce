export type Role = 'ADMIN' | 'VENDOR' | 'CUSTOMER';

type WithRoles = { role?: string; roles?: string[] } | null | undefined;

/**
 * Một tài khoản có thể có nhiều role (vd: vừa CUSTOMER vừa VENDOR).
 * Ưu tiên `roles`; dữ liệu cũ trong storage chỉ có `role` thì fallback về nó.
 */
export const hasRole = (user: WithRoles, role: Role): boolean => {
  if (!user) return false;
  if (Array.isArray(user.roles)) return user.roles.includes(role);
  return user.role === role;
};

/** Đọc user đã lưu (localStorage/sessionStorage 'user'). */
export const getStoredUser = (): WithRoles => {
  try {
    const raw = localStorage.getItem('user') || sessionStorage.getItem('user');
    return raw ? (JSON.parse(raw) as WithRoles) : null;
  } catch {
    return null;
  }
};
