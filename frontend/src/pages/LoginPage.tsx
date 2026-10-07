import { useState, type FC } from 'react';
import { AuthNavbar } from '../components/layout/AuthNavbar';
import { AuthFooter } from '../components/layout/AuthFooter';
import { LeftHeroBanner } from '../components/auth/LeftHeroBanner';
import { LoginForm } from '../components/auth/LoginForm';
import { RegisterForm } from '../components/auth/RegisterForm';
import type { AuthTab, LoginFormData, RegisterFormData } from '../types/auth';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import './LoginPage.css';

export const LoginPage: FC = () => {
  const [activeTab, setActiveTab] = useState<AuthTab>('login');
  const [toast, setToast] = useState<{ type: 'success' | 'info'; message: string } | null>(null);

  const showToast = (message: string, type: 'success' | 'info' = 'success') => {
    setToast({ type, message });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  const handleLoginSubmit = (data: LoginFormData) => {
    showToast(`Đăng nhập thành công với tài khoản: ${data.identifier}!`);
  };

  const handleRegisterSubmit = (data: RegisterFormData) => {
    showToast(`Chúc mừng ${data.fullName}! Đăng ký thành công, voucher 50.000đ đã được thêm vào ví.`);
    setTimeout(() => {
      setActiveTab('login');
    }, 1500);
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
      <AuthNavbar onBackToHome={() => showToast('Chuyển hướng về trang chủ...', 'info')} />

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
