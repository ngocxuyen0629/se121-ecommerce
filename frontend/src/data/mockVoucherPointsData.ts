import type { FarmGiftItem, VoucherItem, GreenMissionItem } from '../types/profile';

export interface VipCardData {
  tierTitle: string;
  tierBadge: string;
  cardCode: string;
  issueDate: string;
  points: number;
  equivalentVND: number;
  nextTier: string;
  nextTierPoints: number;
  pointsMissing: number;
  perkHighlight: string;
  perks: {
    id: string;
    icon: 'percent' | 'truck' | 'gift' | 'tag';
    title: string;
    subtext: string;
  }[];
}

export const mockVipCardData: VipCardData = {
  tierTitle: 'HẠNG SEN VÀNG',
  tierBadge: 'HỘI VIÊN THÂN THIẾT BẬC 3',
  cardCode: 'NSV - GOLD - 89210',
  issueDate: '12/03/2024',
  points: 1250,
  equivalentVND: 125000,
  nextTier: 'Sen Ngọc (Bậc cao cấp nhất)',
  nextTierPoints: 1500,
  pointsMissing: 250,
  perkHighlight: '*Bậc Sen Ngọc sẽ nhận: Freeship chuỗi lạnh trọn đời cho mọi đơn rau củ quả & Quà nông vụ cực xịn từ vườn đối tác.',
  perks: [
    {
      id: 'perk-1',
      icon: 'percent',
      title: 'Tích 1% đơn hàng',
      subtext: 'Nhân đôi vào cuối tuần',
    },
    {
      id: 'perk-2',
      icon: 'truck',
      title: '- 50% Ship xe lạnh',
      subtext: 'Nội thành 2 Giờ',
    },
    {
      id: 'perk-3',
      icon: 'gift',
      title: 'Quà sinh nhật OCOP',
      subtext: 'Trái cây sấy tuyển chọn',
    },
    {
      id: 'perk-4',
      icon: 'tag',
      title: 'Ưu tiên flashsale',
      subtext: 'Nông sản chuỗi lạnh sớm',
    },
  ],
};

export const mockFarmGifts: FarmGiftItem[] = [
  {
    id: 'gift-1',
    name: 'Nho ngón tay đen hữu cơ Ninh Thuận',
    category: 'fresh',
    weightOrVolume: '900g',
    origin: 'Ninh Phước, Ninh Thuận',
    pointsCost: 500,
    originalPrice: 95000,
    badgeText: 'OCOP 4 Sao',
    badgeVariant: 'ocop-4',
    imageType: 'grapes',
    isAvailable: true,
  },
  {
    id: 'gift-2',
    name: 'Combo Rau gia vị cao cấp miền núi',
    category: 'fresh',
    weightOrVolume: '950g',
    origin: 'HTX Rau Sạch Mộc Châu',
    pointsCost: 250,
    originalPrice: 55000,
    badgeText: 'VietGAP Chuẩn',
    badgeVariant: 'vietgap',
    imageType: 'herbs',
    isAvailable: true,
  },
  {
    id: 'gift-3',
    name: 'Gạo đặc sản ST25 Ông Cua chính hãng',
    category: 'fresh',
    weightOrVolume: '5kg',
    origin: 'Sóc Trăng (Lúa Tôm)',
    pointsCost: 900,
    originalPrice: 185000,
    badgeText: 'Gạo Ngon Thế Giới',
    badgeVariant: 'gold',
    imageType: 'st25_rice',
    isAvailable: true,
  },
  {
    id: 'gift-4',
    name: 'Bình giữ nhiệt vỏ tre Eco Life khắc tên',
    category: 'eco',
    weightOrVolume: '500ml',
    origin: 'Quà tặng kiêm lối sống xanh',
    pointsCost: 1400,
    originalPrice: 220000,
    badgeText: 'Eco Living',
    badgeVariant: 'eco',
    imageType: 'bamboo_flask',
    isAvailable: false,
    missingPoints: 150,
  },
];

