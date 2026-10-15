import { useState, useEffect, type FC } from 'react';
import { HomeHeader } from '../components/home/HomeHeader';
import { HeroSection } from '../components/home/HeroSection';
import { AiChatWidget } from '../components/home/AiChatWidget';
import { CategoryList } from '../components/home/CategoryList';
import { SeasonalProducts } from '../components/home/SeasonalProducts';
import { TraceabilitySection } from '../components/home/TraceabilitySection';
import { FlashDeals } from '../components/home/FlashDeals';
import { FarmerStories } from '../components/home/FarmerStories';
import { HomeFooter } from '../components/home/HomeFooter';
import { CheckCircle2 } from 'lucide-react';
import { userService } from '../services/userService';
import { shoppingService, isLoggedIn } from '../services/shoppingService';
import './HomePage.css';

interface HomePageProps {
  onNavigateAuth: (tab: 'login' | 'register') => void;
  onNavigateProfile?: (tab?: string) => void;
  onNavigateCart?: () => void;
  onExploreCategory?: (categoryId: number) => void;
  onNavigateProductDetail?: (productId: number) => void;
}

interface UserSession {
  fullName?: string;
  email?: string;
  role?: string;
}

export const HomePage: FC<HomePageProps> = ({
  onNavigateAuth,
  onNavigateProfile,
  onNavigateCart,
  onExploreCategory,
  onNavigateProductDetail,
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
  const [cartCount, setCartCount] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
    if (!token) return;

    // Refresh profile in background if logged in
    userService.getMyProfile().then((profile) => {
      if (profile) {
        setCurrentUser((prev) => ({
          ...prev,
          fullName: profile.name || prev?.fullName,
          email: profile.email || prev?.email,
        }));
      }
    }).catch(() => {
      // Ignored if offline or session expired
    });
  }, []);

  useEffect(() => {
    if (!isLoggedIn()) return;
    shoppingService.getCart().then((c) => setCartCount(c.totalItems)).catch(() => setCartCount(0));
  }, []);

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
    showToast('Đã đăng xuất thành công!');
  };

  const handleAddToCart = async (productName: string, productId?: number) => {
    if (!isLoggedIn()) {
      showToast('Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng!');
      onNavigateAuth('login');
      return;
    }
    try {
      // Các khối khuyến mãi chỉ có tên: tra sản phẩm thật theo tên trước khi thêm
      const id = productId ?? (await shoppingService.findProductIdByName(productName));
      if (!id) {
        showToast('Sản phẩm này hiện chưa mở bán.');
        return;
      }
      const cart = await shoppingService.addToCart(id, 1);
      setCartCount(cart.totalItems);
      showToast(`Đã thêm "${productName}" vào giỏ hàng!`);
    } catch (e) {
      // Phiên hết hạn hẳn (không làm mới được): đưa về trang đăng nhập
      if (!isLoggedIn()) {
        showToast('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại!');
        onNavigateAuth('login');
        return;
      }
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
        onNavigateProducts={(catId) => onExploreCategory?.(catId ?? 0)}
      />

      {/* Main Content Sections */}
      <main className="home-page__main">
        <HeroSection />
        <CategoryList onExplore={onExploreCategory} />
        <SeasonalProducts
          onAddToCart={handleAddToCart}
          onSelectProduct={onNavigateProductDetail}
        />
        <TraceabilitySection />
        <FlashDeals onAddToCart={handleAddToCart} />
        <FarmerStories />
      </main>

      {/* Footer */}
      <HomeFooter />

      {/* Trợ lý AI cố định góc dưới bên phải */}
      <AiChatWidget />
    </div>
  );
};
export default HomePage;
