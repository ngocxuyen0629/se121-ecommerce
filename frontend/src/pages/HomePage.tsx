import { useState, useEffect, type FC } from 'react';
import { HomeHeader } from '../components/home/HomeHeader';
import { HeroSection } from '../components/home/HeroSection';
import { AiChatWidget } from '../components/ai/AiChatWidget';
import { RecommendedProducts } from '../components/ai/RecommendedProducts';
import { CategoryList } from '../components/home/CategoryList';
import { SeasonalProducts } from '../components/home/SeasonalProducts';
import { TraceabilitySection } from '../components/home/TraceabilitySection';
import { FlashDeals } from '../components/home/FlashDeals';
import { FarmerStories } from '../components/home/FarmerStories';
import { HomeFooter } from '../components/home/HomeFooter';
import { CheckCircle2 } from 'lucide-react';
import { userService } from '../services/userService';
import { shoppingService, isLoggedIn } from '../services/shoppingService';
import {
  getStoredCartCount,
  subscribeCartCount,
  addStoredCartItem,
  saveStoredCartItems,
  clearStoredCartItems,
} from '../services/cartStorage';
import { consumePendingSection } from '../utils/scrollToSection';
import './HomePage.css';

interface HomePageProps {
  onNavigateAuth: (tab: 'login' | 'register') => void;
  onNavigateProfile?: (tab?: string) => void;
  onNavigateCart?: () => void;
  onExploreCategory?: (categoryId: number) => void;
  onNavigateProducts?: (categoryId?: number, keyword?: string) => void;
  onNavigateProductDetail?: (productId: number) => void;
  onNavigateTrace?: (code: string) => void;
}

interface UserSession {
  fullName?: string;
  email?: string;
  role?: string;
  roles?: string[];
}

export const HomePage: FC<HomePageProps> = ({
  onNavigateAuth,
  onNavigateProfile,
  onNavigateCart,
  onExploreCategory,
  onNavigateProducts,
  onNavigateProductDetail,
  onNavigateTrace,
}) => {
  const [currentUser, setCurrentUser] = useState<UserSession | null>(() => {
    const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
    const savedUserStr = localStorage.getItem('user') || sessionStorage.getItem('user');

    if (!token || !savedUserStr) {
      return null;
    }

    try {
      return JSON.parse(savedUserStr);
    } catch {
      return null;
    }
  });
  const [cartCount, setCartCount] = useState<number>(() => getStoredCartCount());
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
    if (!token) return;

    // Refresh profile in background if logged in
    userService.getMyProfile().then((profile) => {
      if (profile) {
        const profileName = profile.name || profile.email;
        setCurrentUser((prev) => ({
          ...prev,
          fullName: profileName,
          email: profile.email || prev?.email,
          role: profile.role || prev?.role,
          roles: profile.roles ?? prev?.roles,
        }));
        try {
          const raw = localStorage.getItem('user') || sessionStorage.getItem('user');
          const prevObj = raw ? JSON.parse(raw) : {};
          const merged = { ...prevObj, fullName: profileName, name: profileName, email: profile.email || prevObj.email, role: profile.role || prevObj.role, roles: profile.roles ?? prevObj.roles };
          if (localStorage.getItem('accessToken')) {
            localStorage.setItem('user', JSON.stringify(merged));
          } else {
            sessionStorage.setItem('user', JSON.stringify(merged));
          }
        } catch {}
      }
    }).catch(() => {
      // Ignored if offline or session expired
    });
  }, []);

  // Lắng nghe thay đổi số lượng giỏ hàng thời gian thực
  useEffect(() => {
    const unsubscribe = subscribeCartCount((count) => {
      setCartCount(count);
    });

    if (isLoggedIn()) {
      shoppingService
        .getCart()
        .then((c) => {
          if (c && c.items && c.items.length > 0) {
            saveStoredCartItems(c.items);
          }
        })
        .catch(() => { });
    }

    return unsubscribe;
  }, []);

  // Đến từ tab điều hướng ở trang khác: cuộn tới section đã chọn
  useEffect(() => consumePendingSection(), []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  const handleLogout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    sessionStorage.removeItem('accessToken');
    sessionStorage.removeItem('refreshToken');
    sessionStorage.removeItem('user');
    setCurrentUser(null);
    clearStoredCartItems();
    showToast('Đã đăng xuất thành công!');
  };

  const handleAddToCart = async (productName: string, productId?: number, imageUrl?: string, price?: number, unit?: string) => {
    if (!isLoggedIn()) {
      onNavigateAuth('login');
      return;
    }

    try {
      const id = productId ?? (await shoppingService.findProductIdByName(productName)) ?? Date.now();
      addStoredCartItem(
        {
          id,
          name: productName,
          price: price ?? 35000,
          imageUrl: imageUrl,
          unit: unit ?? 'Hộp / Túi',
        },
        1,
      );

      if (productId) {
        shoppingService.addToCart(productId, 1).catch(() => { });
      }
      showToast(`Đã thêm "${productName}" vào giỏ hàng!`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Không thể thêm vào giỏ hàng');
    }
  };

  return (
    <div className="home-page">
      {/* Toast popup */}
      {toastMessage && (
        <div className="home-toast" role="status">
          <CheckCircle2 size={18} className="home-toast__icon" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <HomeHeader
        onNavigateAuth={onNavigateAuth}
        onNavigateHome={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onNavigateProfile={onNavigateProfile}
        currentUser={currentUser}
        onLogout={handleLogout}
        cartCount={cartCount}
        onNavigateCart={onNavigateCart}
        onNavigateProducts={(catId, keyword) => {
          if (onNavigateProducts) {
            onNavigateProducts(catId, keyword);
          } else {
            onExploreCategory?.(catId ?? 0);
          }
        }}
      />

      {/* Main Content Sections */}
      <main className="home-page__main">
        <HeroSection />
        <CategoryList onExplore={onExploreCategory} />
        <SeasonalProducts
          onAddToCart={handleAddToCart}
          onSelectProduct={onNavigateProductDetail}
        />
        <RecommendedProducts
          onAddToCart={handleAddToCart}
          onSelectProduct={onNavigateProductDetail}
        />
        <TraceabilitySection onLookup={onNavigateTrace} />
        <FlashDeals onAddToCart={handleAddToCart} />
        <FarmerStories />
      </main>

      {/* Footer */}
      <HomeFooter />

      {/* Trợ lý AI cố định góc dưới bên phải */}
      <AiChatWidget onSelectProduct={onNavigateProductDetail} />
    </div>
  );
};
export default HomePage;
