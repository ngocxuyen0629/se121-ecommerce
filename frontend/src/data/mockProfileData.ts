import type {
  UserProfile,
  MetricCardData,
  Order,
  ProfileNavItem,
} from '../types/profile';

export const mockUserProfile: UserProfile = {
  id: 1042,
  name: 'Nguyễn Thị Mai', // Customer.name
  phone: '0988 123 456', // User.phoneNumber
  email: 'mai.nguyen@example.com', // User.email
  avatarUrl: '', // Customer.avatarUrl
  dateOfBirth: '1992-06-15', // Customer.dateOfBirth
  gender: 'FEMALE', // Customer.gender
  authProvider: 'LOCAL', // User.authProvider
  role: 'CUSTOMER', // User.role
  status: 'ACTIVE', // User.status
  createdAt: '2024-03-15T08:30:00', // User.createdAt
  updatedAt: '2024-10-08T10:24:00', // User.updatedAt

  // Customer.addresses (List<Address>)
  addresses: [
    {
      id: 1,
      receiverName: 'Nguyễn Thị Mai',
      receiverPhone: '0988 123 456',
      detailAddress: '18 Ngõ 42 Liễu Giai, Phường Liễu Giai, Quận Ba Đình, Hà Nội',
      isDefault: true,
      createdAt: '2024-03-15T08:35:00',
    },
    {
      id: 2,
      receiverName: 'Chị Mai (Văn phòng Tòa Nhà Xanh)',
      receiverPhone: '0988 123 456',
      detailAddress: 'Tầng 6, Tòa nhà Nông Nghiệp Xanh, Số 2 Kim Mã, Ba Đình, Hà Nội',
      isDefault: false,
      createdAt: '2024-05-20T14:10:00',
    },
    {
      id: 3,
      receiverName: 'Bác Hùng (Nhà ngoại)',
      receiverPhone: '0912 888 999',
      detailAddress: 'Số 15 Ngõ 120 Hoàng Hoa Thám, Tây Hồ, Hà Nội',
      isDefault: false,
      createdAt: '2024-07-11T09:20:00',
    },
  ],

  // Loyalty & gamification (Customer.loyaltyPoints, Customer.tier, Customer.totalSpent)
  loyaltyPoints: 1250,
  tier: 'Sen Vàng',
  totalSpent: 4850000,
  points: 1250,
  nextTier: 'Sen Ngọc',
  pointsNeeded: 250,
  minPointsForTier: 1000,
  maxPointsForTier: 1500,

  // Customer.pointTransactions (List<PointTransaction>)
  pointTransactions: [
    {
      id: 1,
      orderId: 87102,
      amount: 42,
      type: 'EARN_ORDER',
      description: 'Tích lũy từ đơn hàng nông sản sạch #NSV-87102',
      createdAt: '2024-10-19T11:20:00',
    },
    {
      id: 2,
      amount: 20,
      type: 'EARN_REVIEW',
      description: 'Thưởng đánh giá chất lượng Bưởi da xanh Bến Tre',
      createdAt: '2024-10-20T08:15:00',
    },
    {
      id: 3,
      orderId: 84520,
      amount: 20,
      type: 'EARN_ORDER',
      description: 'Tích lũy từ đơn hàng Combo Bếp Xanh #NSV-84520',
      createdAt: '2024-10-05T16:45:00',
    },
    {
      id: 4,
      amount: 100,
      type: 'EARN_ORDER',
      description: 'Thưởng chào mừng nâng hạng hội viên Sen Vàng',
      createdAt: '2024-09-01T09:00:00',
    },
  ],
};

