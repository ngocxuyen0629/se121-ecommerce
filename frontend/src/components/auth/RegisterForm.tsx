import { useState, type FC, type FormEvent } from 'react';
import { User, Lock, Eye, EyeOff, ArrowRight, Gift, Check } from 'lucide-react';
import { SocialLogin } from './SocialLogin';
import { TrustBadges } from './TrustBadges';
import type { AuthTab, RegisterFormData } from '../../types/auth';
import './RegisterForm.css';

interface RegisterFormProps {
  activeTab: AuthTab;
  onTabChange: (tab: AuthTab) => void;
  onSubmit?: (data: RegisterFormData) => void;
  onGoogleLogin?: () => void;
}

export const RegisterForm: FC<RegisterFormProps> = ({
  activeTab,
  onTabChange,
  onSubmit,
  onGoogleLogin,
}) => {
  const [formData, setFormData] = useState<RegisterFormData>({
    fullName: '',
    identifier: '',
    password: '',
    referralCode: '',
    agreeTerms: true,
  });

  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!formData.fullName.trim()) {
      setErrorMessage('Vui lòng nhập họ và tên của bạn.');
      return;
    }
    if (!formData.identifier.trim()) {
      setErrorMessage('Vui lòng nhập số điện thoại hoặc email.');
      return;
    }
    if (!formData.password || formData.password.length < 6) {
      setErrorMessage('Mật khẩu cần tối thiểu 6 ký tự.');
      return;
    }
    if (!formData.agreeTerms) {
      setErrorMessage('Vui lòng đồng ý với điều khoản sử dụng.');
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
    <div className="register-form-container">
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

      {/* Bonus Callout */}
      <div className="register-bonus-banner">
        <Gift size={18} className="register-bonus-banner__icon" />
        <span>Tặng ngay <strong>Voucher 50.000đ</strong> cho thành viên mới!</span>
      </div>

      {/* Headings */}
      <div className="auth-heading">
        <h2 className="auth-heading__title">Tạo tài khoản mới</h2>
        <p className="auth-heading__subtitle">
          Nhận ngay ưu đãi độc quyền nông sản chuẩn sạch và giao tận nhà.
        </p>
      </div>

      {/* Error alert */}
      {errorMessage && (
        <div className="auth-alert auth-alert--error" role="alert">
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="auth-form" noValidate>
        {/* Full Name */}
        <div className="form-group">
          <label htmlFor="register-name" className="form-label">
            Họ và tên
          </label>
          <div className="form-input-wrapper">
            <span className="form-input-icon">
              <User size={18} />
            </span>
            <input
              id="register-name"
              type="text"
              name="fullName"
              className="form-input"
              placeholder="Nguyễn Văn A"
              value={formData.fullName}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, fullName: e.target.value }))
              }
            />
          </div>
        </div>

        {/* Identifier */}
        <div className="form-group">
          <label htmlFor="register-identifier" className="form-label">
            Số điện thoại hoặc Email
          </label>
          <div className="form-input-wrapper">
            <span className="form-input-icon">
              <User size={18} />
            </span>
            <input
              id="register-identifier"
              type="text"
              name="identifier"
              className="form-input"
              placeholder="Ví dụ: 0912 345 678 hoặc ban@gmail.com"
              value={formData.identifier}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, identifier: e.target.value }))
              }
            />
          </div>
        </div>

        {/* Password */}
        <div className="form-group">
          <label htmlFor="register-password" className="form-label">
            Tạo mật khẩu
          </label>
          <div className="form-input-wrapper">
            <span className="form-input-icon">
              <Lock size={18} />
            </span>
            <input
              id="register-password"
              type={showPassword ? 'text' : 'password'}
              name="password"
              className="form-input form-input--password"
              placeholder="Tối thiểu 6 ký tự"
              value={formData.password}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, password: e.target.value }))
              }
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

        {/* Agree terms */}
        <div className="form-remember">
          <label className="checkbox-custom">
            <input
              type="checkbox"
              checked={formData.agreeTerms}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, agreeTerms: e.target.checked }))
              }
              className="checkbox-custom__input"
            />
            <span className="checkbox-custom__box">
              {formData.agreeTerms && <Check size={13} strokeWidth={3} />}
            </span>
            <span className="checkbox-custom__label">
              Tôi đồng ý với Điều khoản dịch vụ và Chính sách bảo mật
            </span>
          </label>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          className="auth-submit-btn"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <span>Đang tạo tài khoản...</span>
          ) : (
            <>
              <span>Đăng ký nhận ưu đãi ngay</span>
              <ArrowRight size={18} className="auth-submit-btn__icon" />
            </>
          )}
        </button>
      </form>

      {/* Social Login with Google */}
      <SocialLogin onGoogleLogin={onGoogleLogin} isLoading={isSubmitting} />

      <TrustBadges />
    </div>
  );
};
