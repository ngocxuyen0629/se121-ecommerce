/** Nhãn hiển thị cho loại hình kinh doanh của nhà vườn (enum BusinessType backend) */
export const getBusinessTypeLabel = (type: string) => {
  switch (type) {
    case 'INDIVIDUAL':
      return 'Hộ Nông Dân Cá Thể';
    case 'COOPERATIVE':
      return 'Hợp Tác Xã (HTX)';
    case 'ENTERPRISE':
      return 'Doanh Nghiệp / Trang Trại';
    default:
      return type;
  }
};
