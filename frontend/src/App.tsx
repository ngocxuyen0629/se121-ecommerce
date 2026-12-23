import { useState, useEffect } from 'react';
import { LandingPage } from './pages/LandingPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { ProductListPage } from './pages/ProductListPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { TracePage } from './pages/TracePage';
import { OrderSuccessPage } from './pages/OrderSuccessPage';
import { AdminPage } from './pages/AdminPage';
import { VendorRegisterPage } from './pages/VendorRegisterPage';
import { VendorChannelPage } from './pages/VendorChannelPage';
import { loadFromServer, resetCart } from './services/cartSync';
import { isLoggedIn } from './services/shoppingService';
import { userService } from './services/userService';
import { authService } from './services/authService';
import { chatStore } from './components/ai/chatStore';

import type { AuthTab } from './types/auth';
import type { AdminTabKey } from './components/admin/AdminSidebar';
import { isVendorSectionKey, type VendorSectionKey } from './components/vendor/vendorSections';

interface RouteInfo {
  page: 'trace' | 'landing' | 'home' | 'auth' | 'profile' | 'cart' | 'checkout' | 'order-success' | 'products' | 'product-detail' | 'admin' | 'vendor-register' | 'vendor-channel';
  productId?: number;
  traceCode?: string;
  orderId?: number;
  categoryId?: number;
  keyword?: string;
  authTab: AuthTab;
  profileTab: string;
  adminTab?: AdminTabKey;
  vendorSection?: VendorSectionKey;
}

function parseInitialRoute(): RouteInfo {
  const path = window.location.pathname.toLowerCase().replace(/\/$/, '') || '/';
  const params = new URLSearchParams(window.location.search);
  const tabParam = params.get('tab');

  if (path === '/admin' || path.startsWith('/admin/')) {
    const tab = (tabParam as AdminTabKey) || 'overview';
    return {
      page: 'admin',
      adminTab: tab,
      authTab: 'login',
      profileTab: 'personal_info',
    };
  }

  if (path === '/vendor/register') {
    return { page: 'vendor-register', authTab: 'login', profileTab: 'personal_info' };
  }

  // Kênh người bán: /vendor (Tổng quan) và /vendor/<mục>, vd /vendor/products
  if (path === '/vendor' || path.startsWith('/vendor/')) {
    const sub = path.slice('/vendor/'.length);
    return {
      page: 'vendor-channel',
      vendorSection: isVendorSectionKey(sub) ? sub : 'overview',
      authTab: 'login',
      profileTab: 'personal_info',
    };
  }

  if (path === '/login' || path === '/auth') {
    return {
      page: 'auth',
      authTab: (tabParam === 'register' ? 'register' : 'login') as AuthTab,
      profileTab: 'personal_info',
    };
  }

  if (path.startsWith('/trace')) {
    // /trace/<code> (đường dẫn trong mã QR) hoặc /trace?code=<code>
    const raw = path.startsWith('/trace/') ? decodeURIComponent(window.location.pathname.slice('/trace/'.length)).replace(/\/$/, '') : params.get('code') || '';
    return { page: 'trace', traceCode: raw, authTab: 'login', profileTab: 'personal_info' };
  }

  if (path === '/product' || (path === '/products' && params.get('id'))) {
    return {
      page: 'product-detail',
      productId: Number(params.get('id')) || 101,
      authTab: 'login',
      profileTab: 'personal_info',
    };
  }

  if (path.startsWith('/product/')) {
    const rawId = path.replace('/product/', '').replace('/', '');
    const num = Number(rawId);
    return {
      page: 'product-detail',
      productId: !isNaN(num) && num > 0 ? num : 101,
      authTab: 'login',
      profileTab: 'personal_info',
    };
  }

  if (path === '/products') {
    return {
      page: 'products',
      authTab: 'login',
      profileTab: 'personal_info',
      categoryId: Number(params.get('category')) || undefined,
      keyword: params.get('q') || params.get('keyword') || undefined,
    };
  }

  if (path === '/cart' || path === '/checkout' || path === '/order-success') {
    const orderId = Number(params.get('id'));
    return {
      page: path === '/cart' ? 'cart' : path === '/checkout' ? 'checkout' : 'order-success',
      authTab: 'login',
      profileTab: 'personal_info',
      orderId: orderId || undefined,
    };
  }

  if (path === '/home') {
    return {
      page: 'home',
      authTab: 'login',
      profileTab: 'personal_info',
    };
  }

  if (path.startsWith('/profile')) {
    let resolvedTab = tabParam || 'personal_info';
    if (path.startsWith('/profile/')) {
      const sub = path.replace('/profile/', '').replace('/', '');
      if (sub) resolvedTab = sub === 'personal-info' ? 'personal_info' : sub;
    }
    return {
      page: 'profile',
      authTab: 'login',
      profileTab: resolvedTab,
    };
  }

  // Root '/' là landing page giới thiệu; '/home' là cửa hàng
  return {
    page: 'landing',
    authTab: 'login',
    profileTab: 'personal_info',
  };
}

