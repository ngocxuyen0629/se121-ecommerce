import type { FC } from 'react';
import { ShieldCheck, Zap, RotateCcw } from 'lucide-react';

export const ProductHero: FC = () => {
  return (
    <section className="plist-hero">
      <div className="plist-hero__content">
        <div className="plist-hero__badge">
          <ShieldCheck size={14} />
          <span>CAM KẾT CHUẨN VIETGAP & HỮU CƠ OCOP</span>
        </div>
        <h1 className="plist-hero__title">Nông Sản Tươi Tuyển Chọn</h1>
        <p className="plist-hero__subtitle">
          Hơn 500+ mặt hàng nông sản sạch, đạt chuẩn kiểm định an toàn VietGAP, GlobalGAP, OCOP hữu cơ trực tiếp từ các hợp tác xã uy tín toàn quốc.
        </p>
        <div className="plist-hero__features">
          <span className="plist-hero__feature-item">
            <ShieldCheck size={16} /> 100% kiểm định nguồn gốc
          </span>
          <span className="plist-hero__feature-item">
            <Zap size={16} /> Giao chuẩn lạnh trong 2–4h
          </span>
          <span className="plist-hero__feature-item">
            <RotateCcw size={16} /> Đổi hàng 1 đổi 1 trong 24h
          </span>
        </div>
      </div>

      {/* Leaf Watermark SVG Graphic */}
      <svg className="plist-hero__watermark" viewBox="0 0 200 200" fill="currentColor">
        <path
          d="M40 160 C 20 80, 100 20, 180 20 C 180 100, 120 180, 40 160 Z M60 140 C 90 90, 130 50, 170 30"
          stroke="currentColor"
          strokeWidth="6"
          fill="none"
          opacity="0.6"
        />
      </svg>
    </section>
  );
};
