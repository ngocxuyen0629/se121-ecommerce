const PENDING_KEY = 'nsv_scroll_to';

// Cuộn mượt tới section có id, trừ chiều cao header cố định
export function scrollToSection(id: string): boolean {
  const el = document.getElementById(id);
  if (!el) return false;
  const headerOffset = (document.querySelector('.home-header') as HTMLElement | null)?.offsetHeight ?? 0;
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - headerOffset, behavior: 'smooth' });
  return true;
}

// Dùng khi bấm tab ở trang khác: ghi nhớ section cần tới rồi điều hướng về trang chủ
export function setPendingSection(id: string) {
  try {
    sessionStorage.setItem(PENDING_KEY, id);
  } catch {
    /* ignore */
  }
}

// Trang chủ gọi khi mount: cuộn tới section đã ghi nhớ (nếu có). Thử lại vài lần vì
// các section tải dữ liệu bất đồng bộ nên chiều cao trang còn thay đổi. Khóa chỉ bị xóa sau
// lần thử cuối để effect chạy hai lần (React StrictMode) không làm mất yêu cầu cuộn.
export function consumePendingSection(): (() => void) | undefined {
  let id: string | null = null;
  try {
    id = sessionStorage.getItem(PENDING_KEY);
  } catch {
    /* ignore */
  }
  if (!id) return undefined;
  const target = id;
  const delays = [80, 500, 1200];
  const timers = delays.map((ms, i) =>
    window.setTimeout(() => {
      scrollToSection(target);
      if (i === delays.length - 1) {
        try {
          sessionStorage.removeItem(PENDING_KEY);
        } catch {
          /* ignore */
        }
      }
    }, ms),
  );
  return () => timers.forEach((t) => window.clearTimeout(t));
}
