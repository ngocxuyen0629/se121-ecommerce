import type { FC } from 'react';
import { Logo } from '../common/Logo';
import { ShieldCheck, Snowflake, Phone } from 'lucide-react';
import './ProfileFooter.css';

export const ProfileFooter: FC = () => {
  return (
    <footer className="profile-footer">
      <div className="profile-footer__inner">
        <div className="profile-footer__grid">
          {/* Column 1: Brand & Commitment */}
          <div className="profile-footer__col profile-footer__col--brand">
            <Logo variant="header" />
            <p className="profile-footer__brand-desc">
              Hệ sinh thái thương mại điện tử kết nối trực tiếp các Hợp tác xã, Nông
              hộ đạt chứng nhận VietGAP, GlobalGAP &amp; OCOP tới mọi gian bếp Việt với
              chuỗi cung ứng lạnh IoT khép kín.
            </p>

            <div className="profile-footer__badges-row">
              <span className="profile-footer__trust-pill">
                <ShieldCheck size={14} className="text-forest" />
                <span>100% Minh bạch nguồn gốc</span>
              </span>
              <span className="profile-footer__trust-pill">
                <Snowflake size={14} className="text-cyan" />
                <span>Chuỗi lạnh tiêu chuẩn</span>
              </span>
            </div>
          </div>

          {/* Column 2: Về Nông Sản Việt */}
          <div className="profile-footer__col">
            <h4 className="profile-footer__col-title">Về Nông Sản Việt</h4>
            <ul className="profile-footer__links">
              <li><a href="#ve-chung-toi">Về chúng tôi</a></li>
              <li><a href="#vietgap">Tiêu chuẩn VietGAP &amp; OCOP</a></li>
              <li><a href="#chuoi-cung-ung">Quy trình chuỗi cung ứng lạnh</a></li>
              <li><a href="#nhat-ky-htx">Nhật ký nông vụ HTX</a></li>
            </ul>
          </div>

          {/* Column 3: Chính sách & Hỗ trợ */}
          <div className="profile-footer__col">
            <h4 className="profile-footer__col-title">Chính sách &amp; Hỗ trợ</h4>
            <ul className="profile-footer__links">
              <li><a href="#doi-tra">Chính sách đổi trả hoàn tiền</a></li>
              <li><a href="#dieu-khoan">Điều khoản sử dụng</a></li>
              <li><a href="#kiem-dinh">Cam kết kiểm định chất lượng</a></li>
            </ul>

            <div className="profile-footer__hotline-box">
              <span className="profile-footer__hotline-label">Liên hệ hỗ trợ:</span>
              <a href="tel:19006868" className="profile-footer__hotline-link">
                <Phone size={15} />
                <strong>1900 6868</strong>
              </a>
              <span className="profile-footer__hotline-time">(07:00 - 21:00 hàng ngày)</span>
            </div>
          </div>

          {/* Column 4: Chứng chỉ & Kiểm nghiệm */}
          <div className="profile-footer__col">
            <h4 className="profile-footer__col-title">Chứng chỉ &amp; Kiểm nghiệm</h4>
            <p className="profile-footer__cert-desc">
              Tất cả sản phẩm đều được giám sát bởi Trung tâm Khảo nghiệm &amp; Truy
              xuất nguồn gốc Quốc gia.
            </p>

            <div className="profile-footer__cert-badges">
              <span className="cert-tag cert-tag--vietgap">VietGAP</span>
              <span className="cert-tag cert-tag--globalgap">GlobalGAP</span>
              <span className="cert-tag cert-tag--ocop">OCOP Việt Nam</span>
              <span className="cert-tag cert-tag--usda">Organic USDA</span>
            </div>
          </div>
        </div>

        {/* Bottom copyright line */}
        <div className="profile-footer__bottom">
          <p className="profile-footer__copyright">
            &copy; 2024 Nông Sản Việt. Bản quyền thuộc về Sàn Thương mại Điện tử Nông Sản Việt Nam.
          </p>
          <div className="profile-footer__attp-line">
            <span>An toàn thực phẩm số: 482/2024/ATTP-BCT</span>
            <span className="divider">&bull;</span>
            <span>Bảo vệ quyền lợi người tiêu dùng</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
