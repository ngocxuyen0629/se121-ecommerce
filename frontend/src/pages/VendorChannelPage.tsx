import { useEffect, useState, type FC } from 'react';
import { ArrowRight, Home, LoaderCircle, LogIn, MapPin, Sparkles, Store, UserPlus } from 'lucide-react';
import { HomeHeader } from '../components/home/HomeHeader';
import { ProfileBreadcrumb } from '../components/profile/ProfileBreadcrumb';
import { ProfileFooter } from '../components/profile/ProfileFooter';
import { VendorLayout } from '../components/vendor/VendorLayout';
import { VendorProductsSection } from '../components/vendor/VendorProductsSection';
import { VendorCertificationsSection } from '../components/vendor/VendorCertificationsSection';
import { VendorOrdersSection } from '../components/vendor/VendorOrdersSection';
import { VendorTraceabilitySection } from '../components/vendor/VendorTraceabilitySection';
import { VendorRevenueSection } from '../components/vendor/VendorRevenueSection';
import { VENDOR_SECTIONS, type VendorSectionKey } from '../components/vendor/vendorSections';
import { vendorService } from '../services/vendorService';
import { getStoredCartCount, subscribeCartCount } from '../services/cartStorage';
import type { BusinessType, VendorProfile } from '../types/vendor';
import { getStoredUser, hasRole } from '../utils/roles';
import './VendorChannelPage.css';

interface VendorChannelPageProps {
  section?: VendorSectionKey;
  onNavigateSection: (section: VendorSectionKey) => void;
  onNavigateHome: () => void;
  onNavigateAuth: (tab?: 'login' | 'register') => void;
  onNavigateProfile: (tab?: string) => void;
  onNavigateCart?: () => void;
  onNavigateProducts?: (categoryId?: number, keyword?: string) => void;
  onNavigateVendorRegister: () => void;
  currentUser?: { fullName?: string; email?: string } | null;
  onLogout?: () => void;
}

const BUSINESS_TYPE_LABEL: Record<BusinessType, string> = {
  INDIVIDUAL: 'Hộ cá nhân',
  COOPERATIVE: 'Hợp tác xã',
  ENTERPRISE: 'Doanh nghiệp',
};

