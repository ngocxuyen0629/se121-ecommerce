import type { FC } from 'react';
import {
  ArrowRight,
  Search,
  ShieldCheck,
  PackageCheck,
  RotateCcw,
  CreditCard,
  Truck,
  Leaf,
  Sparkles,
} from 'lucide-react';
import heroVegCrate from '../../assets/hero-veg-crate.jpg';
import './HeroSection.css';

export const HeroSection: FC = () => {
  return (
    <section className="hero-section">
      <div className="hero-section__container">
        {/* Left Column: Headline & Value Propositions */}
        <div className="hero-section__content">
          <div className="hero-section__pill-badge">
            <Sparkles size={14} className="hero-section__pill-icon" />
            <span>100% Nông Sản Tuyển Chọn Từ Nhà Vườn</span>
          </div>

          <h1 className="hero-section__title">
            Nông sản tươi, từ nông trại đến bàn ăn
          </h1>

          <p className="hero-section__description">
            Khám phá nông sản chất lượng, nguồn gốc minh bạch với 450+ tuyển chọn từ các nhà vườn,
            hợp tác xã uy tín khắp 63 tỉnh thành Việt Nam.
          </p>

          <div className="hero-section__cta-group">
            <a href="#san-pham" className="hero-section__btn-primary">
              <span>Mua sắm ngay</span>
              <ArrowRight size={18} />
            </a>
            <a href="#truy-xuat" className="hero-section__btn-secondary">
              <Search size={16} />
              <span>Khám phá nguồn gốc</span>
            </a>
          </div>

          {/* 4 Mini Value Badges */}
          <div className="hero-section__features-grid">
            <div className="hero-section__feature-item">
              <div className="hero-section__feature-icon">
                <ShieldCheck size={18} />
              </div>
              <div className="hero-section__feature-text">
                <strong>Nguồn gốc rõ ràng</strong>
                <span>100% minh bạch</span>
              </div>
            </div>

            <div className="hero-section__feature-item">
              <div className="hero-section__feature-icon">
                <PackageCheck size={18} />
              </div>
              <div className="hero-section__feature-text">
                <strong>Đóng gói tiêu chuẩn</strong>
                <span>Thùng carton, giao nội...</span>
              </div>
            </div>

            <div className="hero-section__feature-item">
              <div className="hero-section__feature-icon">
                <RotateCcw size={18} />
              </div>
              <div className="hero-section__feature-text">
                <strong>Đổi trả trong 24h</strong>
                <span>Hoàn tiền 1 - 1 ngay lập...</span>
              </div>
            </div>

            <div className="hero-section__feature-item">
              <div className="hero-section__feature-icon">
                <CreditCard size={18} />
              </div>
              <div className="hero-section__feature-text">
                <strong>Thanh toán an toàn</strong>
                <span>Nhiều phương thức...</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Hero Visual & AI Assistant Widget */}
        <div className="hero-section__visual">
          <div className="hero-section__image-card">
            <img
              src={heroVegCrate}
              alt="Nông sản sạch từ nông trại đến bàn ăn"
              className="hero-section__image"
            />

            {/* Standard Stamp Badge */}
            <div className="hero-section__badge-overlay">
              <Leaf size={14} />
              <span>Đạt chuẩn VietGAP và OCOP</span>
            </div>

            {/* Floating Info Pills */}
            <div className="hero-section__floating-pills">
              <div className="hero-section__float-pill">
                <Truck size={14} className="text-green" />
                <span>Giao hàng nhanh 2h</span>
              </div>
              <div className="hero-section__float-pill">
                <Leaf size={14} className="text-green" />
                <span>100% Hữu cơ & Tự nhiên</span>
              </div>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
};
