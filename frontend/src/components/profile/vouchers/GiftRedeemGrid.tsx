import { useState, type FC } from 'react';
import { Store, ChevronRight, CheckCircle2 } from 'lucide-react';
import type { FarmGiftItem } from '../../../types/profile';

interface GiftRedeemGridProps {
  gifts: FarmGiftItem[];
  userPoints: number;
  onRedeemGift: (gift: FarmGiftItem) => void;
}

export const GiftRedeemGrid: FC<GiftRedeemGridProps> = ({
  gifts,
  onRedeemGift,
}) => {
  const [activeTab, setActiveTab] = useState<'all' | 'fresh' | 'voucher' | 'eco'>('all');

  const filteredGifts = gifts.filter((gift) => {
    if (activeTab === 'all') return true;
    return gift.category === activeTab;
  });

  const renderGiftIllustration = (imageType: FarmGiftItem['imageType']) => {
    switch (imageType) {
      case 'grapes':
        return (
          <svg viewBox="0 0 100 80" className="gift-card__svg" fill="none">
            <rect width="100" height="80" rx="8" fill="#f5f3ff" />
            <path d="M50 20C48 15 45 12 40 10" stroke="#15803d" strokeWidth="2.5" strokeLinecap="round" />
            <ellipse cx="45" cy="18" rx="8" ry="4" fill="#22c55e" opacity="0.6" transform="rotate(-20 45 18)" />
            {/* Grapes cluster */}
            <circle cx="42" cy="30" r="7" fill="#4c1d95" />
            <circle cx="56" cy="30" r="7" fill="#581c87" />
            <circle cx="48" cy="34" r="7.5" fill="#6b21a8" />
            <circle cx="36" cy="42" r="7" fill="#581c87" />
            <circle cx="50" cy="44" r="7.5" fill="#4c1d95" />
            <circle cx="64" cy="42" r="7" fill="#6b21a8" />
            <circle cx="43" cy="54" r="6.5" fill="#581c87" />
            <circle cx="57" cy="54" r="6.5" fill="#4c1d95" />
            <circle cx="50" cy="64" r="5.5" fill="#3b0764" />
          </svg>
        );

      case 'herbs':
        return (
          <svg viewBox="0 0 100 80" className="gift-card__svg" fill="none">
            <rect width="100" height="80" rx="8" fill="#f0fdf4" />
            <path d="M50 70V30" stroke="#15803d" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M42 68L35 38" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" />
            <path d="M58 68L65 38" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" />
            {/* Leaves */}
            <ellipse cx="32" cy="34" rx="10" ry="6" fill="#22c55e" transform="rotate(-30 32 34)" />
            <ellipse cx="68" cy="34" rx="10" ry="6" fill="#16a34a" transform="rotate(30 68 34)" />
            <ellipse cx="44" cy="24" rx="8" ry="5" fill="#4ade80" transform="rotate(-20 44 24)" />
            <ellipse cx="56" cy="24" rx="8" ry="5" fill="#22c55e" transform="rotate(20 56 24)" />
            <ellipse cx="50" cy="16" rx="6" ry="8" fill="#15803d" />
            {/* Twine wrap */}
            <rect x="42" y="56" width="16" height="5" rx="2" fill="#d97706" />
          </svg>
        );

      case 'st25_rice':
        return (
          <svg viewBox="0 0 100 80" className="gift-card__svg" fill="none">
            <rect width="100" height="80" rx="8" fill="#fffbeb" />
            {/* Rice sack */}
            <path d="M35 30C35 24 65 24 65 30L68 68C68 72 32 72 32 68L35 30Z" fill="#fef3c7" stroke="#d97706" strokeWidth="1.5" />
            <path d="M36 32C36 28 64 28 64 32" stroke="#b45309" strokeWidth="2" strokeLinecap="round" />
            <rect x="40" y="42" width="20" height="16" rx="2" fill="#b45309" opacity="0.9" />
            <text x="50" y="53" fontSize="8" fontWeight="bold" fill="#ffffff" textAnchor="middle">ST25</text>
            {/* Rice grains */}
            <ellipse cx="73" cy="62" rx="4" ry="2" fill="#fef08a" stroke="#d97706" strokeWidth="0.5" transform="rotate(20 73 62)" />
            <ellipse cx="78" cy="66" rx="4" ry="2" fill="#fef08a" stroke="#d97706" strokeWidth="0.5" transform="rotate(-15 78 66)" />
          </svg>
        );

      default: // bamboo_flask
        return (
          <svg viewBox="0 0 100 80" className="gift-card__svg" fill="none">
            <rect width="100" height="80" rx="8" fill="#f8fafc" />
            {/* Bamboo flask */}
            <rect x="42" y="24" width="16" height="46" rx="4" fill="#d4a373" stroke="#8d6e63" strokeWidth="1.2" />
            <line x1="42" y1="38" x2="58" y2="38" stroke="#8d6e63" strokeWidth="1" strokeDasharray="1 2" />
            <line x1="42" y1="52" x2="58" y2="52" stroke="#8d6e63" strokeWidth="1" strokeDasharray="1 2" />
            {/* Lid */}
            <rect x="44" y="16" width="12" height="8" rx="2" fill="#475569" />
            {/* Eco leaf logo */}
            <ellipse cx="50" cy="45" rx="3.5" ry="2.5" fill="#15803d" transform="rotate(-30 50 45)" />
          </svg>
        );
    }
  };

  return (
    <section className="gift-redeem-section">
      {/* Header */}
      <div className="gift-redeem-section__header">
        <div className="gift-redeem-section__title-wrap">
          <div className="gift-redeem-section__icon">
            <Store size={20} />
          </div>
          <div>
            <h3 className="gift-redeem-section__title">
              Đổi điểm nhận quà nông sản từ hợp tác xã
            </h3>
            <p className="gift-redeem-section__subtitle">
              Dùng điểm Sen Xanh đổi trực tiếp quà tặng từ các nhà vườn VietGAP đối tác tuyển chọn
            </p>
          </div>
        </div>

        <button
          type="button"
          className="gift-redeem-section__view-all"
        >
          <span>Xem tất cả 24 quà tặng</span>
          <ChevronRight size={14} />
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="gift-redeem-section__tabs">
        <button
          type="button"
          className={`gift-tab-btn ${activeTab === 'all' ? 'gift-tab-btn--active' : ''}`}
          onClick={() => setActiveTab('all')}
        >
          Tất cả quà tặng
        </button>
        <button
          type="button"
          className={`gift-tab-btn ${activeTab === 'fresh' ? 'gift-tab-btn--active' : ''}`}
          onClick={() => setActiveTab('fresh')}
        >
          Nông sản tươi sạch (14)
        </button>
        <button
          type="button"
          className={`gift-tab-btn ${activeTab === 'voucher' ? 'gift-tab-btn--active' : ''}`}
          onClick={() => setActiveTab('voucher')}
        >
          Phiếu giảm giá độc quyền
        </button>
        <button
          type="button"
          className={`gift-tab-btn ${activeTab === 'eco' ? 'gift-tab-btn--active' : ''}`}
          onClick={() => setActiveTab('eco')}
        >
          Phụ kiện nhà bếp Eco
        </button>
      </div>

      {/* Gift Cards Grid */}
      <div className="gift-redeem-section__grid">
        {filteredGifts.map((gift) => (
          <div key={gift.id} className="gift-card">
            {/* Visual Thumbnail with Badges */}
            <div className="gift-card__visual">
              {renderGiftIllustration(gift.imageType)}

              <span className={`gift-card__badge gift-card__badge--${gift.badgeVariant}`}>
                {gift.badgeText}
              </span>

              <span className="gift-card__weight-pill">
                {gift.weightOrVolume}
              </span>
            </div>

            {/* Content Details */}
            <div className="gift-card__body">
              <span className="gift-card__origin">{gift.origin}</span>
              <h4 className="gift-card__name" title={gift.name}>{gift.name}</h4>

              <div className="gift-card__price-row">
                <span className="gift-card__points">
                  {gift.pointsCost.toLocaleString('vi-VN')} Điểm
                </span>
                <span className="gift-card__original-price">
                  Giá gốc: {gift.originalPrice.toLocaleString('vi-VN')}đ
                </span>
              </div>

              {gift.isAvailable ? (
                <button
                  type="button"
                  className="gift-card__btn-redeem"
                  onClick={() => onRedeemGift(gift)}
                >
                  <CheckCircle2 size={13} />
                  <span>Đổi quà ngay</span>
                </button>
              ) : (
                <div className="gift-card__disabled-wrap">
                  {gift.missingPoints && (
                    <span className="gift-card__missing-tag">
                      Thiếu {gift.missingPoints} điểm
                    </span>
                  )}
                  <button
                    type="button"
                    className="gift-card__btn-disabled"
                    disabled
                  >
                    Chưa đủ điểm đổi
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
