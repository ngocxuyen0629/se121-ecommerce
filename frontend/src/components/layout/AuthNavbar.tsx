import type { FC } from 'react';
import { ArrowLeft, Phone } from 'lucide-react';
import { Logo } from '../common/Logo';
import './AuthNavbar.css';

interface AuthNavbarProps {
  onBackToHome?: () => void;
}

export const AuthNavbar: FC<AuthNavbarProps> = ({ onBackToHome }) => {
  return (
    <header className="auth-navbar">
      <div className="auth-navbar__inner">
        <a href="/" className="auth-navbar__brand" onClick={(e) => {
          if (onBackToHome) {
            e.preventDefault();
            onBackToHome();
          }
        }}>
          <Logo variant="header" />
        </a>

        <div className="auth-navbar__actions">
          <a
            href="/"
            className="auth-navbar__back-link"
            onClick={(e) => {
              if (onBackToHome) {
                e.preventDefault();
                onBackToHome();
              }
            }}
          >
            <ArrowLeft className="auth-navbar__back-icon" size={17} />
            <span>Quay về Trang chủ</span>
          </a>

          <div className="auth-navbar__divider" />

          <a href="tel:19006868" className="auth-navbar__hotline">
            <Phone size={15} className="auth-navbar__hotline-icon" />
            <span>Hotline: <strong>1900 6868</strong></span>
          </a>
        </div>
      </div>
    </header>
  );
};
