import type { ReactNode } from 'react';
import { BadgeCheck, BarChart3, ClipboardList, LayoutDashboard, Package, QrCode, Settings } from 'lucide-react';

export type VendorSectionKey =
  | 'overview'
  | 'products'
  | 'certifications'
  | 'orders'
  | 'traceability'
  | 'revenue'
  | 'settings';

export interface VendorSection {
  key: VendorSectionKey;
  label: string;
  icon: ReactNode;
  /** Mô tả ngắn hiển thị ở trang Tổng quan / trang chờ */
  desc: string;
  /** Chức năng chưa làm xong: hiện badge "Sắp ra mắt" */
  comingSoon?: boolean;
}

export const VENDOR_SECTIONS: VendorSection[] = [
  {
    key: 'overview',
    label: 'Tổng quan',
    icon: <LayoutDashboard size={18} />,
    desc: 'Tình hình gian hàng và các việc cần làm.',
  },
  {
    key: 'products',
    label: 'Sản phẩm',
    icon: <Package size={18} />,
    desc: 'Đăng bán nông sản, cập nhật giá, trạng thái và gắn chứng nhận chất lượng.',
  },
  {
    key: 'certifications',
    label: 'Chứng nhận',
    icon: <BadgeCheck size={18} />,
    desc: 'Nộp giấy chứng nhận VietGAP, GlobalGAP, OCOP, hữu cơ để quản trị viên xét duyệt.',
  },
  {
    key: 'orders',
    label: 'Đơn hàng',
    icon: <ClipboardList size={18} />,
    desc: 'Theo dõi, xác nhận và cập nhật trạng thái giao hàng cho khách.',
    comingSoon: true,
  },
  {
    key: 'traceability',
    label: 'Truy xuất / mã QR',
    icon: <QrCode size={18} />,
    desc: 'Ghi nhật ký canh tác theo lô và tạo mã QR truy xuất cho từng sản phẩm.',
    comingSoon: true,
  },
  {
    key: 'revenue',
    label: 'Doanh thu',
    icon: <BarChart3 size={18} />,
    desc: 'Báo cáo doanh thu, sản phẩm bán chạy và hiệu quả gian hàng theo thời gian.',
    comingSoon: true,
  },
  {
    key: 'settings',
    label: 'Cài đặt',
    icon: <Settings size={18} />,
    desc: 'Thông tin liên hệ, vận chuyển và tài khoản nhận thanh toán.',
    comingSoon: true,
  },
];

export const isVendorSectionKey = (value: string | undefined): value is VendorSectionKey =>
  VENDOR_SECTIONS.some((s) => s.key === value);
