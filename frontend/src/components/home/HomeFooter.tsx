import type { FC } from 'react';
import { Logo } from '../common/Logo';
import { Phone, Mail, MapPin, ShieldCheck, Lock } from 'lucide-react';
import './HomeFooter.css';

export const HomeFooter: FC = () => {
  return (
    <footer className="home-footer">
      <div className="home-footer__container">
        <div className="home-footer__grid">
          {/* Col 1: About */}
          <div className="home-footer__col home-footer__col--brand">
            <Logo variant="header" />
            <p className="home-footer__brand-desc">
              Sàn Thương mại Điện tử kết nối trực tiếp nhà vườn và hợp tác xã nông sản
              sạch Việt Nam tới từng bữa ăn gia đình. Cam kết minh bạch nguồn gốc, tiêu chuẩn
              VietGAP & OCOP.
            </p>
            <div className="home-footer__contact-list">
              <div className="home-footer__contact-item">
                <MapPin size={16} className="text-green" />
                <span>Tầng 6, Tòa nhà Nông Nghiệp Xanh, Ba Đình, Hà Nội</span>
              </div>
              <div className="home-footer__contact-item">
                <Phone size={16} className="text-green" />
                <span>Hotline: <strong>1900 6868</strong> (8:00 - 21:00 hàng ngày)</span>
              </div>
              <div className="home-footer__contact-item">
                <Mail size={16} className="text-green" />
                <span>hotro@nongsanviet.vn</span>
              </div>
            </div>
          </div>

          {/* Col 2: Discovery */}
          <div className="home-footer__col">
            <h4 className="home-footer__col-title">Khám phá</h4>
            <ul className="home-footer__links">
              <li><a href="#ve-chung-toi">Về chúng tôi</a></li>
              <li><a href="#vietgap">Tiêu chuẩn VietGAP & OCOP</a></li>
              <li><a href="#coldchain">Quy trình chuỗi cung ứng lạnh</a></li>
              <li><a href="#chinh-sach">Chính sách đổi trả hoàn tiền</a></li>
              <li><a href="#dieu-khoan">Điều khoản sử dụng</a></li>
              <li><a href="#hop-tac">Liên hệ hợp tác nhà vườn</a></li>
            </ul>
          </div>

          {/* Col 3: Certifications */}
          <div className="home-footer__col">
            <h4 className="home-footer__col-title">Chứng nhận & Cam kết</h4>
            <ul className="home-footer__badges-list">
              <li className="home-footer__badge-item">
                <ShieldCheck size={18} className="text-green" />
                <span>Sàn TMĐT chứng nhận bởi Bộ Công Thương</span>
              </li>
              <li className="home-footer__badge-item">
                <ShieldCheck size={18} className="text-green" />
                <span>Hệ thống truy xuất nguồn gốc số chuẩn QG</span>
              </li>
              <li className="home-footer__badge-item">
                <ShieldCheck size={18} className="text-green" />
                <span>100% Nông sản kiểm định VietGAP & OCOP</span>
              </li>
              <li className="home-footer__badge-item">
                <ShieldCheck size={18} className="text-green" />
                <span>Đối tác chuỗi cung ứng lạnh ISO 22000</span>
              </li>
            </ul>
          </div>

          {/* Col 4: Payments */}
          <div className="home-footer__col">
            <h4 className="home-footer__col-title">Thanh toán bảo mật</h4>
            <div className="home-footer__payment-grid">
              <span className="home-footer__pay-pill">VNPay QR</span>
              <span className="home-footer__pay-pill">Ví MoMo</span>
              <span className="home-footer__pay-pill">ZaloPay</span>
              <span className="home-footer__pay-pill">Visa / Master</span>
              <span className="home-footer__pay-pill">ATM Nội Địa</span>
              <span className="home-footer__pay-pill">COD Khi Nhận</span>
            </div>

            <div className="home-footer__ssl-box">
              <Lock size={15} className="text-green" />
              <span>Mã hóa bảo mật thanh toán chuẩn quốc tế SSL 256-bit</span>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="home-footer__bottom">
          <p className="home-footer__copyright">
            © 2024 Nông Sản Việt. Bản quyền thuộc về Sàn Thương mại Điện tử Nông Sản Việt Nam.
          </p>
          <div className="home-footer__bottom-links">
            <a href="#bao-mat">Bảo mật thông tin</a>
            <span>•</span>
            <a href="#quy-che">Quy chế hoạt động</a>
            <span>•</span>
            <a href="#khieu-nai">Giải quyết khiếu nại</a>
          </div>
        </div>
      </div>
    </footer>
  );
};
