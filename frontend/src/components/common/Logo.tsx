import type { FC } from 'react';
import logoMark from '../../assets/logo-mark.png';
import './Logo.css';

interface LogoProps {
  variant?: 'header' | 'footer' | 'white';
  showTagline?: boolean;
}

export const Logo: FC<LogoProps> = ({ variant = 'header', showTagline = true }) => {
  return (
    <div className={`brand-logo brand-logo--${variant}`}>
      <img className="brand-logo__mark" src={logoMark} alt="" width={48} height={42} />

      <div className="brand-logo__text-group">
        <span className="brand-logo__title">
          Nông Sản <span className="brand-logo__title-accent">Việt</span>
        </span>
        {showTagline && (
          <span className="brand-logo__subtitle">TƯƠI SẠCH TỪ NHÀ VƯỜN</span>
        )}
      </div>
    </div>
  );
};