export const mockVouchersList: VoucherItem[] = [
  {
    id: 'vouch-1',
    code: 'VIETNAMFREESHIP',
    title: 'FREESHIP LẠNH 2H',
    description: 'Giảm tối đa 20.000đ phí vận chuyển thùng lạnh\nÁp dụng cho đơn rau củ quả từ 200.000đ',
    category: 'freeship',
    daysLeftText: 'Còn 5 ngày',
    isUrgent: true,
    badgeText: 'Độc quyền Xe Lạnh',
    badgeVariant: 'green',
    minOrderRequirement: 'Đơn từ 200.000đ',
  },
  {
    id: 'vouch-2',
    code: 'BEPXANH20',
    title: 'GIẢM 20.000đ',
    description: 'Áp dụng đơn Combo Bếp Xanh & Rau lá tươi từ vườn\nCho trị giá đơn hàng tối thiểu từ 150.000đ',
    category: 'farm_discount',
    daysLeftText: 'Còn 12 ngày',
    badgeText: 'Đơn Nông Cụ',
    badgeVariant: 'teal',
    minOrderRequirement: 'Đơn từ 150.000đ',
  },
  {
    id: 'vouch-3',
    code: 'SENVANGVIP',
    title: 'GIẢM 60.000đ',
    description: 'Dành riêng cho Nông sản OCOP 4 sao & 5 sao\nĐơn hàng đậu sản tối thiểu từ 350.000đ',
    category: 'ocop',
    daysLeftText: 'Còn 20 ngày',
    badgeText: 'Gói Côn Vàng VIP',
    badgeVariant: 'amber',
    minOrderRequirement: 'Đơn từ 350.000đ',
  },
];

export const mockGreenMissions: GreenMissionItem[] = [
  {
    id: 'mission-1',
    title: 'Đánh giá đơn hàng kèm ảnh rau củ',
    description: 'Bạn có 1 đơn hàng nông sản đã giao chờ nhận xét',
    rewardText: '+20 Điểm Sen Xanh',
    actionText: 'Đánh giá ngay',
    actionType: 'review',
    iconType: 'review',
  },
  {
    id: 'mission-2',
    title: 'Điểm danh tuần lễ sống xanh',
    description: 'Đã điểm danh: 5 / 7 ngày',
    rewardText: '+50 Điểm khi hoàn tất',
    actionText: 'Điểm danh ngày 6',
    actionType: 'checkin',
    iconType: 'calendar',
  },
  {
    id: 'mission-3',
    title: 'Mua nông sản VietGAP đầu tuần',
    description: 'Áp dụng thứ 2 & thứ 3 hàng tuần cho rau quả vườn',
    rewardText: 'Nhân đôi x2 điểm Sen Xanh',
    actionText: 'Đi tới ngay',
    actionType: 'shop',
    iconType: 'basket',
    highlightReward: true,
  },
  {
    id: 'mission-4',
    title: 'Trả thùng xốp giữ nhiệt cho tài xế',
    description: 'Chung tay giảm thiểu rác thải nhựa nông sản',
    rewardText: '+30 Điểm / mỗi tài xế',
    actionText: 'Tại bưu gửi nhận',
    actionType: 'recycle',
    iconType: 'recycle',
  },
];

export interface DetailedPointTransaction {
  id: string;
  timeText: string;
  description: string;
  refCode: string;
  amount: number;
  statusText: string;
  isCredit: boolean;
}

export const mockDetailedPointsHistory: DetailedPointTransaction[] = [
  {
    id: 'ptx-1',
    timeText: '24/10/2024 14:32',
    description: 'Tích lũy 2% đơn hàng nông sản VietGAP',
    refCode: '#NSV-89428',
    amount: 24,
    statusText: 'Đã cộng',
    isCredit: true,
  },
  {
    id: 'ptx-2',
    timeText: '19/10/2024 09:15',
    description: 'Đánh giá chất lượng Sầu riêng Ri6 vườn Tiền Giang',
    refCode: '#NSV-87102',
    amount: 20,
    statusText: 'Đã cộng',
    isCredit: true,
  },
  {
    id: 'ptx-3',
    timeText: '11/10/2024 16:40',
    description: 'Đổi điểm lấy mã giảm giá "BEPXANH20"',
    refCode: 'REDEEM-VOUCHER',
    amount: -150,
    statusText: 'Thành công',
    isCredit: false,
  },
  {
    id: 'ptx-4',
    timeText: '10/10/2024 08:02',
    description: 'Hoàn thành chuỗi điểm danh Tuần lễ Nông nghiệp Xanh',
    refCode: 'CHECKIN-7DAYS',
    amount: 50,
    statusText: 'Đã cộng',
    isCredit: true,
  },
];
