import { useState, useEffect, type FC } from 'react';
import { HomeHeader } from '../components/home/HomeHeader';
import { HeroSection } from '../components/home/HeroSection';
import { CategoryList } from '../components/home/CategoryList';
import { SeasonalProducts } from '../components/home/SeasonalProducts';
import { TraceabilitySection } from '../components/home/TraceabilitySection';
import { FlashDeals } from '../components/home/FlashDeals';
import { FarmerStories } from '../components/home/FarmerStories';
import { HomeFooter } from '../components/home/HomeFooter';
import { CheckCircle2 } from 'lucide-react';
import { userService } from '../services/userService';
import './HomePage.css';

interface HomePageProps {
  onNavigateAuth: (tab: 'login' | 'register') => void;
  onNavigateProfile?: (tab?: string) => void;
}

interface UserSession {
  fullName?: string;
  email?: string;
  role?: string;
}

export const HomePage: FC<HomePageProps> = ({ onNavigateAuth, onNavigateProfile }) => {
  const [currentUser, setCurrentUser] = useState<UserSession | null>(null);
  const [cartCount, setCartCount] = useState(2);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    // Read saved user session from localStorage or sessionStorage
    const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
    const savedUserStr = localStorage.getItem('user') || sessionStorage.getItem('user');

    if (!token) {
      setCurrentUser(null);
      return;
    }

    if (savedUserStr) {
      try {
        const parsed = JSON.parse(savedUserStr);
        setCurrentUser(parsed);
      } catch {
        setCurrentUser(null);
      }
    }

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

  const handleAddToCart = (productName: string) => {
    if (!currentUser) {
      showToast('Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng!');
      onNavigateAuth('login');
      return;
    }
    setCartCount((prev) => prev + 1);
    showToast(`Đã thêm "${productName}" vào giỏ hàng!`);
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
      />

      {/* Main Content Sections */}
      <main className="home-page__main">
        <HeroSection />
        <CategoryList />
        <SeasonalProducts onAddToCart={handleAddToCart} />
        <TraceabilitySection />
        <FlashDeals onAddToCart={handleAddToCart} />
        <FarmerStories />
      </main>

      {/* Footer */}
      <HomeFooter />
    </div>
  );
};
export default HomePage;
