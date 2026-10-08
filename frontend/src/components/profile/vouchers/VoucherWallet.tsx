import { useState, type FC } from 'react';
import { Ticket, Clock, Check } from 'lucide-react';
import type { VoucherItem } from '../../../types/profile';

interface VoucherWalletProps {
  vouchers: VoucherItem[];
  onApplyCode: (code: string) => void;
  onUseVoucher: (voucher: VoucherItem) => void;
}

export const VoucherWallet: FC<VoucherWalletProps> = ({
  vouchers,
  onApplyCode,
  onUseVoucher,
}) => {
  const [partnerCode, setPartnerCode] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'freeship' | 'farm_discount' | 'ocop'>('all');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const filteredVouchers = vouchers.filter((v) => {
    if (activeTab === 'all') return true;
    return v.category === activeTab;
  });

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerCode.trim()) return;
    onApplyCode(partnerCode.trim().toUpperCase());
    setPartnerCode('');
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <section className="voucher-wallet-section">
      {/* Header with Promo Code Input */}
      <div className="voucher-wallet-section__header">
        <div className="voucher-wallet-section__title-wrap">
          <div className="voucher-wallet-section__icon">
            <Ticket size={20} />
          </div>
          <div>
            <h3 className="voucher-wallet-section__title">Ví Voucher Nông Sản</h3>
            <p className="voucher-wallet-section__subtitle">
              Bạn đang có <strong>{vouchers.length} mã ưu đãi</strong> có thể áp dụng ngay cho giỏ hàng
            </p>
          </div>
        </div>

        <form onSubmit={handleApply} className="voucher-wallet-section__code-form">
          <input
            type="text"
            placeholder="NHẬP MÃ VOUCHER TỪ ĐỐI TÁC..."
            value={partnerCode}
            onChange={(e) => setPartnerCode(e.target.value)}
            className="voucher-wallet-section__input"
          />
          <button type="submit" className="voucher-wallet-section__btn-apply">
            Áp dụng
          </button>
        </form>
      </div>

      {/* Filter Tabs */}
      <div className="voucher-wallet-section__nav">
        <div className="voucher-wallet-section__tabs">
          <button
            type="button"
            className={`voucher-tab-btn ${activeTab === 'all' ? 'voucher-tab-btn--active' : ''}`}
            onClick={() => setActiveTab('all')}
          >
            Tất cả ({vouchers.length})
          </button>
          <button
            type="button"
            className={`voucher-tab-btn ${activeTab === 'freeship' ? 'voucher-tab-btn--active' : ''}`}
            onClick={() => setActiveTab('freeship')}
          >
            Freeship Xe Lạnh (1)
          </button>
          <button
            type="button"
            className={`voucher-tab-btn ${activeTab === 'farm_discount' ? 'voucher-tab-btn--active' : ''}`}
            onClick={() => setActiveTab('farm_discount')}
          >
            Giảm giá Nông trại (1)
          </button>
          <button
            type="button"
            className={`voucher-tab-btn ${activeTab === 'ocop' ? 'voucher-tab-btn--active' : ''}`}
            onClick={() => setActiveTab('ocop')}
          >
            Ưu đãi VietGAP &amp; OCOP (1)
          </button>
        </div>

        <button
          type="button"
          className="voucher-wallet-section__history-link"
        >
          Lịch sử đã dùng / Hết hạn
        </button>
      </div>

      {/* 3 Voucher Cards Grid */}
      <div className="voucher-wallet-section__grid">
        {filteredVouchers.map((voucher) => (
          <div key={voucher.id} className="voucher-card">
            {/* Top row badges */}
            <div className="voucher-card__header">
              <span className={`voucher-card__badge voucher-card__badge--${voucher.badgeVariant}`}>
                {voucher.badgeText}
              </span>
              <span className={`voucher-card__expiry ${voucher.isUrgent ? 'voucher-card__expiry--urgent' : ''}`}>
                <Clock size={11} />
                <span>{voucher.daysLeftText}</span>
              </span>
            </div>

            {/* Title & Desc */}
            <div className="voucher-card__body">
              <h4 className="voucher-card__title">{voucher.title}</h4>
              <p className="voucher-card__desc">
                {voucher.description.split('\n').map((line, idx) => (
                  <span key={idx}>
                    {line}
                    <br />
                  </span>
                ))}
              </p>
            </div>

            {/* Bottom code bar and CTA */}
            <div className="voucher-card__footer">
              <div
                className="voucher-card__code-wrap"
                onClick={() => handleCopyCode(voucher.code)}
                title="Nhấn để sao chép mã"
                role="button"
                tabIndex={0}
              >
                <span className="voucher-card__code-prefix">MÃ VOUCHER:</span>
                <span className="voucher-card__code-val">{voucher.code}</span>
                {copiedCode === voucher.code && (
                  <span className="voucher-card__copied-badge">
                    <Check size={10} /> Đã chép
                  </span>
                )}
              </div>

              <button
                type="button"
                className="voucher-card__btn-use"
                onClick={() => onUseVoucher(voucher)}
              >
                Dùng ngay
              </button>
            </div>

            {/* Perforation holes for authentic coupon styling */}
            <span className="voucher-card__notch voucher-card__notch--left" />
            <span className="voucher-card__notch voucher-card__notch--right" />
          </div>
        ))}
      </div>
    </section>
  );
};