export const mockMetricCards: MetricCardData[] = [
  {
    id: 'orders',
    title: 'TỔNG ĐƠN HÀNG',
    value: '28',
    unit: 'đơn',
    subtext: '🌿 100% Nông sản sạch',
    icon: 'cart',
    colorTheme: 'blue',
  },
  {
    id: 'cold_chain',
    title: 'CHUỖI LẠNH IOT',
    value: '01',
    unit: 'đang giao',
    subtext: '🟢 Duy trì 3.6°C chuẩn tươi',
    icon: 'cold',
    colorTheme: 'green',
  },
  {
    id: 'points',
    title: 'ĐIỂM SEN XANH',
    value: '1.250',
    unit: 'điểm',
    subtext: 'Quy đổi: 125.000 đ',
    icon: 'lotus',
    colorTheme: 'amber',
  },
  {
    id: 'vouchers',
    title: 'VOUCHER NÔNG SẢN',
    value: '03',
    unit: 'sẵn sàng',
    subtext: 'Giảm tới 25% rau củ',
    icon: 'voucher',
    colorTheme: 'slate',
  },
];

export const mockNavItems: ProfileNavItem[] = [
  {
    id: 'personal_info',
    label: 'Thông tin cá nhân',
    icon: 'user',
  },
  {
    id: 'orders',
    label: 'Đơn hàng',
    icon: 'orders',
    badge: { text: '1', variant: 'count-green' },
  },
  {
    id: 'addresses',
    label: 'Địa chỉ',
    icon: 'map-pin',
    badge: { text: 'Mặc định', variant: 'tag-gray' },
  },
  {
    id: 'vouchers',
    label: 'Ví voucher & Điểm thưởng',
    icon: 'ticket',
    badge: { text: '1.250 điểm', variant: 'count-green' },
  },
  {
    id: 'farms',
    label: 'Yêu thích',
    icon: 'heart',
    badge: { text: '6 HTX', variant: 'tag-teal' },
  },
  {
    id: 'traceability',
    label: 'Nhật ký truy xuất đã lưu',
    icon: 'file-text',
  },
  {
    id: 'logout',
    label: 'Đăng xuất',
    icon: 'logout',
    isDanger: true,
  },
];

