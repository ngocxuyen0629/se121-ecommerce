import type { FC } from 'react';
import { Award, Percent, Truck, Gift, Tag, Clock, Gift as GiftIcon } from 'lucide-react';
import type { VipCardData } from '../../../data/mockVoucherPointsData';

interface VipTierCardProps {
  vipData: VipCardData;
  onOpenHistory: () => void;
  onScrollToGifts: () => void;
}

export const VipTierCard: FC<VipTierCardProps> = ({
  vipData,
  onOpenHistory,
  onScrollToGifts,
}) => {
  const getPerkIcon = (iconName: string) => {
    switch (iconName) {
      case 'percent':
        return <Percent size={14} />;
      case 'truck':
        return <Truck size={14} />;
      case 'gift':
        return <Gift size={14} />;
      case 'tag':
        return <Tag size={14} />;
      default:
        return <Award size={14} />;
    }
  };

  const progressPercent = Math.min(
    Math.round((vipData.points / vipData.nextTierPoints) * 100),
    100
  );

  return (
    <div className="vip-tier-card">
      {/* Top Details & Balance */}
      <div className="vip-tier-card__top">
        <div className="vip-tier-card__meta">
          <div className="vip-tier-card__badge">
            <Award size={12} className="vip-tier-card__badge-icon" />
            <span>{vipData.tierBadge}</span>
          </div>

          <h2 className="vip-tier-card__title">{vipData.tierTitle}</h2>

          <p className="vip-tier-card__card-code">
            Mã thẻ: <strong>{vipData.cardCode}</strong> &bull; Cấp ngày: {vipData.issueDate}
          </p>
        </div>

        <div className="vip-tier-card__balance-box">
          <span className="vip-tier-card__balance-label">Số dư khả dụng</span>
          <div className="vip-tier-card__balance-number">
            <span className="balance-val">{vipData.points.toLocaleString('vi-VN')}</span>
            <span className="balance-unit">Điểm Sen Xanh</span>
          </div>
          <p className="vip-tier-card__balance-equiv">
            &asymp; Quy đổi {vipData.equivalentVND.toLocaleString('vi-VN')}đ khi chốt đơn nông sản
          </p>
        </div>
      </div>

      {/* Progress to next tier */}
      <div className="vip-tier-card__progress-wrap">
        <div className="vip-tier-card__progress-labels">
          <span className="progress-title">
            &bull; Tiến trình thăng hạng <strong>{vipData.nextTier}</strong>
          </span>
          <span className="progress-numbers">
            {vipData.points.toLocaleString('vi-VN')} / {vipData.nextTierPoints.toLocaleString('vi-VN')} điểm{' '}
            <span className="progress-missing">(Còn thiếu {vipData.pointsMissing} điểm)</span>
          </span>
        </div>

        <div className="vip-tier-card__progress-track">
          <div
            className="vip-tier-card__progress-fill"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <p className="vip-tier-card__perk-highlight">{vipData.perkHighlight}</p>
      </div>

      {/* Perks and Action Buttons */}
      <div className="vip-tier-card__bottom">
        <div className="vip-tier-card__perks-list">
          {vipData.perks.map((perk) => (
            <div key={perk.id} className="vip-tier-card__perk-item">
              <span className="vip-tier-card__perk-icon">{getPerkIcon(perk.icon)}</span>
              <div className="vip-tier-card__perk-info">
                <strong>{perk.title}</strong>
                <span>{perk.subtext}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="vip-tier-card__actions">
          <button
            type="button"
            className="vip-tier-card__btn-history"
            onClick={onOpenHistory}
          >
            <Clock size={15} />
            <span>Lịch sử tích/đổi điểm</span>
          </button>

          <button
            type="button"
            className="vip-tier-card__btn-redeem"
            onClick={onScrollToGifts}
          >
            <GiftIcon size={15} />
            <span>Đổi điểm nhận quà</span>
          </button>
        </div>
      </div>
    </div>
  );
};
