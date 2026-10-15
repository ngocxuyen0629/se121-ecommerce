import { useState, useEffect } from 'react';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { ProductListPage } from './pages/ProductListPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrderSuccessPage } from './pages/OrderSuccessPage';
import type { AuthTab } from './types/auth';

interface RouteInfo {
  page: 'home' | 'auth' | 'profile' | 'cart' | 'checkout' | 'order-success' | 'products' | 'product-detail';
  productId?: number;
  orderId?: number;
  categoryId?: number;
  authTab: AuthTab;
  profileTab: string;
}

function parseInitialRoute(): RouteInfo {
  const path = window.location.pathname.toLowerCase().replace(/\/$/, '') || '/';
  const params = new URLSearchParams(window.location.search);
  const tabParam = params.get('tab');

  if (path === '/login' || path === '/auth') {
    return {
      page: 'auth',
      authTab: (tabParam === 'register' ? 'register' : 'login') as AuthTab,
      profileTab: 'personal_info',
    };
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

  // Root '/' and '/home' load HomePage
  return {
    page: 'home',
    authTab: 'login',
    profileTab: 'personal_info',
  };
}

function App() {
  const [routeInfo, setRouteInfo] = useState<RouteInfo>(parseInitialRoute);

  // Sync state on browser Back / Forward (popstate)
  useEffect(() => {
    const handlePopState = () => {
      setRouteInfo(parseInitialRoute());
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleNavigateAuth = (tab: AuthTab) => {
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

  const handleNavigateProductDetail = (productId: number) => {
    window.history.pushState({ page: 'product-detail', productId }, '', `/product?id=${productId}`);
    setRouteInfo({ page: 'product-detail', productId, authTab: 'login', profileTab: 'personal_info' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const go = (page: RouteInfo['page'], url: string, orderId?: number, categoryId?: number) => {
    window.history.pushState({ page }, '', url);
    setRouteInfo({ page, authTab: 'login', profileTab: 'personal_info', orderId, categoryId });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (routeInfo.page === 'product-detail') {
    return (
      <ProductDetailPage
        productId={routeInfo.productId || 101}
        onNavigateHome={handleNavigateHome}
        onNavigateCart={() => go('cart', '/cart')}
        onNavigateAuth={(tab) => handleNavigateAuth(tab || 'login')}
        onNavigateProfile={(tab) => handleNavigateProfile(tab || 'personal_info')}
        onNavigateProducts={(catId) => go('products', catId ? `/products?category=${catId}` : '/products', undefined, catId)}
        onNavigateProductDetail={handleNavigateProductDetail}
        onNavigateCheckout={() => go('checkout', '/checkout')}
      />
    );
  }

  if (routeInfo.page === 'products') {
    return (
      <ProductListPage
        categoryId={routeInfo.categoryId}
        onSelectCategory={(id) => go('products', id ? `/products?category=${id}` : '/products', undefined, id)}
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
        onNavigateAuth={() => handleNavigateAuth('login')}
        onNavigateCheckout={() => go('checkout', '/checkout')}
      />
    );
  }

  if (routeInfo.page === 'checkout') {
    return (
      <CheckoutPage
        onNavigateCart={() => go('cart', '/cart')}
        onNavigateAuth={() => handleNavigateAuth('login')}
        onNavigateProfileAddress={() => handleNavigateProfile('addresses')}
        onOrderCreated={(order) => go('order-success', `/order-success?id=${order.id}`, order.id)}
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
      />
    );
  }

  if (routeInfo.page === 'profile') {
    return (
      <ProfilePage
        initialTab={routeInfo.profileTab}
        onNavigateHome={handleNavigateHome}
        onNavigateAuth={() => handleNavigateAuth('login')}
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
      onExploreCategory={(id) => go('products', `/products?category=${id}`, undefined, id)}
      onNavigateProductDetail={handleNavigateProductDetail}
    />
  );
}

export default App;
