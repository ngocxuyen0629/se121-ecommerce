/**
 * Điều hướng tới một đường dẫn trong SPA mà không cần truyền callback qua nhiều tầng props.
 * App.tsx lắng nghe sự kiện 'popstate' và parse lại route từ window.location.
 */
export const navigateTo = (path: string, state: Record<string, unknown> = {}) => {
  window.history.pushState(state, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

/** Đường dẫn vào Kênh người bán (dành cho tài khoản role VENDOR). */
export const VENDOR_CHANNEL_PATH = '/vendor';

export const navigateToVendorChannel = () =>
  navigateTo(VENDOR_CHANNEL_PATH, { page: 'vendor-channel' });
