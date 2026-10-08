import { useState, useRef, type FC } from 'react';
import type { UserProfile, FarmGiftItem, VoucherItem, GreenMissionItem } from '../../../types/profile';
import {
  mockVipCardData,
  mockFarmGifts,
  mockVouchersList,
  mockGreenMissions,
  mockDetailedPointsHistory,
} from '../../../data/mockVoucherPointsData';
import { VipTierCard } from './VipTierCard';
import { GiftRedeemGrid } from './GiftRedeemGrid';
import { VoucherWallet } from './VoucherWallet';
import { GreenMissions } from './GreenMissions';
import { PointHistoryTable } from './PointHistoryTable';
import { PointsHistoryModal } from '../modals/PointsHistoryModal';
import './VoucherPointsSection.css';

interface VoucherPointsSectionProps {
  user: UserProfile;
  onShowToast: (msg: string) => void;
}

export const VoucherPointsSection: FC<VoucherPointsSectionProps> = ({
  user,
  onShowToast,
}) => {
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [vouchers, setVouchers] = useState<VoucherItem[]>(mockVouchersList);
  const giftsRef = useRef<HTMLDivElement>(null);
  const historyRef = useRef<HTMLDivElement>(null);

  const vipData = {
    ...mockVipCardData,
    points: user.loyaltyPoints || user.points || 1250,
    equivalentVND: (user.loyaltyPoints || user.points || 1250) * 100,
  };

  const handleScrollToGifts = () => {
    giftsRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleScrollToHistory = () => {
    historyRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleRedeemGift = (gift: FarmGiftItem) => {
    onShowToast(`Đã gửi yêu cầu đổi quà "${gift.name}" với ${gift.pointsCost} điểm Sen Xanh thành công!`);
  };

  const handleApplyVoucherCode = (code: string) => {
    const newVoucher: VoucherItem = {
      id: `custom-${Date.now()}`,
      code: code,
      title: 'GIẢM 30.000đ TỪ ĐỐI TÁC',
      description: 'Áp dụng cho mọi đơn hàng nông sản VietGAP\nHạn sử dụng 30 ngày kể từ khi nhập mã',
      category: 'farm_discount',
      daysLeftText: 'Còn 30 ngày',
      badgeText: 'Mã Đối Tác',
      badgeVariant: 'teal',
      minOrderRequirement: 'Đơn từ 100.000đ',
    };
    setVouchers((prev) => [newVoucher, ...prev]);
    onShowToast(`Mã ưu đãi "${code}" đã được kích hoạt thành công vào Ví Voucher!`);
  };

  const handleUseVoucher = (voucher: VoucherItem) => {
    onShowToast(`Đã áp dụng mã "${voucher.code}" (${voucher.title}) vào giỏ hàng tiếp theo!`);
  };

  const handleMissionAction = (mission: GreenMissionItem) => {
    switch (mission.actionType) {
      case 'checkin':
        onShowToast('Điểm danh thành công ngày thứ 6! Chuỗi điểm danh: 6/7 ngày.');
        break;
      case 'review':
        onShowToast('Đang chuyển đến trang đánh giá đơn hàng để nhận +20 điểm...');
        break;
      case 'shop':
        onShowToast('Đang mở gian hàng rau củ VietGAP ưu đãi x2 điểm...');
        break;
      case 'recycle':
        onShowToast('Đã ghi nhận yêu cầu hoàn trả thùng giữ nhiệt. Tài xế sẽ thu gom khi giao đơn!');
        break;
      default:
        onShowToast(`Đã ghi nhận nhiệm vụ: ${mission.title}`);
    }
  };

  return (
    <div className="voucher-points-section">
      {/* 1. VIP Card */}
      <VipTierCard
        vipData={vipData}
        onOpenHistory={handleScrollToHistory}
        onScrollToGifts={handleScrollToGifts}
      />

      {/* 2. Redeem farm gifts */}
      <div ref={giftsRef}>
        <GiftRedeemGrid
          gifts={mockFarmGifts}
          userPoints={vipData.points}
          onRedeemGift={handleRedeemGift}
        />
      </div>

      {/* 3. Voucher Wallet */}
      <VoucherWallet
        vouchers={vouchers}
        onApplyCode={handleApplyVoucherCode}
        onUseVoucher={handleUseVoucher}
      />

      {/* 4. Green Missions */}
      <GreenMissions
        missions={mockGreenMissions}
        onAction={handleMissionAction}
      />

      {/* 5. Points History Table */}
      <div ref={historyRef}>
        <PointHistoryTable
          transactions={mockDetailedPointsHistory}
          onViewAllHistory={() => setShowHistoryModal(true)}
        />
      </div>

      {/* Complete Points History Modal */}
      {showHistoryModal && (
        <PointsHistoryModal
          points={vipData.points}
          totalSpent={user.totalSpent || 4850000}
          tier={user.tier || 'Sen Vàng'}
          transactions={user.pointTransactions}
          onClose={() => setShowHistoryModal(false)}
        />
      )}
    </div>
  );
};
