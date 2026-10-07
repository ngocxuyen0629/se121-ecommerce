import type { FC } from 'react';
import './Logo.css';

interface LogoProps {
  variant?: 'header' | 'footer' | 'white';
  showTagline?: boolean;
}

export const Logo: FC<LogoProps> = ({ variant = 'header', showTagline = true }) => {
  return (
    <div className={`brand-logo brand-logo--${variant}`}>
      <div className="brand-logo__icon-wrapper">
        <svg
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="brand-logo__svg"
        >
          <rect width="32" height="32" rx="10" className="brand-logo__bg" />
          <path
            d="M22 10C22 10 17.5 9.5 13.5 13.5C9.5 17.5 10 22 10 22C10 22 14.5 22.5 18.5 18.5C22.5 14.5 22 10 22 10Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M10 22L16 16"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div className="brand-logo__text-group">
        <span className="brand-logo__title">Nông Sản Việt</span>
        {showTagline && (
          <span className="brand-logo__subtitle">TƯƠI SẠCH TỪ NHÀ VƯỜN</span>
        )}
      </div>
    </div>
  );
};
