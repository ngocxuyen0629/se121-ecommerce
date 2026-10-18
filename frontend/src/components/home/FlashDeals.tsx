import { useState, useEffect, type FC } from 'react';
import { Flame, ArrowRight, Ticket, Check } from 'lucide-react';
import './FlashDeals.css';

interface FlashDealsProps {
  onAddToCart?: (name: string, productId?: number, imageUrl?: string, price?: number, unit?: string) => void;
}

export const FlashDeals: FC<FlashDealsProps> = ({ onAddToCart }) => {
  const [timeLeft, setTimeLeft] = useState({ hours: 2, minutes: 45, seconds: 12 });
  const [copiedVoucher, setCopiedVoucher] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev.seconds > 0) return { ...prev, seconds: prev.seconds - 1 };
        if (prev.minutes > 0) return { ...prev, minutes: 59, seconds: 59 };
        if (prev.hours > 0) return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
        return { hours: 2, minutes: 45, seconds: 12 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleCopyVoucher = () => {
    setCopiedVoucher(true);
    navigator.clipboard?.writeText('NONGSAKVIET');
    setTimeout(() => setCopiedVoucher(false), 2000);
  };

  const formatDigit = (n: number) => n.toString().padStart(2, '0');

  return (
    <section className="flash-deals" id="khuyen-mai">
      <div className="flash-deals__container">
        {/* Header */}
        <div className="flash-deals__header">
          <div className="flash-deals__title-box">
            <div className="flash-deals__icon-box">
              <Flame size={22} className="text-orange" />
            </div>
            <div>
              <h2 className="flash-deals__title">Vụ mùa ưu đãi - Giờ vàng nông sản</h2>
              <span className="flash-deals__subtitle">
                Giá ưu đãi đặc biệt từ nông sản vừa thu hoạch sáng nay
              </span>
            </div>
          </div>

          {/* Countdown Clock */}
          <div className="flash-deals__countdown">
            <span className="flash-deals__countdown-label">Kết thúc trong:</span>
            <div className="flash-deals__timer-box">
              <span className="flash-deals__digit">{formatDigit(timeLeft.hours)}</span>
              <span className="flash-deals__colon">:</span>
              <span className="flash-deals__digit">{formatDigit(timeLeft.minutes)}</span>
              <span className="flash-deals__colon">:</span>
              <span className="flash-deals__digit">{formatDigit(timeLeft.seconds)}</span>
            </div>
          </div>
        </div>

        {/* Content Layout */}
        <div className="flash-deals__layout">
          {/* Main Combo Card */}
          <div className="combo-card">
            <div className="combo-card__info">
              <span className="combo-card__badge">COMBO TIẾT KIỆM GIA ĐÌNH</span>
              <h3 className="combo-card__title">
                Combo Bếp Xanh Gia Đình 1 Tuần (5kg Rau Củ Quả Tuyển Chọn)
              </h3>
              <p className="combo-card__desc">
                Bao gồm rau cải bẹ xanh, mồng tơi Đà Lạt hữu cơ, cà chua bi và tặng kèm sốt
                rau củ đặc sản chuẩn sạch.
              </p>

              <div className="combo-card__price-row">
                <span className="combo-card__price">195.000đ</span>
                <span className="combo-card__original-price">260.000đ</span>
                <span className="combo-card__discount-tag">-25% TIẾT KIỆM</span>
              </div>

              <button
                type="button"
                className="combo-card__btn"
                onClick={() =>
                  onAddToCart?.(
                    'Combo Bếp Xanh Gia Đình 1 Tuần (5kg)',
                    undefined,
                    'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=600&q=80',
                    195000,
                    '5kg',
                  )
                }
              >
                <span>Đặt trọn gói giao sáng mai</span>
                <ArrowRight size={17} />
              </button>
            </div>

            <div className="combo-card__image-box">
              <img
                src="https://images.unsplash.com/photo-1540420773420-3366772f4999?w=600&q=80"
                alt="Combo Bếp Xanh"
                className="combo-card__img"
              />
            </div>
          </div>

          {/* Right Sub-Cards */}
          <div className="flash-deals__side">
            {/* Melon Mini Card */}
            <div className="side-deal-card">
              <div className="side-deal-card__info">
                <span className="side-deal-card__badge">FLASH HARVEST</span>
                <h4 className="side-deal-card__title">Dưa lưới Huỳnh Long VietGAP</h4>
                <p className="side-deal-card__desc">Ruột cam giòn ngọt, độ đường 14+</p>
                <div className="side-deal-card__price-box">
                  <span className="side-deal-card__price">49.000đ</span>
                  <span className="side-deal-card__original-price">70.000đ/kg</span>
                </div>
              </div>
              <img
                src="https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=300&q=80"
                alt="Dưa lưới"
                className="side-deal-card__img"
              />
            </div>

            {/* Voucher Card */}
            <div className="side-voucher-card">
              <div className="side-voucher-card__header">
                <Ticket size={20} className="side-voucher-card__icon" />
                <div>
                  <span className="side-voucher-card__tag">QUÀ TẶNG KHÁCH HÀNG MỚI</span>
                  <h4 className="side-voucher-card__title">Voucher Tặng Dần 50.000đ</h4>
                  <p className="side-voucher-card__desc">Áp dụng cho đơn hàng nông sản từ 200.000đ</p>
                </div>
              </div>

              <div className="side-voucher-card__code-row">
                <span className="side-voucher-card__code">NONGSAKVIET</span>
                <button
                  type="button"
                  className="side-voucher-card__copy-btn"
                  onClick={handleCopyVoucher}
                >
                  {copiedVoucher ? (
                    <>
                      <Check size={14} />
                      <span>Đã lưu</span>
                    </>
                  ) : (
                    <span>Lưu mã</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
