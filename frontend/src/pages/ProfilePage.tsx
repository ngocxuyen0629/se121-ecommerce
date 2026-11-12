import { useState, useEffect, useMemo, type FC } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { userService, mapBackendToUserProfile } from '../services/userService';
import { getStoredCartCount, subscribeCartCount } from '../services/cartStorage';
import type { UserProfile, ProfileNavItem } from '../types/profile';
import { HomeHeader } from '../components/home/HomeHeader';
import { ProfileBreadcrumb } from '../components/profile/ProfileBreadcrumb';
import { ProfileSidebar } from '../components/profile/ProfileSidebar';
import { PersonalInfoSection } from '../components/profile/PersonalInfoSection';
import { OrderManagementSection } from '../components/profile/OrderManagementSection';
import { AddressBookSection } from '../components/profile/subviews/AddressBookSection';
import { VoucherPointsSection } from '../components/profile/vouchers/VoucherPointsSection';
import { PlaceholderSection } from '../components/profile/subviews/PlaceholderSection';
import { ProfileFooter } from '../components/profile/ProfileFooter';
import './ProfilePage.css';

interface ProfilePageProps {
  onNavigateHome: () => void;
  onNavigateAuth: (tab?: 'login' | 'register') => void;
  initialTab?: string;
  onTabChange?: (tabId: string) => void;
  onNavigateProfile?: (tab?: string) => void;
  onNavigateCart?: () => void;
  onNavigateProducts?: (categoryId?: number, keyword?: string) => void;
  currentUser?: { fullName?: string; email?: string } | null;
  onLogout?: () => void;
  onNavigateVendorRegister?: () => void;
}

const getTabFromUrl = (fallback: string = 'personal_info'): string => {
  const params = new URLSearchParams(window.location.search);
  const tab = params.get('tab');
  if (tab) return tab;
  const path = window.location.pathname.toLowerCase();
  if (path.startsWith('/profile/')) {
    const sub = path.replace('/profile/', '').replace('/', '');
    if (sub) return sub === 'personal-info' ? 'personal_info' : sub;
  }
  return fallback;
};

