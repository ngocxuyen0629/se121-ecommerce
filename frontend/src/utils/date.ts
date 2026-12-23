/** Hôm nay theo giờ máy (yyyy-mm-dd); toISOString() là giờ UTC nên trước 7h sáng sẽ ra ngày hôm qua */
export const today = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
