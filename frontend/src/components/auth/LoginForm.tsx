import { useState, type FC, type FormEvent } from 'react';
import { User, Lock, Eye, EyeOff, ArrowRight, Check } from 'lucide-react';
import { SocialLogin } from './SocialLogin';
import { TrustBadges } from './TrustBadges';
import type { AuthTab, LoginFormData } from '../../types/auth';
import './LoginForm.css';

interface LoginFormProps {
  activeTab: AuthTab;
  onTabChange: (tab: AuthTab) => void;
  onSubmit?: (data: LoginFormData) => void;
  onForgotPassword?: () => void;
  onGoogleLogin?: () => void;
}

export const LoginForm: FC<LoginFormProps> = ({
  activeTab,
  onTabChange,
  onSubmit,
  onForgotPassword,
  onGoogleLogin,
}) => {
  const [formData, setFormData] = useState<LoginFormData>({
    identifier: '',
    password: '',
    rememberMe: true,
  });

  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!formData.identifier.trim()) {
      setErrorMessage('Vui lòng nhập số điện thoại hoặc email.');
      return;
    }
    if (!formData.password) {
      setErrorMessage('Vui lòng nhập mật khẩu.');
      return;
    }

    setIsSubmitting(true);
    if (onSubmit) {
      onSubmit(formData);
    }
    setTimeout(() => {
      setIsSubmitting(false);
    }, 1000);
  };

  return (
    <div className="login-form-container">
      {/* Top Tabs */}
      <div className="auth-tabs">
        <button
          type="button"
          className={`auth-tabs__btn ${activeTab === 'login' ? 'auth-tabs__btn--active' : ''}`}
          onClick={() => onTabChange('login')}
        >
          <span>Đăng nhập</span>
          {activeTab === 'login' && <div className="auth-tabs__indicator" />}
        </button>

        <button
          type="button"
          className={`auth-tabs__btn ${activeTab === 'register' ? 'auth-tabs__btn--active' : ''}`}
          onClick={() => onTabChange('register')}
        >
          <span>Đăng ký tài khoản</span>
          <span className="auth-tabs__badge">+50K</span>
          {activeTab === 'register' && <div className="auth-tabs__indicator" />}
        </button>
      </div>

      {/* Greetings */}
      <div className="auth-heading">
        <h2 className="auth-heading__title">Chào mừng trở lại!</h2>
        <p className="auth-heading__subtitle">
          Đăng nhập để theo dõi đơn hàng tươi và ưu đãi thành viên.
        </p>
      </div>

      {/* Error alert if any */}
      {errorMessage && (
        <div className="auth-alert auth-alert--error" role="alert">
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Main Login Form */}
      <form onSubmit={handleSubmit} className="auth-form" noValidate>
        {/* Identifier Input */}
        <div className="form-group">
          <label htmlFor="login-identifier" className="form-label">
            Số điện thoại hoặc Email
          </label>
          <div className="form-input-wrapper">
            <span className="form-input-icon">
              <User size={18} />
            </span>
            <input
              id="login-identifier"
              type="text"
              name="identifier"
              className="form-input"
              placeholder="Ví dụ: 0912 345 678 hoặc ban@gmail.com"
              value={formData.identifier}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, identifier: e.target.value }))
              }
              autoComplete="username"
            />
          </div>
        </div>

        {/* Password Input */}
        <div className="form-group">
          <div className="form-label-row">
            <label htmlFor="login-password" className="form-label">
              Mật khẩu
            </label>
            <button
              type="button"
              onClick={onForgotPassword}
              className="form-forgot-link"
            >
              Quên mật khẩu?
            </button>
          </div>
          <div className="form-input-wrapper">
            <span className="form-input-icon">
              <Lock size={18} />
            </span>
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              name="password"
              className="form-input form-input--password"
              placeholder="••••••••"
              value={formData.password}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, password: e.target.value }))
              }
              autoComplete="current-password"
            />
            <button
              type="button"
              className="form-password-toggle"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        {/* Remember Me Checkbox */}
        <div className="form-remember">
          <label className="checkbox-custom">
            <input
              type="checkbox"
              checked={formData.rememberMe}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, rememberMe: e.target.checked }))
              }
              className="checkbox-custom__input"
            />
            <span className="checkbox-custom__box">
              {formData.rememberMe && <Check size={13} strokeWidth={3} />}
            </span>
            <span className="checkbox-custom__label">
              Duy trì đăng nhập trên thiết bị này
            </span>
          </label>
        </div>

        {/* Primary Action Button */}
        <button
          type="submit"
          className="auth-submit-btn"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <span>Đang xác thực...</span>
          ) : (
            <>
              <span>Đăng nhập ngay</span>
              <ArrowRight size={18} className="auth-submit-btn__icon" />
            </>
          )}
        </button>
      </form>

      {/* Social Login - Google Only (per user requirements) */}
      <SocialLogin onGoogleLogin={onGoogleLogin} isLoading={isSubmitting} />

      {/* Trust & Guarantee Badges */}
      <TrustBadges />
    </div>
  );
};
