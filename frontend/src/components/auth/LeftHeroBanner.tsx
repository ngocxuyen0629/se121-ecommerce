import type { FC } from 'react';
import { ShieldCheck, Star, Tag, Snowflake, Truck, Lock } from 'lucide-react';
import farmBannerImg from '../../assets/farm-banner.jpg';
import './LeftHeroBanner.css';

export const LeftHeroBanner: FC = () => {
  return (
    <div className="left-hero">
      {/* Top Standard Badge */}
      <div className="left-hero__badge">
        <ShieldCheck size={16} className="left-hero__badge-icon" />
        <span>SÀN NÔNG SẢN CHUẨN VIETGAP & OCOP</span>
      </div>

      {/* Main Title & Subtitle */}
      <h1 className="left-hero__title">
        Kết nối nông sản sạch từ nhà vườn tới bàn ăn
      </h1>
      <p className="left-hero__desc">
        Hơn 450+ nông trại sạch được kiểm định định kỳ, cam kết quy trình thu hoạch tươi trong ngày và vận chuyển bằng xe lạnh khép kín.
      </p>

      {/* Farm Visual Card */}
      <div className="left-hero__card">
        <img
          src={farmBannerImg}
          alt="Hợp tác xã rau sạch Đà Lạt"
          className="left-hero__card-img"
        />
        <div className="left-hero__card-overlay">
          <div className="left-hero__card-tag">
            <Star size={14} className="left-hero__star-icon" />
            <span>Hợp tác xã Rau sạch Đà Lạt • 100% VietGAP</span>
          </div>
        </div>

        {/* Small floating mock app preview for extra realistic design */}
        <div className="left-hero__mockup-preview">
          <div className="left-hero__mockup-header">
            <div className="left-hero__mockup-dot" />
            <span>Nông Sản Việt</span>
          </div>
          <div className="left-hero__mockup-body">
            <div className="left-hero__mockup-line w-80" />
            <div className="left-hero__mockup-line w-50" />
            <div className="left-hero__mockup-btn" />
          </div>
        </div>
      </div>

      {/* Key Feature List */}
      <div className="left-hero__features">
        <div className="left-hero__feature-item">
          <div className="left-hero__feature-icon-box">
            <Tag size={18} />
          </div>
          <div className="left-hero__feature-info">
            <h4 className="left-hero__feature-title">Tích lũy điểm thưởng Sen Xanh</h4>
            <p className="left-hero__feature-desc">
              Tích luỹ sau mỗi đơn hàng để quy đổi rau quả hữu cơ 0đ.
            </p>
          </div>
        </div>

        <div className="left-hero__feature-item">
          <div className="left-hero__feature-icon-box">
            <Snowflake size={18} />
          </div>
          <div className="left-hero__feature-info">
            <h4 className="left-hero__feature-title">Chuỗi xe lạnh IoT chuẩn nhiệt độ</h4>
            <p className="left-hero__feature-desc">
              Giữ trọn độ tươi giòn và dinh dưỡng khoáng từ vườn tới bếp.
            </p>
          </div>
        </div>

        <div className="left-hero__feature-item">
          <div className="left-hero__feature-icon-box">
            <Truck size={18} />
          </div>
          <div className="left-hero__feature-info">
            <h4 className="left-hero__feature-title">Voucher 35.000đ & Freeship đơn đầu</h4>
            <p className="left-hero__feature-desc">
              Quà tặng tri ân ngay khi kích hoạt tài khoản thành công.
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Certifications Bar */}
      <div className="left-hero__footer">
        <span className="left-hero__cert-text">Bảo chứng bởi Bộ Công Thương</span>
        <div className="left-hero__security">
          <Lock size={13} />
          <span>Mã hóa SSL 256-bit</span>
        </div>
      </div>
    </div>
  );
};