export const mockOrders: Order[] = [
  {
    id: 'order-1',
    orderCode: '#NSV-89428',
    orderDateText: 'Hôm nay, 10:24',
    deliveryAddress: '18 Ngõ 42 Liễu Giai, Ba Đình, Hà Nội (Chị Mai - 0988 123 456)',
    recipientName: 'Chị Mai',
    recipientPhone: '0988 123 456',
    paymentMethod: 'VNPAY-QR',
    paymentStatusText: 'Đã thanh toán (VNPAY-QR)',
    status: 'cold_delivering',
    statusBadgeText: 'Đã thanh toán (VNPAY-QR)',
    statusBadgeVariant: 'cold_delivering',
    coldChainData: {
      tempCelsius: 3.6,
      humidityPercent: 92,
      truckPlate: '29C-891.24',
      driverName: 'Đỗ Văn Tuấn',
      driverPhone: '0912 345 678',
      eta: '11:45 - 12:15 hôm nay',
      isOptimal: true,
      gpsCoordinates: { lat: 21.0333, lng: 105.8167 },
    },
    items: [
      {
        id: 'p1',
        name: 'Cà chua bi Cherry Thủy canh Đà Lạt',
        farm: 'HTX Rau Sạch Đa Quý (Lâm Đồng)',
        quantityText: '2 hộp (500g/hộp)',
        price: 76000,
        pricePerUnitText: '38.000 đ/hộp',
        certBadge: { text: 'VietGAP', variant: 'vietgap' },
        tags: [
          { text: 'Thu hoạch 04:30 sáng nay', variant: 'green' },
          { text: 'Mã lô: DALAT-CG-992', variant: 'orange' },
        ],
        imageType: 'cherry_tomato',
      },
      {
        id: 'p2',
        name: 'Sầu riêng Ri6 cơm vàng bọc múi hút chân không',
        farm: 'Vườn Cây Sáu Hùng (Bến Tre)',
        quantityText: '1 khay (500g cơm sầu)',
        price: 129000,
        pricePerUnitText: '1 khay',
        certBadge: { text: 'VietGAP', variant: 'vietgap' },
        tags: [
          { text: 'Chín tự nhiên - Không nhúng thuốc', variant: 'green' },
        ],
        imageType: 'durian',
      },
      {
        id: 'p3',
        name: 'Bắp cải tí hon Baby VietGAP (Rau hữu cơ)',
        farm: 'Mộc Châu Organic Farm (Sơn La)',
        quantityText: '1 túi (700g)',
        price: 32000,
        pricePerUnitText: '32.000 đ/túi',
        certBadge: { text: 'VietGAP', variant: 'vietgap' },
        tags: [
          { text: 'Hái non tiêu chuẩn', variant: 'green' },
        ],
        imageType: 'baby_cabbage',
      },
    ],
    totalAmount: 239000,
    discountNote: 'Đã áp dụng mã giảm giá VIETCHUOILANH (-25.000đ vận chuyển lạnh)',
  },
  {
    id: 'order-2',
    orderCode: '#NSV-87102',
    orderDateText: '19/10/2024',
    deliveryDateText: '19/10/2024',
    deliveryAddress: '18 Ngõ 42 Liễu Giai, Ba Đình, Hà Nội',
    recipientName: 'Chị Mai',
    recipientPhone: '0988 123 456',
    paymentMethod: 'Ví MoMo',
    paymentStatusText: 'Đã thanh toán',
    status: 'completed',
    statusBadgeText: 'Giao thành công & Đã kiểm tra độ tươi',
    statusBadgeVariant: 'success_verified',
    freshnessScore: 99.8,
    items: [
      {
        id: 'p4',
        name: 'Bưởi da xanh ruột hồng Bến Tre (Hàng tuyển loại 1)',
        farm: 'HTX Bưởi Da Xanh Mỏ Cày Bắc',
        quantityText: '2 quả (1.4kg - 1.6kg/quả)',
        price: 130000,
        pricePerUnitText: '65.000 đ/quả',
        certBadge: { text: 'OCOP 4★', variant: 'ocop-4' },
        imageType: 'pomelo',
      },
      {
        id: 'p5',
        name: 'Gạo ST25 Ông Cua lúa tôm chính hãng (Gạo ngon nhất thế giới)',
        farm: 'DNTN Hồ Quang Trí (Sóc Trăng)',
        quantityText: '1 túi 5kg',
        price: 195000,
        pricePerUnitText: '1 túi 5kg',
        certBadge: { text: 'OCOP 5★', variant: 'ocop-5' },
        imageType: 'st25_rice',
      },
      {
        id: 'p6',
        name: 'Mật ong hoa rừng tự nhiên Tây Bắc OCOP 4 sao',
        farm: 'HTX Ong Rừng Mù Cang Chải (Yên Bái)',
        quantityText: '1 chai thủy tinh 500ml',
        price: 100000,
        pricePerUnitText: 'Chai 500ml',
        certBadge: { text: 'OCOP 4★', variant: 'ocop-4' },
        imageType: 'honey',
      },
    ],
    totalAmount: 425000,
    pointsAccumulated: 42,
  },
  {
    id: 'order-3',
    orderCode: '#NSV-84520',
    orderDateText: '05/10/2024',
    deliveryDateText: '06/10/2024',
    deliveryAddress: '18 Ngõ 42 Liễu Giai, Ba Đình, Hà Nội',
    recipientName: 'Chị Mai',
    recipientPhone: '0988 123 456',
    paymentMethod: 'COD',
    paymentStatusText: 'Đã nhận hàng',
    status: 'completed',
    statusBadgeText: 'Hoàn tất',
    statusBadgeVariant: 'completed',
    items: [
      {
        id: 'p7',
        name: 'Combo Bếp Xanh Gia Đình 1 Tuần (Rau củ quả hữu cơ tổng hợp)',
        farm: 'Liên minh HTX Nông nghiệp Đơn Dương',
        quantityText: '5kg tổng hợp',
        price: 195000,
        pricePerUnitText: '1 Thùng',
        certBadge: { text: 'VietGAP', variant: 'vietgap' },
        imageType: 'veggie_combo',
      },
    ],
    totalAmount: 195000,
  },
];
