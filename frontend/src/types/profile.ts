export type OrderStatus = 'all' | 'cold_delivering' | 'pending' | 'completed' | 'cancelled';

export interface AddressItem {
  id: number;
  receiverName: string;
  receiverPhone: string;
  detailAddress: string;
  isDefault: boolean;
  createdAt?: string;
}

export type CustomerTierType = 'SEN_DONG' | 'SEN_BAC' | 'SEN_VANG' | 'SEN_NGOC' | 'SEN_KIM_CUONG';

export interface PointTransactionItem {
  id: number;
  orderId?: number;
  amount: number;
  type: 'EARN_ORDER' | 'EARN_REVIEW' | 'REDEEM_ORDER' | 'REFUND' | 'EXPIRED';
  description: string;
  createdAt: string;
}

export interface UserProfile {
  id: number;
  name: string; // Customer.name
  avatarUrl?: string; // Customer.avatarUrl
  dateOfBirth?: string; // Customer.dateOfBirth
  gender?: 'FEMALE' | 'MALE' | 'OTHER' | 'female' | 'male' | 'other'; // Customer.gender
  phone: string; // User.phoneNumber
  email: string; // User.email
  authProvider?: 'LOCAL' | 'GOOGLE' | 'FACEBOOK'; // User.authProvider
  role?: 'CUSTOMER' | 'VENDOR' | 'ADMIN'; // role chính (ADMIN > VENDOR > CUSTOMER)
  roles?: ('CUSTOMER' | 'VENDOR' | 'ADMIN')[]; // User.roles: tất cả vai trò
  status?: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED'; // User.status
  createdAt?: string; // User.createdAt
  updatedAt?: string; // User.updatedAt
  addresses: AddressItem[]; // Customer.addresses

  // Customer Loyalty & Gamification fields
  loyaltyPoints: number; // Customer.loyaltyPoints
  tier: string; // Customer.tier
  totalSpent: number; // Customer.totalSpent
  pointTransactions?: PointTransactionItem[]; // Customer.pointTransactions

  points: number;
  nextTier: string;
  pointsNeeded: number;
  minPointsForTier: number;
  maxPointsForTier: number;
}

export interface MetricCardData {
  id: string;
  title: string;
  value: string;
  unit: string;
  subtext: string;
  icon: string;
  colorTheme: 'blue' | 'green' | 'amber' | 'slate';
}

export interface OrderItemProduct {
  id: string;
  productId?: number;
  quantity?: number;
  unitPrice?: number;
  unit?: string;
  /** Phân loại đã mua (để mua lại đúng phân loại) */
  variantId?: number | null;
  variantName?: string | null;
  name: string;
  farm: string;
  quantityText: string;
  price: number;
  pricePerUnitText?: string;
  certBadge?: {
    text: string;
    variant: 'vietgap' | 'ocop-4' | 'ocop-5' | 'organic';
  };
  tags?: {
    text: string;
    variant: 'green' | 'orange' | 'blue';
  }[];
  imageType?: 'cherry_tomato' | 'durian' | 'baby_cabbage' | 'pomelo' | 'st25_rice' | 'honey' | 'veggie_combo';
  imageUrl?: string | null;
}

export interface ColdChainTelemetry {
  tempCelsius: number;
  humidityPercent: number;
  truckPlate: string;
  driverName: string;
  driverPhone: string;
  eta: string;
  isOptimal: boolean;
  gpsCoordinates?: { lat: number; lng: number };
}

/** Một kiện hàng của một nhà vườn trong đơn (đơn được tách theo nhà vườn, mỗi kiện có trạng thái riêng) */
export interface OrderShipment {
  id: string;
  code: string;
  vendorName: string;
  statusText: string;
  statusVariant: 'cold_delivering' | 'success_verified' | 'completed' | 'cancelled' | 'pending';
  cancelReason?: string | null;
  /** Ai hủy kiện này: VENDOR / ADMIN / CUSTOMER */
  cancelledBy?: string | null;
  totalAmount: number;
  itemIds: string[];
}

export interface Order {
  id: string;
  orderCode: string;
  orderDateText: string;
  deliveryDateText?: string;
  deliveryAddress: string;
  recipientName: string;
  recipientPhone: string;
  paymentMethod: string;
  paymentStatusText: string;
  status: OrderStatus;
  statusBadgeText: string;
  statusBadgeVariant: 'cold_delivering' | 'success_verified' | 'completed' | 'cancelled' | 'pending';
  freshnessScore?: number;
  coldChainData?: ColdChainTelemetry;
  items: OrderItemProduct[];
  /** Các kiện theo nhà vườn (chỉ có với đơn đã tách) */
  shipments?: OrderShipment[];
  totalAmount: number;
  discountNote?: string;
  pointsAccumulated?: number;
  /** Khách được tự hủy: mọi kiện còn hiệu lực đang chờ xác nhận / đã xác nhận (khớp quy tắc backend) */
  canCancel?: boolean;
  /** Đơn chuyển khoản còn hiệu lực nhưng chưa thanh toán: cho phép quay lại trang QR */
  canPay?: boolean;
}

export interface ProfileNavItem {
  id: string;
  label: string;
  icon: string;
  badge?: {
    text: string;
    variant: 'count-green' | 'tag-gray' | 'tag-orange' | 'tag-teal';
  };
  isDanger?: boolean;
}

export interface FarmGiftItem {
  id: string;
  name: string;
  category: 'all' | 'fresh' | 'voucher' | 'eco';
  weightOrVolume: string;
  origin: string;
  pointsCost: number;
  originalPrice: number;
  badgeText: string;
  badgeVariant: 'ocop-4' | 'vietgap' | 'gold' | 'eco';
  imageType: 'grapes' | 'herbs' | 'st25_rice' | 'bamboo_flask';
  isAvailable: boolean;
  missingPoints?: number;
}

export interface VoucherItem {
  id: string;
  code: string;
  title: string;
  description: string;
  category: 'all' | 'freeship' | 'farm_discount' | 'ocop';
  daysLeftText: string;
  isUrgent?: boolean;
  badgeText: string;
  badgeVariant: 'green' | 'teal' | 'amber';
  minOrderRequirement?: string;
}

export interface GreenMissionItem {
  id: string;
  title: string;
  description: string;
  rewardText: string;
  actionText: string;
  actionType: 'review' | 'checkin' | 'shop' | 'recycle';
  iconType: 'review' | 'calendar' | 'basket' | 'recycle';
  isCompleted?: boolean;
  highlightReward?: boolean;
}
