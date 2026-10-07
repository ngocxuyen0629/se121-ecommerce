import type { FC } from 'react';
import { ShieldCheck, RotateCcw, Headphones } from 'lucide-react';
import './TrustBadges.css';

export const TrustBadges: FC = () => {
  return (
    <div className="trust-badges">
      <div className="trust-badges__row">
        <div className="trust-badges__item">
          <ShieldCheck size={15} className="trust-badges__icon" />
          <span>Cam kết bảo mật thông tin 100%</span>
        </div>
        <div className="trust-badges__item">
          <RotateCcw size={15} className="trust-badges__icon" />
          <span>Đổi trả trong 24h nếu rau héo</span>
        </div>
      </div>
      <div className="trust-badges__row trust-badges__row--single">
        <div className="trust-badges__item">
          <Headphones size={15} className="trust-badges__icon" />
          <span>Hỗ trợ 24/7 qua <strong>1900 6868</strong></span>
        </div>
      </div>
    </div>
  );
};
