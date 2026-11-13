import { useState, type FC } from 'react';
import { AuthNavbar } from '../components/layout/AuthNavbar';
import { AuthFooter } from '../components/layout/AuthFooter';
import { authService } from '../services/authService';
import { LeftHeroBanner } from '../components/auth/LeftHeroBanner';
import { LoginForm } from '../components/auth/LoginForm';
import { RegisterForm } from '../components/auth/RegisterForm';
import type { AuthTab, LoginFormData, RegisterFormData } from '../types/auth';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import './LoginPage.css';

interface LoginPageProps {
  initialTab?: AuthTab;
  onNavigateHome?: () => void;
  onLoginSuccess?: (user: { fullName?: string; email?: string }) => void;
}

export const LoginPage: FC<LoginPageProps> = ({ initialTab = 'login', onNavigateHome, onLoginSuccess }) => {
  const [activeTab, setActiveTab] = useState<AuthTab>(initialTab);
  const [toast, setToast] = useState<{ type: 'success' | 'info'; message: string } | null>(null);

  const showToast = (message: string, type: 'success' | 'info' = 'success') => {
    setToast({ type, message });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  const handleLoginSubmit = async (data: LoginFormData) => {
    try {
      const res = await authService.login({
        email: data.identifier, // BE hiện tại nhận email
        password: data.password,
      });
      // 1. Lưu token vào localStorage / sessionStorage
      if (data.rememberMe) {
        localStorage.setItem('accessToken', res.data.accessToken);
        localStorage.setItem('user', JSON.stringify(res.data));
      } else {
        sessionStorage.setItem('accessToken', res.data.accessToken);
        sessionStorage.setItem('user', JSON.stringify(res.data));
      }
      showToast(`Chào mừng ${res.data.fullName || res.data.email} trở lại!`, 'success');
      // 2. Cập nhật state người dùng trong App ngay lập tức
      if (onLoginSuccess) {
        onLoginSuccess({ fullName: res.data.fullName, email: res.data.email });
      }
      // 3. Chuyển hướng sang trang chủ sau 1s
      setTimeout(() => {
        if (onNavigateHome) {
          onNavigateHome();
        } else {
          window.location.href = '/';
        }
      }, 1000);
    } catch (error: unknown) {
      showToast((error instanceof Error && error.message) || 'Đăng nhập thất bại. Vui lòng kiểm tra lại!', 'info');
    }
  };




  const handleRegisterSubmit = async (data: RegisterFormData) => {
    try {
      const res = await authService.register({
        fullName: data.fullName,
        email: data.identifier, // BE nhận email
        password: data.password,
        role: 'CUSTOMER',
      });

      showToast(`Chúc mừng ${res.data.fullName || data.fullName}! Đăng ký thành công. Đang chuyển sang đăng nhập...`, 'success');
      setTimeout(() => {
        setActiveTab('login');
      }, 1500);
    } catch (error: unknown) {
      showToast((error instanceof Error && error.message) || 'Đăng ký thất bại. Vui lòng kiểm tra lại!', 'info');
    }
  };

  const handleGoogleLogin = () => {
    showToast('Đang kết nối xác thực Google...', 'info');
  };

  const handleForgotPassword = () => {
    showToast('Vui lòng nhập Email/SĐT để nhận hướng dẫn khôi phục mật khẩu.', 'info');
  };

  return (
    <div className="auth-page">
      {/* Top Navbar */}
      <AuthNavbar onBackToHome={onNavigateHome ? onNavigateHome : () => showToast('Chuyển hướng về trang chủ...', 'info')} />

      {/* Main Center Content */}
      <main className="auth-page__main">
        {/* Toast Notification */}
        {toast && (
          <div className={`auth-toast auth-toast--${toast.type}`} role="status">
            {toast.type === 'success' ? (
              <CheckCircle2 size={18} className="auth-toast__icon" />
            ) : (
              <AlertCircle size={18} className="auth-toast__icon" />
            )}
            <span>{toast.message}</span>
          </div>
        )}

        {/* 2-Column Auth Card */}
        <div className="auth-card">
          {/* Left Column: Farm Branding & Value Props */}
          <section className="auth-card__left" aria-label="Thông tin giới thiệu Nông Sản Việt">
            <LeftHeroBanner />
          </section>

          {/* Right Column: Interactive Form */}
          <section className="auth-card__right" aria-label="Khu vực đăng nhập">
            {activeTab === 'login' ? (
              <LoginForm
                activeTab={activeTab}
                onTabChange={setActiveTab}
                onSubmit={handleLoginSubmit}
                onForgotPassword={handleForgotPassword}
                onGoogleLogin={handleGoogleLogin}
              />
            ) : (
              <RegisterForm
                activeTab={activeTab}
                onTabChange={setActiveTab}
                onSubmit={handleRegisterSubmit}
                onGoogleLogin={handleGoogleLogin}
              />
            )}
          </section>
        </div>
      </main>

      {/* Footer */}
      <AuthFooter />
    </div>
  );
};
export default LoginPage;
