import { useState, type FC } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  Lock,
  KeyRound,
  Eye,
  EyeOff,
  Camera,
  Smartphone,
  Bell,
  Pencil,
  X,
  Loader2,
} from 'lucide-react';
import type { UserProfile } from '../../types/profile';
import { userService, mapBackendToUserProfile } from '../../services/userService';
import './PersonalInfoSection.css';

interface PersonalInfoSectionProps {
  user: UserProfile;
  onShowToast: (msg: string) => void;
  onUserUpdated?: (updated: UserProfile) => void;
}

export const PersonalInfoSection: FC<PersonalInfoSectionProps> = ({
  user,
  onShowToast,
  onUserUpdated,
}) => {
  // Edit mode state for customer profile
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Customer fields
  const [customerName, setCustomerName] = useState(user.name || '');
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl || '');
  const [dateOfBirth, setDateOfBirth] = useState(user.dateOfBirth || '');
  const [gender, setGender] = useState<'FEMALE' | 'MALE' | 'OTHER' | undefined>(
    user.gender ? (user.gender.toUpperCase() as 'FEMALE' | 'MALE' | 'OTHER') : undefined
  );

  // User fields
  const [phoneNumber, setPhoneNumber] = useState(user.phone || '');
  const [email, setEmail] = useState(user.email || '');

  // Backup for cancel action
  const [savedProfile, setSavedProfile] = useState({
    name: user.name || '',
    avatarUrl: user.avatarUrl || '',
    dateOfBirth: user.dateOfBirth || '',
    gender: user.gender ? (user.gender.toUpperCase() as 'FEMALE' | 'MALE' | 'OTHER') : undefined,
    phone: user.phone || '',
    email: user.email || '',
  });

  // Đồng bộ lại state khi dữ liệu user từ Backend thay đổi (nếu không đang trong chế độ chỉnh sửa)
  // Điều chỉnh state ngay trong lúc render thay vì dùng effect
  const [syncSource, setSyncSource] = useState({ user, isEditing });
  if (syncSource.user !== user || syncSource.isEditing !== isEditing) {
    setSyncSource({ user, isEditing });
    if (!isEditing) {
      setCustomerName(user.name || '');
      setAvatarUrl(user.avatarUrl || '');
      setDateOfBirth(user.dateOfBirth || '');
      setGender(
        user.gender ? (user.gender.toUpperCase() as 'FEMALE' | 'MALE' | 'OTHER') : undefined
      );
      setPhoneNumber(user.phone || '');
      setEmail(user.email || '');
      setSavedProfile({
        name: user.name || '',
        avatarUrl: user.avatarUrl || '',
        dateOfBirth: user.dateOfBirth || '',
        gender: user.gender ? (user.gender.toUpperCase() as 'FEMALE' | 'MALE' | 'OTHER') : undefined,
        phone: user.phone || '',
        email: user.email || '',
      });
    }
  }

  // Avatar edit input toggle
  const [isEditingAvatarInput, setIsEditingAvatarInput] = useState(false);

  // Password & Security states
  const [showPasswordChange, setShowPasswordChange] = useState(false);
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);
  const [notifOrderTemp, setNotifOrderTemp] = useState(true);

  // Cancel edit
  const handleCancelEdit = () => {
    setCustomerName(savedProfile.name);
    setAvatarUrl(savedProfile.avatarUrl);
    setDateOfBirth(savedProfile.dateOfBirth);
    setGender(savedProfile.gender);
    setPhoneNumber(savedProfile.phone);
    setEmail(savedProfile.email);
    setIsEditingAvatarInput(false);
    setIsEditing(false);
  };

  // Save profile updates to Backend
  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const cleanPhone = phoneNumber ? phoneNumber.replace(/\s+/g, '') : undefined;
      const updatedBackend = await userService.updateMyProfile({
        name: customerName.trim(),
        avatarUrl: avatarUrl.trim() || undefined,
        dateOfBirth: dateOfBirth || undefined,
        gender,
        phoneNumber: cleanPhone,
      });

      const updatedFull = mapBackendToUserProfile(updatedBackend, user);
      setSavedProfile({
        name: updatedFull.name,
        avatarUrl: updatedFull.avatarUrl || '',
        dateOfBirth: updatedFull.dateOfBirth || '',
        gender: (updatedFull.gender?.toUpperCase() as 'FEMALE' | 'MALE' | 'OTHER') || 'FEMALE',
        phone: updatedFull.phone,
        email: updatedFull.email,
      });

      setIsEditingAvatarInput(false);
      setIsEditing(false);

      if (onUserUpdated) {
        onUserUpdated(updatedFull);
      }
      onShowToast(`Đã lưu thay đổi hồ sơ "${customerName}" vào Cơ sở dữ liệu thành công!`);
    } catch (err: unknown) {
      console.error('Lỗi cập nhật hồ sơ:', err);
      onShowToast((err instanceof Error && err.message) || 'Lỗi khi lưu thông tin người dùng vào máy chủ.');
    } finally {
      setIsSaving(false);
    }
  };

  // Change password
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isChangingPassword) return;
    if (!currentPass || !newPass) {
      onShowToast('Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới!');
      return;
    }
    if (newPass.length < 6) {
      onShowToast('Mật khẩu mới phải có tối thiểu 6 ký tự!');
      return;
    }
    if (newPass !== confirmPass) {
      onShowToast('Mật khẩu xác nhận không khớp!');
      return;
    }
    if (newPass === currentPass) {
      onShowToast('Mật khẩu mới phải khác mật khẩu hiện tại!');
      return;
    }
    setIsChangingPassword(true);
    try {
      await userService.changePassword(currentPass, newPass);
      onShowToast('Đã cập nhật mật khẩu mới thành công!');
      setShowPasswordChange(false);
      setCurrentPass('');
      setNewPass('');
      setConfirmPass('');
    } catch (err: unknown) {
      console.error('Lỗi đổi mật khẩu:', err);
      onShowToast((err instanceof Error && err.message) || 'Không thể đổi mật khẩu. Vui lòng thử lại.');
    } finally {
      setIsChangingPassword(false);
    }
  };

  return (
    <section className="personal-info">
      {/* 1. Header */}
      <div className="personal-info__header">
        <h1 className="personal-info__title">Thông tin cá nhân</h1>
        <p className="personal-info__subtitle">
          Quản lý thông tin hồ sơ khách hàng, ngày sinh, giới tính và an toàn bảo mật tài khoản.
        </p>
      </div>

      {/* 2. Main Profile & Security Grid */}
      <div className="personal-info__grid">
        {/* Column 1: Customer Profile (name, avatar, dateOfBirth, gender, phone, email) */}
        <div className="personal-info__card">
          <div className="personal-info__card-header">
            <div>
              <h2 className="personal-info__card-title">Hồ sơ khách hàng</h2>
              <span className="personal-info__card-caption">
                Thông tin cá nhân định danh của khách hàng
              </span>
            </div>

            {isEditing ? (
              <button
                type="button"
                className="personal-info__edit-toggle-btn personal-info__edit-toggle-btn--cancel"
                onClick={handleCancelEdit}
                title="Hủy chỉnh sửa"
              >
                <X size={13} />
                <span>Hủy</span>
              </button>
            ) : (
              <button
                type="button"
                className="personal-info__edit-toggle-btn"
                onClick={() => setIsEditing(true)}
                title="Chỉnh sửa thông tin"
              >
                <Pencil size={13} />
                <span>Sửa</span>
              </button>
            )}
          </div>

          <form onSubmit={handleSaveCustomer} className="personal-info__form">
            {/* Avatar Section */}
            <div className="personal-info__avatar-field">
              <div className="personal-info__avatar-preview">
                {avatarUrl ? (
                  <img src={avatarUrl} alt={customerName} className="personal-info__avatar-real-img" />
                ) : (
                  <svg viewBox="0 0 64 64" className="personal-info__avatar-svg" fill="none">
                    <defs>
                      <radialGradient id="profileGlowCustomer" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#fef3c7" />
                        <stop offset="100%" stopColor="#dcfce7" />
                      </radialGradient>
                    </defs>
                    <circle cx="32" cy="32" r="31" fill="url(#profileGlowCustomer)" stroke="#16a34a" strokeWidth="2" />
                    <circle cx="32" cy="24" r="12" fill="#78350f" />
                    <ellipse cx="32" cy="23" rx="10" ry="11" fill="#fde68a" />
                    <path d="M22 23C22 17 27 13 32 13C37 13 42 17 42 23C38 20 33 20 22 23Z" fill="#78350f" />
                    <circle cx="28" cy="22" r="1.5" fill="#78350f" />
                    <circle cx="36" cy="22" r="1.5" fill="#78350f" />
                    <path d="M30 27Q32 29 34 27" stroke="#b45309" strokeWidth="1.2" strokeLinecap="round" />
                    <path d="M19 56C19 45 24 40 32 40C40 40 45 45 45 56" fill="#15803d" />
                  </svg>
                )}
                <button
                  type="button"
                  className={`personal-info__avatar-upload-btn ${!isEditing ? 'personal-info__avatar-upload-btn--disabled' : ''}`}
                  title={isEditing ? 'Thay đổi ảnh đại diện' : 'Nhấn nút Sửa ở góc trên để đổi ảnh'}
                  onClick={() => {
                    if (isEditing) {
                      setIsEditingAvatarInput(!isEditingAvatarInput);
                    } else {
                      onShowToast('Vui lòng nhấn nút "Sửa" ở góc trên bên phải để chỉnh sửa hồ sơ!');
                    }
                  }}
                >
                  <Camera size={13} />
                </button>
              </div>

              <div className="personal-info__avatar-info">
                <strong>{customerName}</strong>
                <span>Dung lượng ảnh tối đa 2MB &bull; Định dạng: JPEG, PNG</span>
                {isEditing ? (
                  <button
                    type="button"
                    className="personal-info__edit-avatar-link"
                    onClick={() => setIsEditingAvatarInput(!isEditingAvatarInput)}
                  >
                    {isEditingAvatarInput ? 'Đóng nhập link' : 'Thay đổi ảnh đại diện (URL)'}
                  </button>
                ) : (
                  <span className="personal-info__edit-avatar-hint">
                    Nhấn nút "Sửa" để thay đổi thông tin
                  </span>
                )}
              </div>
            </div>

            {/* URL input for avatarUrl if toggled */}
            {isEditing && isEditingAvatarInput && (
              <div className="personal-info__avatar-url-input-box">
                <label className="personal-info__label">Nhập liên kết ảnh đại diện mới:</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="url"
                    placeholder="https://example.com/avatar.jpg"
                    value={avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    className="personal-info__input"
                  />
                  <button
                    type="button"
                    className="personal-info__btn-outline"
                    onClick={() => {
                      setIsEditingAvatarInput(false);
                      onShowToast('Đã áp dụng ảnh đại diện mới!');
                    }}
                  >
                    Áp dụng
                  </button>
                </div>
              </div>
            )}

            {/* Customer.name */}
            <div className="personal-info__form-group">
              <label className="personal-info__label">Họ và tên *</label>
              <input
                type="text"
                className="personal-info__input"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Nhập họ và tên..."
                disabled={!isEditing}
                required
              />
            </div>

            {/* Customer.gender & Customer.dateOfBirth */}
            <div className="personal-info__form-row">
              <div className="personal-info__form-group">
                <label className="personal-info__label">Giới tính</label>
                <div className="personal-info__gender-options">
                  <label className={`personal-info__radio-label ${!isEditing ? 'personal-info__radio-label--disabled' : ''}`}>
                    <input
                      type="radio"
                      name="gender"
                      value="FEMALE"
                      checked={gender === 'FEMALE'}
                      onChange={() => setGender('FEMALE')}
                      disabled={!isEditing}
                    />
                    <span>Nữ</span>
                  </label>
                  <label className={`personal-info__radio-label ${!isEditing ? 'personal-info__radio-label--disabled' : ''}`}>
                    <input
                      type="radio"
                      name="gender"
                      value="MALE"
                      checked={gender === 'MALE'}
                      onChange={() => setGender('MALE')}
                      disabled={!isEditing}
                    />
                    <span>Nam</span>
                  </label>
                  <label className={`personal-info__radio-label ${!isEditing ? 'personal-info__radio-label--disabled' : ''}`}>
                    <input
                      type="radio"
                      name="gender"
                      value="OTHER"
                      checked={gender === 'OTHER'}
                      onChange={() => setGender('OTHER')}
                      disabled={!isEditing}
                    />
                    <span>Khác</span>
                  </label>
                </div>
              </div>

              <div className="personal-info__form-group">
                <label className="personal-info__label">Ngày sinh</label>
                <input
                  type="date"
                  className="personal-info__input"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  disabled={!isEditing}
                />
              </div>
            </div>

            {/* User.phoneNumber & User.email */}
            <div className="personal-info__form-row">
              <div className="personal-info__form-group">
                <div className="personal-info__label-row">
                  <label className="personal-info__label">Số điện thoại</label>
                  {phoneNumber ? (
                    <span className="personal-info__verified-pill">
                      <CheckCircle2 size={12} /> Đã xác thực
                    </span>
                  ) : (
                    <span
                      style={{
                        fontSize: '11px',
                        color: '#b45309',
                        background: '#fef3c7',
                        padding: '2px 8px',
                        borderRadius: '9999px',
                        fontWeight: 600,
                      }}
                    >
                      Chưa cập nhật
                    </span>
                  )}
                </div>
                <input
                  type="tel"
                  className="personal-info__input"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="Nhập số điện thoại..."
                  disabled={!isEditing}
                />
              </div>

              <div className="personal-info__form-group">
                <div className="personal-info__label-row">
                  <label className="personal-info__label">Email liên hệ *</label>
                  <span className="personal-info__verified-pill">
                    <CheckCircle2 size={12} /> Đã xác thực
                  </span>
                </div>
                <input
                  type="email"
                  className="personal-info__input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@example.com"
                  disabled={!isEditing}
                  required
                />
              </div>
            </div>

            {/* Save Buttons - only visible when editing */}
            {isEditing && (
              <div className="personal-info__form-actions">
                <button
                  type="submit"
                  className="personal-info__submit-btn"
                  disabled={isSaving}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                >
                  {isSaving && <Loader2 size={16} className="spin-icon" />}
                  <span>{isSaving ? 'Đang lưu vào máy chủ...' : 'Lưu thay đổi thông tin'}</span>
                </button>
                <button
                  type="button"
                  className="personal-info__btn-cancel-action"
                  onClick={handleCancelEdit}
                  disabled={isSaving}
                >
                  Hủy
                </button>
              </div>
            )}
          </form>
        </div>

        {/* Column 2: Authentication & Security (Password, 2FA, Security) */}
        <div className="personal-info__card">
          <div className="personal-info__card-header">
            <h2 className="personal-info__card-title">Bảo mật &amp; Mật khẩu</h2>
            <span className="personal-info__card-caption">
              Quản lý mật khẩu đăng nhập và an toàn tài khoản
            </span>
          </div>

          <div className="personal-info__security-list">
            {/* Password Item */}
            <div className="personal-info__security-item">
              <div className="personal-info__security-icon-wrap">
                <Lock size={18} />
              </div>
              <div className="personal-info__security-text">
                <strong>Mật khẩu đăng nhập</strong>
                <p>Mật khẩu được mã hóa an toàn. Khuyến nghị đổi sau mỗi 90 ngày</p>
              </div>
              <button
                type="button"
                className="personal-info__btn-outline"
                onClick={() => setShowPasswordChange(!showPasswordChange)}
              >
                <KeyRound size={13} />
                <span>{showPasswordChange ? 'Đóng' : 'Đổi mật khẩu'}</span>
              </button>
            </div>

            {/* Expandable Password Form */}
            {showPasswordChange && (
              <form onSubmit={handleUpdatePassword} className="personal-info__pass-form">
                <div className="personal-info__pass-input-wrap">
                  <input
                    type={showCurrentPass ? 'text' : 'password'}
                    placeholder="Mật khẩu hiện tại"
                    value={currentPass}
                    onChange={(e) => setCurrentPass(e.target.value)}
                    className="personal-info__input"
                    required
                  />
                  <button
                    type="button"
                    className="personal-info__pass-eye"
                    onClick={() => setShowCurrentPass(!showCurrentPass)}
                  >
                    {showCurrentPass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>

                <div className="personal-info__pass-input-wrap">
                  <input
                    type={showNewPass ? 'text' : 'password'}
                    placeholder="Mật khẩu mới (tối thiểu 6 ký tự)"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    className="personal-info__input"
                    required
                  />
                  <button
                    type="button"
                    className="personal-info__pass-eye"
                    onClick={() => setShowNewPass(!showNewPass)}
                  >
                    {showNewPass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>

                <div className="personal-info__pass-input-wrap">
                  <input
                    type="password"
                    placeholder="Nhập lại mật khẩu mới"
                    value={confirmPass}
                    onChange={(e) => setConfirmPass(e.target.value)}
                    className="personal-info__input"
                    required
                  />
                </div>

                <div className="personal-info__pass-actions">
                  <button
                    type="submit"
                    className="personal-info__submit-btn personal-info__submit-btn--sm"
                    disabled={isChangingPassword}
                  >
                    {isChangingPassword && <Loader2 size={16} className="spin-icon" />}
                    <span>{isChangingPassword ? 'Đang đổi mật khẩu...' : 'Xác nhận đổi mật khẩu'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* 2FA Security item */}
            <div className="personal-info__security-item">
              <div className="personal-info__security-icon-wrap">
                <Smartphone size={18} />
              </div>
              <div className="personal-info__security-text">
                <div className="personal-info__security-title-row">
                  <strong>Xác thực hai lớp (2FA)</strong>
                  <span className="personal-info__status-pill">
                    {twoFactorEnabled ? 'Đang bật' : 'Đã tắt'}
                  </span>
                </div>
                <p>Yêu cầu mã xác thực OTP qua số điện thoại khi đăng nhập thiết bị mới</p>
              </div>
              <label className="personal-info__switch">
                <input
                  type="checkbox"
                  checked={twoFactorEnabled}
                  onChange={(e) => {
                    setTwoFactorEnabled(e.target.checked);
                    onShowToast(
                      e.target.checked
                        ? 'Đã bật bảo mật 2 lớp qua SMS OTP!'
                        : 'Đã tắt bảo mật 2 lớp!'
                    );
                  }}
                />
                <span className="personal-info__slider" />
              </label>
            </div>

            {/* Notification settings */}
            <div className="personal-info__security-item">
              <div className="personal-info__security-icon-wrap">
                <Bell size={18} />
              </div>
              <div className="personal-info__security-text">
                <strong>Cảnh báo chuỗi lạnh &amp; Vận chuyển</strong>
                <p>Nhận thông báo cập nhật nhiệt độ xe lạnh và tiến trình giao hàng</p>
              </div>
              <label className="personal-info__switch">
                <input
                  type="checkbox"
                  checked={notifOrderTemp}
                  onChange={(e) => {
                    setNotifOrderTemp(e.target.checked);
                    onShowToast(
                      e.target.checked
                        ? 'Đã bật thông báo nhiệt độ chuỗi lạnh!'
                        : 'Đã tắt thông báo nhiệt độ chuỗi lạnh!'
                    );
                  }}
                />
                <span className="personal-info__slider" />
              </label>
            </div>

            {/* Security Guarantee Box */}
            <div className="personal-info__security-tip">
              <ShieldCheck size={18} className="text-forest" />
              <div>
                <strong>Bảo mật thông tin chuẩn ISO 27001</strong>
                <p>
                  Dữ liệu khách hàng và lịch sử đơn hàng nông sản được mã hóa và bảo vệ theo tiêu chuẩn an toàn bảo mật thương mại điện tử.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
