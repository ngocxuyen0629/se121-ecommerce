/** Kiểm tra sơ bộ định dạng email (backend vẫn kiểm tra lại) */
export const isValidEmail = (email: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