const isLoggedIn = () => Boolean(localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken'));

const formatDate = (iso?: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('vi-VN');
};

export const VendorChannelPage: FC<VendorChannelPageProps> = ({
  section = 'overview',
  onNavigateSection,
  onNavigateHome,
  onNavigateAuth,
  onNavigateProfile,
  onNavigateCart,
  onNavigateProducts,
  onNavigateVendorRegister,
  currentUser,
  onLogout,
}) => {
  const loggedIn = Boolean(currentUser) || isLoggedIn();

  const [cartCount, setCartCount] = useState(() => getStoredCartCount());
  const [vendor, setVendor] = useState<VendorProfile | null>(null);
  const [loading, setLoading] = useState(loggedIn);

  useEffect(() => subscribeCartCount(setCartCount), []);

  // Lấy hồ sơ gian hàng (tên gian hàng, trạng thái duyệt)
  useEffect(() => {
    if (!loggedIn) return;
    let active = true;
    vendorService
      .getMyApplication()
      .then((profile) => {
        if (active) setVendor(profile);
      })
      .catch(() => {
        if (active) setVendor(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loggedIn]);

  const isVendor = hasRole(getStoredUser(), 'VENDOR') || vendor?.status === 'APPROVED';

  // ===== Giao diện mua sắm (khách / chưa có gian hàng / đang tải) =====

  const renderGuest = () => (
    <section className="vendor-channel__card vendor-channel__card--center">
      <span className="vendor-channel__center-icon">
        <LogIn size={28} />
      </span>
      <h1 className="vendor-channel__card-title">Đăng nhập để vào Kênh người bán</h1>
      <p className="vendor-channel__card-text">
        Bạn cần đăng nhập tài khoản nhà cung cấp để quản lý gian hàng của mình.
      </p>
      <div className="vendor-channel__actions vendor-channel__actions--center">
        <button
          type="button"
          className="vendor-channel__btn vendor-channel__btn--primary"
          onClick={() => onNavigateAuth('login')}
        >
          <LogIn size={16} /> Đăng nhập
        </button>
        <button type="button" className="vendor-channel__btn vendor-channel__btn--ghost" onClick={onNavigateHome}>
          <Home size={16} /> Về trang chủ
        </button>
      </div>
    </section>
  );

  const renderNotVendor = () => (
    <section className="vendor-channel__card vendor-channel__card--center">
      <span className="vendor-channel__center-icon">
        <Store size={28} />
      </span>
      <h1 className="vendor-channel__card-title">Bạn chưa có gian hàng</h1>
      <p className="vendor-channel__card-text">
        {vendor?.status === 'PENDING_APPROVAL'
          ? 'Hồ sơ đăng ký nhà cung cấp của bạn đang được quản trị viên xét duyệt. Kênh người bán sẽ mở khi hồ sơ được chấp thuận.'
          : 'Đăng ký trở thành nhà cung cấp để mở gian hàng và bán nông sản trên Nông Sản Việt.'}
      </p>
      <div className="vendor-channel__actions vendor-channel__actions--center">
        <button
          type="button"
          className="vendor-channel__btn vendor-channel__btn--primary"
          onClick={onNavigateVendorRegister}
        >
          <UserPlus size={16} /> {vendor ? 'Xem hồ sơ đăng ký' : 'Đăng ký bán hàng'}
        </button>
        <button type="button" className="vendor-channel__btn vendor-channel__btn--ghost" onClick={onNavigateHome}>
          <Home size={16} /> Về trang chủ
        </button>
      </div>
    </section>
  );

  const renderLoading = () => (
    <section className="vendor-channel__card vendor-channel__card--center">
      <LoaderCircle size={28} className="vendor-channel__spinner" />
      <p className="vendor-channel__card-text">Đang tải thông tin gian hàng...</p>
    </section>
  );

  if (!loggedIn || loading || !isVendor) {
    return (
      <div className="vendor-channel">
        <HomeHeader
          onNavigateHome={onNavigateHome}
          onNavigateAuth={(tab) => onNavigateAuth(tab)}
          onNavigateProfile={(tab) => onNavigateProfile(tab)}
          currentUser={currentUser}
          onLogout={onLogout}
          cartCount={cartCount}
          onNavigateCart={onNavigateCart}
          onNavigateProducts={onNavigateProducts}
          activeNavId=""
        />

        <ProfileBreadcrumb
          currentTabLabel="Kênh người bán"
          onNavigateHome={onNavigateHome}
          onNavigateAccountRoot={() => onNavigateProfile('personal_info')}
        />

        <main className="vendor-channel__main">
          <div className="vendor-channel__container">
            {!loggedIn ? renderGuest() : loading ? renderLoading() : renderNotVendor()}
          </div>
        </main>

        <ProfileFooter />
      </div>
    );
  }

  // ===== Giao diện Kênh người bán (vendor đã được duyệt) =====

  const current = VENDOR_SECTIONS.find((s) => s.key === section) ?? VENDOR_SECTIONS[0];
  const tools = VENDOR_SECTIONS.filter((s) => s.key !== 'overview' && s.key !== 'settings');
  const joinedAt = formatDate(vendor?.createdAt);
  const location = [vendor?.district, vendor?.province].filter(Boolean).join(', ');

  const renderOverview = () => (
    <>
      <header className="vendor-channel__page-head">
        <div>
          <h1 className="vendor-channel__page-title">
            {vendor?.name ? `Chào mừng, ${vendor.name}` : 'Chào mừng đến Kênh người bán'}
          </h1>
          <p className="vendor-channel__page-desc">
            Đây là nơi bạn quản lý gian hàng trên Nông Sản Việt. Các công cụ đang được hoàn thiện và sẽ lần lượt mở.
          </p>
        </div>
      </header>

      <section className="vendor-channel__panel vendor-channel__store">
        {vendor?.avatarUrl ? (
          <img className="vendor-channel__store-avatar" src={vendor.avatarUrl} alt="" />
        ) : (
          <span className="vendor-channel__store-avatar" aria-hidden="true">
            <Store size={26} />
          </span>
        )}
        <div className="vendor-channel__store-body">
          <div className="vendor-channel__store-name-row">
            <h2 className="vendor-channel__store-name">{vendor?.name || 'Gian hàng của bạn'}</h2>
            <span className="vendor-channel__status">Đang hoạt động</span>
          </div>
          <p className="vendor-channel__store-meta">
            {[
              vendor?.businessType ? BUSINESS_TYPE_LABEL[vendor.businessType] : null,
              vendor?.representativeName ? `Đại diện: ${vendor.representativeName}` : null,
              joinedAt ? `Tham gia ${joinedAt}` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {location && (
            <p className="vendor-channel__store-meta">
              <MapPin size={14} /> {location}
            </p>
          )}
        </div>
        <button
          type="button"
          className="vendor-channel__btn vendor-channel__btn--ghost"
          onClick={onNavigateVendorRegister}
        >
          Xem hồ sơ
        </button>
      </section>

      <section aria-labelledby="vendor-tools-title">
        <h2 id="vendor-tools-title" className="vendor-channel__section-title">
          Công cụ quản lý
        </h2>
        <div className="vendor-channel__grid">
          {tools.map((t) => (
            <button
              key={t.key}
              type="button"
              className="vendor-channel__feature"
              onClick={() => onNavigateSection(t.key)}
            >
              <div className="vendor-channel__feature-top">
                <span className="vendor-channel__feature-icon">{t.icon}</span>
                {t.comingSoon && (
                  <span className="vendor-channel__badge">
                    <Sparkles size={12} /> Sắp ra mắt
                  </span>
                )}
              </div>
              <span className="vendor-channel__feature-title">{t.label}</span>
              <span className="vendor-channel__feature-desc">{t.desc}</span>
              <span className="vendor-channel__feature-link">
                Mở <ArrowRight size={14} />
              </span>
            </button>
          ))}
        </div>
      </section>
    </>
  );

  const renderComingSoon = () => (
    <>
      <header className="vendor-channel__page-head">
        <div>
          <h1 className="vendor-channel__page-title">{current.label}</h1>
          <p className="vendor-channel__page-desc">{current.desc}</p>
        </div>
      </header>

      <section className="vendor-channel__panel vendor-channel__empty">
        <span className="vendor-channel__center-icon">{current.icon}</span>
        <h2 className="vendor-channel__card-title">Tính năng sắp ra mắt</h2>
        <p className="vendor-channel__card-text">
          Mục “{current.label}” đang được phát triển. Bạn sẽ nhận được thông báo khi tính năng sẵn sàng.
        </p>
        <button
          type="button"
          className="vendor-channel__btn vendor-channel__btn--primary"
          onClick={() => onNavigateSection('overview')}
        >
          Về Tổng quan
        </button>
      </section>
    </>
  );

  return (
    <VendorLayout
      vendor={vendor}
      email={currentUser?.email ?? vendor?.email ?? undefined}
      activeSection={current.key}
      onSelectSection={onNavigateSection}
      onOpenStoreProfile={onNavigateVendorRegister}
      onNavigateShopping={onNavigateHome}
      onLogout={
        onLogout
          ? () => {
              onLogout();
              onNavigateHome();
            }
          : undefined
      }
    >
      {current.key === 'overview' ? (
        renderOverview()
      ) : current.key === 'products' ? (
        <VendorProductsSection onOpenCertifications={() => onNavigateSection('certifications')} />
      ) : current.key === 'certifications' ? (
        <VendorCertificationsSection />
      ) : current.key === 'orders' ? (
        <VendorOrdersSection />
      ) : current.key === 'traceability' ? (
        <VendorTraceabilitySection />
      ) : current.key === 'revenue' ? (
        <VendorRevenueSection />
      ) : (
        renderComingSoon()
      )}
    </VendorLayout>
  );
};

export default VendorChannelPage;