export const ProfilePage: FC<ProfilePageProps> = ({
  onNavigateHome,
  onNavigateAuth,
  initialTab,
  onTabChange,
  onNavigateProfile,
  onNavigateCart,
  onNavigateProducts,
  currentUser,
  onLogout,
  onNavigateVendorRegister,
}) => {
  // Profile trống dùng khi chưa đăng nhập hoặc chưa có dữ liệu
  const emptyProfile: UserProfile = {
    id: 0,
    name: '',
    email: '',
    phone: '',
    avatarUrl: '',
    dateOfBirth: '',
    gender: undefined,
    authProvider: 'LOCAL',
    role: 'CUSTOMER',
    status: 'ACTIVE',
    addresses: [],
    loyaltyPoints: 0,
    points: 0,
    totalSpent: 0,
    tier: 'Sen Đồng',
    nextTier: 'Sen Bạc',
    minPointsForTier: 0,
    maxPointsForTier: 500,
    pointsNeeded: 500,
    pointTransactions: [],
  };

  // Khởi tạo thông tin người dùng từ dữ liệu đăng nhập nếu có
  const [user, setUser] = useState<UserProfile>(() => {
    const storedUser = localStorage.getItem('user') || sessionStorage.getItem('user');
    if (storedUser) {
      try {
        const parsed = JSON.parse(storedUser);
        return {
          ...emptyProfile,
          id: parsed.userId || 0,
          name: parsed.fullName || parsed.email || '',
          email: parsed.email || '',
          phone: parsed.phoneNumber || '',
          role: parsed.role || 'CUSTOMER',
          roles: parsed.roles ?? [parsed.role || 'CUSTOMER'],
        };
      } catch {
        return emptyProfile;
      }
    }
    return emptyProfile;
  });

  // Tải thông tin người dùng thực tế từ Backend khi đã đăng nhập
  useEffect(() => {
    const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
    if (!token) return;

    userService
      .getMyProfile()
      .then((data) => {
        setUser((prev) => mapBackendToUserProfile(data, prev));
      })
      .catch((err) => {
        console.warn('Chưa thể tải dữ liệu profile từ API:', err);
        // Giữ nguyên dữ liệu hiện tại, không fallback về mock
      });
  }, []);

  // Read active tab from URL or fallback to initialTab / personal_info
  const [activeNavId, setActiveNavId] = useState<string>(() =>
    getTabFromUrl(initialTab || 'personal_info')
  );
  const [cartCount, setCartCount] = useState(() => getStoredCartCount());
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Sync cart count realtime
  useEffect(() => {
    return subscribeCartCount(setCartCount);
  }, []);

  // Switch tab and immediately sync browser URL
  const handleSelectTab = (id: string, replace = false) => {
    setActiveNavId(id);
    const newUrl = `/profile?tab=${id}`;
    if (replace) {
      window.history.replaceState({ page: 'profile', tab: id }, '', newUrl);
    } else {
      const currentTab = new URLSearchParams(window.location.search).get('tab');
      if (currentTab !== id || !window.location.pathname.startsWith('/profile')) {
        window.history.pushState({ page: 'profile', tab: id }, '', newUrl);
      }
    }
    if (onTabChange) onTabChange(id);
  };

  // Sync with browser back/forward buttons (popstate)
  useEffect(() => {
    const handlePopState = () => {
      const tab = getTabFromUrl(initialTab || 'personal_info');
      setActiveNavId(tab);
      if (onTabChange) onTabChange(tab);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [initialTab, onTabChange]);

  // Ensure current URL reflects the active tab
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.get('tab')) {
      window.history.replaceState(
        { page: 'profile', tab: activeNavId },
        '',
        `/profile?tab=${activeNavId}`
      );
    }
  }, [activeNavId]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  const handleLogout = () => {
    localStorage.removeItem('accessToken');
    sessionStorage.removeItem('accessToken');
    localStorage.removeItem('user');
    sessionStorage.removeItem('user');
    showToast('Đang đăng xuất khỏi tài khoản...');
    setTimeout(() => {
      if (onLogout) onLogout();
      onNavigateAuth('login');
    }, 600);
  };

  const navItems = useMemo<ProfileNavItem[]>(
    () => [
      {
        id: 'personal_info',
        label: 'Thông tin cá nhân',
        icon: 'user',
      },
      {
        id: 'orders',
        label: 'Đơn hàng',
        icon: 'orders',
      },
      {
        id: 'addresses',
        label: 'Địa chỉ',
        icon: 'map-pin',
        badge: user.addresses?.length
          ? { text: `${user.addresses.length} địa chỉ`, variant: 'tag-gray' }
          : undefined,
      },
      {
        id: 'vouchers',
        label: 'Ví voucher & Điểm thưởng',
        icon: 'ticket',
        badge:
          user.points > 0
            ? { text: `${user.points.toLocaleString('vi-VN')} điểm`, variant: 'count-green' }
            : undefined,
      },
      {
        id: 'farms',
        label: 'Yêu thích',
        icon: 'heart',
      },
      {
        id: 'traceability',
        label: 'Nhật ký truy xuất đã lưu',
        icon: 'file-text',
      },
      {
        id: 'logout',
        label: 'Đăng xuất',
        icon: 'logout',
        isDanger: true,
      },
    ],
    [user]
  );

  // Breadcrumb dynamic labels corresponding to each active tab
  const tabBreadcrumbLabels: Record<string, string> = {
    personal_info: 'Thông tin cá nhân',
    orders: 'Đơn hàng',
    addresses: 'Địa chỉ',
    vouchers: 'Ví voucher & Điểm thưởng',
    farms: 'Yêu thích',
    traceability: 'Nhật ký truy xuất đã lưu',
  };

  const currentTabLabel = tabBreadcrumbLabels[activeNavId] || 'Thông tin tài khoản';

  const renderActiveSection = () => {
    switch (activeNavId) {
      case 'personal_info':
        return (
          <PersonalInfoSection
            user={user}
            onShowToast={showToast}
            onUserUpdated={(updated) => setUser(updated)}
          />
        );
      case 'orders':
        return (
          <OrderManagementSection
            user={user}
            onShowToast={showToast}
          />
        );
      case 'addresses':
        return (
          <AddressBookSection
            initialAddresses={user.addresses}
            onShowToast={showToast}
            onNavigateAuth={onNavigateAuth}
          />
        );
      case 'vouchers':
        return (
          <VoucherPointsSection
            user={user}
            onShowToast={showToast}
          />
        );
      default:
        return (
          <PlaceholderSection
            sectionId={activeNavId}
            user={user}
            onBackToOrders={() => handleSelectTab('orders')}
            onShowToast={showToast}
          />
        );
    }
  };

  return (
    <div className="profile-page">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="profile-toast" role="alert">
          <CheckCircle2 size={18} className="profile-toast__icon" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. Top Navbar */}
      <HomeHeader
        onNavigateHome={onNavigateHome}
        onNavigateAuth={(tab) => onNavigateAuth(tab)}
        onNavigateProfile={(tab) => {
          if (tab) {
            handleSelectTab(tab);
          } else {
            handleSelectTab('personal_info');
          }
          if (onNavigateProfile) onNavigateProfile(tab);
        }}
        currentUser={
          currentUser ||
          (user.name || user.email ? { fullName: user.name, email: user.email } : null)
        }
        onLogout={handleLogout}
        cartCount={cartCount}
        onNavigateCart={onNavigateCart}
        onNavigateProducts={onNavigateProducts}
        activeNavId=""
      />

      {/* 2. Dynamic Breadcrumb that updates whenever activeNavId changes */}
      <ProfileBreadcrumb
        currentTabLabel={currentTabLabel}
        onNavigateHome={onNavigateHome}
        onNavigateAccountRoot={() => handleSelectTab('personal_info')}
      />

      {/* 3. Main Content: Sidebar + Dynamic Section */}
      <main className="profile-page__main">
        <div className="profile-page__container">
          {/* Left Sidebar */}
          <ProfileSidebar
            user={user}
            navItems={navItems}
            activeNavId={activeNavId}
            onSelectNav={(id) => handleSelectTab(id)}
            onLogout={handleLogout}
            onStartSelling={onNavigateVendorRegister}
          />

          {/* Right Section Content */}
          {renderActiveSection()}
        </div>
      </main>

      {/* 4. Footer */}
      <ProfileFooter />
    </div>
  );
};

export default ProfilePage;
