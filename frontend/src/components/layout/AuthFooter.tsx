import type { FC } from 'react';
import { Logo } from '../common/Logo';
import './AuthFooter.css';

export const AuthFooter: FC = () => {
  return (
    <footer className="auth-footer">
      <div className="auth-footer__inner">
        <div className="auth-footer__left">
          <Logo variant="footer" showTagline={false} />
          <div className="auth-footer__divider" />
          <p className="auth-footer__copyright">
            © 2024 Nông Sản Việt. Bản quyền thuộc về Sàn Thương mại Điện tử Nông sản Việt Nam.
          </p>
        </div>

        <div className="auth-footer__right">
          <div className="auth-footer__links">
            <a href="#vietgap" className="auth-footer__link">Tiêu chuẩn VietGAP & OCOP</a>
            <span className="auth-footer__dot">•</span>
            <a href="#coldchain" className="auth-footer__link">Quy trình chuỗi cung ứng lạnh</a>
            <span className="auth-footer__dot">•</span>
            <a href="#return-policy" className="auth-footer__link">Chính sách đổi trả hoàn tiền</a>
          </div>
          <div className="auth-footer__support">
            <span>Liên hệ hỗ trợ: </span>
            <a href="tel:19006868" className="auth-footer__support-phone">1900 6868</a>
          </div>
        </div>
      </div>
    </footer>
  );
};