// Các trang chỉ dùng được khi đã đăng nhập: đăng xuất ở đây thì chuyển về trang chủ
const LOGIN_REQUIRED_PAGES: RouteInfo['page'][] = ['cart', 'checkout', 'order-success', 'profile', 'vendor-channel', 'admin'];

function App() {
  const [routeInfo, setRouteInfo] = useState<RouteInfo>(parseInitialRoute);

  // Quản lý session người dùng thống nhất toàn app:
  // Đã đăng nhập thì lấy user thật từ storage, chưa đăng nhập thì là khách (null).
  const [currentUser, setCurrentUser] = useState<{ fullName?: string; email?: string; role?: string; roles?: string[] } | null>(() => {
    const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
    const savedUserStr = localStorage.getItem('user') || sessionStorage.getItem('user');
    if (token && savedUserStr) {
      try {
        const u = JSON.parse(savedUserStr);
        return { fullName: u.fullName || u.email, email: u.email };
      } catch {
        // ignore
      }
    }
    return null;
  });

  const handleLogout = () => {
    // Thu hồi refresh token ở server rồi xóa phiên khỏi trình duyệt, và xóa lịch sử chat của người dùng này
    authService.endSession();
    chatStore.reset();
    sessionStorage.setItem('is_logged_out', 'true');
    // Hủy các thao tác giỏ đang chờ đồng bộ và xóa giỏ local
    resetCart();
    setCurrentUser(null);
    // Đang ở trang cần đăng nhập (giỏ hàng, thanh toán, tài khoản...) thì rời về trang chủ.
    // Dùng replaceState để bấm Back không quay lại trang đó.
    if (LOGIN_REQUIRED_PAGES.includes(routeInfo.page)) {
      window.history.replaceState({ page: 'home' }, '', '/home');
      setRouteInfo({ page: 'home', authTab: 'login', profileTab: 'personal_info' });
      window.scrollTo({ top: 0 });
    }
  };

  // Mở app khi đã đăng nhập: gửi nốt thao tác giỏ còn chờ rồi lấy giỏ server ghi đè bản local
  useEffect(() => {
    if (isLoggedIn()) void loadFromServer();
  }, []);

  // Sync state on browser Back / Forward (popstate)
  useEffect(() => {
    const handlePopState = () => {
      setRouteInfo(parseInitialRoute());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Đồng bộ lại currentUser từ storage mỗi khi đổi trang (điều chỉnh state ngay trong lúc render)
  const [syncedPage, setSyncedPage] = useState<RouteInfo['page'] | null>(null);
  if (syncedPage !== routeInfo.page) {
    setSyncedPage(routeInfo.page);
    const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
    const savedUserStr = localStorage.getItem('user') || sessionStorage.getItem('user');

    if (token && savedUserStr) {
      try {
        const u = JSON.parse(savedUserStr);
        const freshUser = { fullName: u.fullName || u.name || u.email, email: u.email, role: u.role, roles: u.roles };
        setCurrentUser((prev) => {
          if (
            !prev ||
            prev.fullName !== freshUser.fullName ||
            prev.email !== freshUser.email ||
            prev.role !== freshUser.role ||
            String(prev.roles) !== String(freshUser.roles)
          ) {
            return freshUser;
          }
          return prev;
        });
      } catch {
        // ignore
      }
    }
  }

  // Cập nhật profile mới nhất từ DB khi đã đăng nhập
  useEffect(() => {
    const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
    if (token) {
      userService.getMyProfile().then((profile) => {
        if (profile) {
          const profileName = profile.name || profile.email;
          const freshUser = { fullName: profileName, email: profile.email, role: profile.role, roles: profile.roles };
          setCurrentUser(freshUser);

          // Đồng bộ lại vào storage để toàn bộ các trang khác luôn đọc đúng
          try {
            const raw = localStorage.getItem('user') || sessionStorage.getItem('user');
            const prevObj = raw ? JSON.parse(raw) : {};
            const merged = { ...prevObj, fullName: profileName, name: profileName, email: profile.email, role: profile.role || prevObj.role, roles: profile.roles ?? prevObj.roles };
            if (localStorage.getItem('accessToken')) {
              localStorage.setItem('user', JSON.stringify(merged));
            } else {
              sessionStorage.setItem('user', JSON.stringify(merged));
            }
          } catch {
            // ignore
          }
        }
      }).catch(() => {
        // ignore if offline
      });
    }
  }, [routeInfo.page]);

  const handleNavigateAuth = (tab: AuthTab) => {
    sessionStorage.removeItem('is_logged_out');
    const newUrl = tab === 'register' ? '/login?tab=register' : '/login';
    window.history.pushState({ page: 'auth', authTab: tab }, '', newUrl);
    setRouteInfo({ page: 'auth', authTab: tab, profileTab: 'personal_info' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateHome = () => {
    window.history.pushState({ page: 'home' }, '', '/home');
    setRouteInfo({ page: 'home', authTab: 'login', profileTab: 'personal_info' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateProfile = (tab: string = 'personal_info') => {
    window.history.pushState({ page: 'profile', tab }, '', `/profile?tab=${tab}`);
    setRouteInfo({ page: 'profile', authTab: 'login', profileTab: tab });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateVendorRegister = () => {
    window.history.pushState({ page: 'vendor-register' }, '', '/vendor/register');
    setRouteInfo({ page: 'vendor-register', authTab: 'login', profileTab: 'personal_info' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateProductDetail = (productId: number) => {
    window.history.pushState({ page: 'product-detail', productId }, '', `/product?id=${productId}`);
    setRouteInfo({ page: 'product-detail', productId, authTab: 'login', profileTab: 'personal_info' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateTrace = (code: string) => {
    window.history.pushState({ page: 'trace', code }, '', `/trace/${encodeURIComponent(code)}`);
    setRouteInfo({ page: 'trace', traceCode: code, authTab: 'login', profileTab: 'personal_info' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateProducts = (categoryId?: number, keyword?: string) => {
    const params = new URLSearchParams();
    if (categoryId && categoryId !== 0) {
      params.set('category', String(categoryId));
    }
    if (keyword && keyword.trim()) {
      params.set('q', keyword.trim());
    }
    const queryStr = params.toString();
    const url = queryStr ? `/products?${queryStr}` : '/products';
    window.history.pushState({ page: 'products', categoryId, keyword }, '', url);
    setRouteInfo({
      page: 'products',
      authTab: 'login',
      profileTab: 'personal_info',
      categoryId: categoryId || undefined,
      keyword: keyword?.trim() || undefined,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const go = (page: RouteInfo['page'], url: string, orderId?: number, categoryId?: number) => {
    window.history.pushState({ page }, '', url);
    setRouteInfo({ page, authTab: 'login', profileTab: 'personal_info', orderId, categoryId });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (routeInfo.page === 'admin') {
    return (
      <AdminPage
        onNavigateHome={handleNavigateHome}
        initialTab={routeInfo.adminTab || 'overview'}
      />
    );
  }

  if (routeInfo.page === 'vendor-register') {
    return (
      <VendorRegisterPage
        onNavigateHome={handleNavigateHome}
        onNavigateAuth={(tab) => handleNavigateAuth(tab || 'login')}
        onNavigateProfile={(tab) => handleNavigateProfile(tab || 'personal_info')}
        onNavigateCart={() => go('cart', '/cart')}
        onNavigateProducts={handleNavigateProducts}
        currentUser={currentUser}
        onLogout={handleLogout}
      />
    );
  }

  if (routeInfo.page === 'vendor-channel') {
    return (
      <VendorChannelPage
        section={routeInfo.vendorSection}
        onNavigateSection={(section) => {
          const path = section === 'overview' ? '/vendor' : `/vendor/${section}`;
          window.history.pushState({ page: 'vendor-channel' }, '', path);
          setRouteInfo({ page: 'vendor-channel', vendorSection: section, authTab: 'login', profileTab: 'personal_info' });
          window.scrollTo({ top: 0 });
        }}
        onNavigateHome={handleNavigateHome}
        onNavigateAuth={(tab) => handleNavigateAuth(tab || 'login')}
        onNavigateProfile={(tab) => handleNavigateProfile(tab || 'personal_info')}
        onNavigateCart={() => go('cart', '/cart')}
        onNavigateProducts={handleNavigateProducts}
        onNavigateVendorRegister={handleNavigateVendorRegister}
        currentUser={currentUser}
        onLogout={handleLogout}
      />
    );
  }

  if (routeInfo.page === 'landing') {
    return (
      <LandingPage
        onEnterShop={handleNavigateHome}
        onNavigateAuth={handleNavigateAuth}
      />
    );
  }

  if (routeInfo.page === 'trace') {
    return (
      <TracePage
        code={routeInfo.traceCode || ''}
        onNavigateHome={handleNavigateHome}
        onNavigateProductDetail={handleNavigateProductDetail}
        onNavigateAuth={(tab) => handleNavigateAuth(tab || 'login')}
        onNavigateProfile={(tab) => handleNavigateProfile(tab || 'personal_info')}
        onNavigateCart={() => go('cart', '/cart')}
        onNavigateProducts={handleNavigateProducts}
        currentUser={currentUser}
        onLogout={handleLogout}
      />
    );
  }

  if (routeInfo.page === 'product-detail') {
    return (
      <ProductDetailPage
        key={routeInfo.productId}
        productId={routeInfo.productId || 101}
        onNavigateHome={handleNavigateHome}
        onNavigateCart={() => go('cart', '/cart')}
        onNavigateAuth={(tab) => handleNavigateAuth(tab || 'login')}
        onNavigateProfile={(tab) => handleNavigateProfile(tab || 'personal_info')}
        onNavigateProducts={handleNavigateProducts}
        onNavigateProductDetail={handleNavigateProductDetail}
        onNavigateTrace={handleNavigateTrace}
        onNavigateCheckout={() => go('checkout', '/checkout')}
      />
    );
  }

  if (routeInfo.page === 'products') {
    return (
      <ProductListPage
        categoryId={routeInfo.categoryId}
        initialKeyword={routeInfo.keyword}
        onSelectCategory={(id) => handleNavigateProducts(id, routeInfo.keyword)}
        onNavigateProducts={handleNavigateProducts}
        onNavigateHome={handleNavigateHome}
        onNavigateCart={() => go('cart', '/cart')}
        onNavigateAuth={(tab) => handleNavigateAuth(tab || 'login')}
        onNavigateProfile={(tab) => handleNavigateProfile(tab || 'personal_info')}
        onNavigateProductDetail={handleNavigateProductDetail}
      />
    );
  }

  if (routeInfo.page === 'cart') {
    return (
      <CartPage
        onNavigateHome={handleNavigateHome}
        onNavigateAuth={(tab) => handleNavigateAuth(tab || 'login')}
        onNavigateCheckout={() => go('checkout', '/checkout')}
        onNavigateProfile={(tab) => handleNavigateProfile(tab || 'personal_info')}
        onNavigateProducts={handleNavigateProducts}
        currentUser={currentUser}
        onLogout={handleLogout}
      />
    );
  }

  if (routeInfo.page === 'checkout') {
    return (
      <CheckoutPage
        onNavigateHome={handleNavigateHome}
        onNavigateCart={() => go('cart', '/cart')}
        onNavigateAuth={(tab) => handleNavigateAuth(tab || 'login')}
        onNavigateProfile={(tab) => handleNavigateProfile(tab || 'personal_info')}
        onNavigateProducts={handleNavigateProducts}
        onNavigateProfileAddress={() => handleNavigateProfile('addresses')}
        onOrderCreated={(order) => go('order-success', `/order-success?id=${order.id}`, order.id)}
        currentUser={currentUser}
        onLogout={handleLogout}
      />
    );
  }

  if (routeInfo.page === 'order-success' && routeInfo.orderId) {
    return (
      <OrderSuccessPage
        orderId={routeInfo.orderId}
        onNavigateHome={handleNavigateHome}
        onNavigateOrders={() => handleNavigateProfile('orders')}
      />
    );
  }

  if (routeInfo.page === 'auth') {
    return (
      <LoginPage
        initialTab={routeInfo.authTab}
        onNavigateHome={handleNavigateHome}
        onLoginSuccess={(user) => {
          setCurrentUser(user);
          // Tải giỏ server về ngay để số trên header đúng
          void loadFromServer();
        }}
      />
    );
  }

  if (routeInfo.page === 'profile') {
    return (
      <ProfilePage
        initialTab={routeInfo.profileTab}
        onNavigateHome={handleNavigateHome}
        onNavigateAuth={(tab) => handleNavigateAuth(tab || 'login')}
        onNavigateProfile={(tab) => handleNavigateProfile(tab || 'personal_info')}
        onNavigateCart={() => go('cart', '/cart')}
        onNavigateProducts={handleNavigateProducts}
        currentUser={currentUser}
        onLogout={handleLogout}
        onNavigateVendorRegister={handleNavigateVendorRegister}
        onPayOrder={(orderId) => go('order-success', `/order-success?id=${orderId}`, orderId)}
        onTabChange={(tab) => {
          setRouteInfo((prev) => ({ ...prev, profileTab: tab }));
        }}
      />
    );
  }

  return (
    <HomePage
      onNavigateAuth={handleNavigateAuth}
      onNavigateProfile={(tab?: string) => handleNavigateProfile(tab || 'personal_info')}
      onNavigateCart={() => go('cart', '/cart')}
      onExploreCategory={(id) => handleNavigateProducts(id, undefined)}
      onNavigateProducts={handleNavigateProducts}
      onNavigateProductDetail={handleNavigateProductDetail}
      onNavigateTrace={handleNavigateTrace}
    />
  );
}

export default App;
