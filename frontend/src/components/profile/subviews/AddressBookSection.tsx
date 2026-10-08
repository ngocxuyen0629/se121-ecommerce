import { useState, useEffect, useCallback, type FC } from 'react';
import {
  MapPin,
  Plus,
  CheckCircle2,
  Trash2,
  Edit3,
  X,
  RotateCw,
  Loader2,
  AlertCircle,
  LogIn,
  Check,
} from 'lucide-react';
import { addressService } from '../../../services/addressService';
import { authService } from '../../../services/authService';
import type { AddressItem } from '../../../types/profile';
import './AddressBookSection.css';

interface AddressBookSectionProps {
  initialAddresses?: AddressItem[];
  onShowToast: (msg: string) => void;
  onNavigateAuth?: () => void;
}

export const AddressBookSection: FC<AddressBookSectionProps> = ({
  initialAddresses,
  onShowToast,
  onNavigateAuth,
}) => {
  const [addresses, setAddresses] = useState<AddressItem[]>(initialAddresses || []);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Modal & Form states
  const [showModal, setShowModal] = useState<boolean>(false);
  const [editingAddress, setEditingAddress] = useState<AddressItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isLoggingInDemo, setIsLoggingInDemo] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [detailAddress, setDetailAddress] = useState('');
  const [isDefault, setIsDefault] = useState(false);

  const [authToken, setAuthToken] = useState<string | null>(
    () => localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken')
  );
  const isAuthenticated = Boolean(authToken);

  // Fetch addresses from BE
  const fetchAddresses = useCallback(async (showRefreshIndicator = false) => {
    const currentToken = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
    setAuthToken(currentToken);
    if (!currentToken) {
      setIsLoading(false);
      setIsRefreshing(false);
      return;
    }

    if (showRefreshIndicator) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setError(null);

    try {
      const data = await addressService.getMyAddresses();
      setAddresses(data || []);
    } catch (err: any) {
      console.error('Lỗi khi tải địa chỉ từ Backend:', err);
      const updatedToken = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
      setAuthToken(updatedToken);
      setError(err.message || 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại Backend.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchAddresses();
  }, [fetchAddresses]);

  // Open modal for adding new address
  const handleOpenAddModal = () => {
    setEditingAddress(null);
    setReceiverName('');
    setReceiverPhone('');
    setDetailAddress('');
    setIsDefault(addresses.length === 0);
    setFormError(null);
    setShowModal(true);
  };

  // Open modal for editing existing address
  const handleOpenEditModal = (addr: AddressItem) => {
    setEditingAddress(addr);
    setReceiverName(addr.receiverName);
    setReceiverPhone(addr.receiverPhone);
    setDetailAddress(addr.detailAddress);
    setIsDefault(addr.isDefault);
    setFormError(null);
    setShowModal(true);
  };

  // Close modal
  const handleCloseModal = () => {
    if (isSubmitting) return;
    setShowModal(false);
    setEditingAddress(null);
    setFormError(null);
  };

  // Set default address via BE PATCH /api/v1/addresses/{id}/default
  const handleSetDefault = async (id: number) => {
    try {
      await addressService.setDefaultAddress(id);
      setAddresses((prev) =>
        prev.map((a) => ({
          ...a,
          isDefault: a.id === id,
        }))
      );
      onShowToast('Đã đặt làm địa chỉ giao hàng mặc định trên hệ thống!');
    } catch (err: any) {
      console.error('Lỗi thiết lập địa chỉ mặc định:', err);
      onShowToast(err.message || 'Không thể đặt địa chỉ mặc định.');
    }
  };

  // Delete address via BE DELETE /api/v1/addresses/{id}
  const handleDelete = async (id: number) => {
    if (addresses.length <= 1) {
      onShowToast('Bạn cần giữ lại ít nhất 1 địa chỉ nhận hàng!');
      return;
    }

    if (!window.confirm('Bạn có chắc chắn muốn xóa địa chỉ này khỏi cơ sở dữ liệu?')) {
      return;
    }

    try {
      await addressService.deleteAddress(id);
      onShowToast('Đã xóa địa chỉ thành công khỏi hệ thống!');
      // Refresh list to update any auto-reassigned default address
      await fetchAddresses(false);
    } catch (err: any) {
      console.error('Lỗi khi xóa địa chỉ:', err);
      onShowToast(err.message || 'Không thể xóa địa chỉ.');
    }
  };

  // Form submission (Create or Update)
  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = receiverName.trim();
    const cleanPhone = receiverPhone.replace(/\s+/g, '');
    const trimmedDetail = detailAddress.trim();

    if (!trimmedName) {
      setFormError('Vui lòng nhập họ tên người nhận');
      return;
    }

    // Phone validation matching backend regex ^(0|\+84)[3|5|7|8|9][0-9]{8}$
    const phoneRegex = /^(0|\+84)[3|5|7|8|9][0-9]{8}$/;
    if (!phoneRegex.test(cleanPhone)) {
      setFormError('Số điện thoại không đúng định dạng VN (VD: 0988123456 hoặc +84988123456)');
      return;
    }

    if (!trimmedDetail) {
      setFormError('Vui lòng nhập địa chỉ chi tiết');
      return;
    }

    setIsSubmitting(true);

    try {
      if (editingAddress) {
        // Cập nhật địa chỉ PUT /api/v1/addresses/{id}
        const updated = await addressService.updateAddress(editingAddress.id, {
          receiverName: trimmedName,
          receiverPhone: cleanPhone,
          detailAddress: trimmedDetail,
          isDefault,
        });

        onShowToast('Đã cập nhật địa chỉ thành công!');
        setAddresses((prev) =>
          prev.map((a) => {
            if (a.id === updated.id) return updated;
            if (updated.isDefault) return { ...a, isDefault: false };
            return a;
          })
        );
      } else {
        // Thêm mới địa chỉ POST /api/v1/addresses
        const created = await addressService.createAddress({
          receiverName: trimmedName,
          receiverPhone: cleanPhone,
          detailAddress: trimmedDetail,
          isDefault: isDefault || addresses.length === 0,
        });

        onShowToast('Đã thêm địa chỉ nhận hàng mới thành công!');
        if (created.isDefault) {
          setAddresses((prev) => [created, ...prev.map((a) => ({ ...a, isDefault: false }))]);
        } else {
          setAddresses((prev) => [...prev, created]);
        }
      }

      handleCloseModal();
    } catch (err: any) {
      console.error('Lỗi khi lưu địa chỉ:', err);
      setFormError(err.message || 'Lỗi lưu địa chỉ vào Backend. Vui lòng thử lại.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Quick Demo Login for testing seeded customer
  const handleQuickDemoLogin = async () => {
    setIsLoggingInDemo(true);
    try {
      const res = await authService.login({
        email: 'mai.nguyen@example.com',
        password: 'Password123@',
      });
      localStorage.setItem('accessToken', res.data.accessToken);
      localStorage.setItem('user', JSON.stringify(res.data));
      setAuthToken(res.data.accessToken);
      onShowToast(`Đã kết nối tài khoản mẫu: ${res.data.fullName || res.data.email}`);
      await fetchAddresses(false);
    } catch (err: any) {
      console.error('Không thể đăng nhập tài khoản mẫu:', err);
      onShowToast(err.message || 'Tài khoản mẫu chưa được tạo trong DB. Vui lòng đăng ký hoặc chạy Seeder.');
    } finally {
      setIsLoggingInDemo(false);
    }
  };

  return (
    <section className="address-book">
      {/* Header */}
      <div className="address-book__header">
        <div>
          <div className="address-book__title-row">
            <h1 className="address-book__title">Địa chỉ nhận hàng</h1>
            <span
              className={`address-book__be-badge ${
                isAuthenticated ? 'address-book__be-badge--connected' : 'address-book__be-badge--unauth'
              }`}
            >
              <span className="address-book__be-dot" />
              {isAuthenticated ? 'Đã kết nối Backend API' : 'Chưa có Token'}
            </span>
          </div>
          <p className="address-book__subtitle">
            Dữ liệu trực tiếp từ bảng cơ sở dữ liệu <code>addresses</code> (API: <code>/api/v1/addresses</code>)
          </p>
        </div>

        <div className="address-book__header-actions">
          {isAuthenticated && (
            <button
              type="button"
              className="address-book__refresh-btn"
              onClick={() => fetchAddresses(true)}
              disabled={isRefreshing || isLoading}
              title="Làm mới danh sách từ Backend"
            >
              <RotateCw size={15} className={isRefreshing ? 'spin-icon' : ''} />
              <span>{isRefreshing ? 'Đang tải...' : 'Làm mới'}</span>
            </button>
          )}

          <button
            type="button"
            className="address-book__add-btn"
            onClick={handleOpenAddModal}
            disabled={!isAuthenticated}
            title={!isAuthenticated ? 'Vui lòng đăng nhập để thêm địa chỉ' : undefined}
          >
            <Plus size={16} />
            <span>Thêm địa chỉ mới</span>
          </button>
        </div>
      </div>

      {/* Notice if user is not authenticated */}
      {!isAuthenticated && (
        <div className="address-auth-notice">
          <div className="address-auth-notice__icon">
            <AlertCircle size={22} />
          </div>
          <div className="address-auth-notice__content">
            <h4 className="address-auth-notice__title">Chưa xác thực tài khoản với Backend</h4>
            <p className="address-auth-notice__text">
              Bạn cần đăng nhập để tải danh sách địa chỉ đã lưu trong cơ sở dữ liệu PostgreSQL cũng như thêm hoặc chỉnh sửa địa chỉ thực tế.
            </p>
            <div className="address-auth-notice__actions">
              {onNavigateAuth && (
                <button
                  type="button"
                  className="address-auth-btn address-auth-btn--primary"
                  onClick={onNavigateAuth}
                >
                  <LogIn size={15} />
                  <span>Đi đến trang Đăng nhập</span>
                </button>
              )}

              <button
                type="button"
                className="address-auth-btn address-auth-btn--demo"
                onClick={handleQuickDemoLogin}
                disabled={isLoggingInDemo}
              >
                {isLoggingInDemo ? (
                  <Loader2 size={15} className="spin-icon" />
                ) : (
                  <Check size={15} />
                )}
                <span>Kết nối tài khoản Seeder (mai.nguyen@example.com)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Loading State */}
      {isLoading && isAuthenticated && (
        <div className="address-book__loading">
          <Loader2 size={28} className="spin-icon" />
          <p>Đang đồng bộ sổ địa chỉ từ máy chủ Backend...</p>
        </div>
      )}

      {/* Error State */}
      {error && isAuthenticated && !isLoading && (
        <div className="address-book__error">
          <AlertCircle size={20} />
          <div className="address-book__error-content">
            <p className="address-book__error-msg">{error}</p>
            <button
              type="button"
              className="address-book__retry-btn"
              onClick={() => fetchAddresses(false)}
            >
              Thử lại kết nối
            </button>
          </div>
        </div>
      )}

      {/* Address cards list */}
      {!isLoading && isAuthenticated && !error && (
        <>
          {addresses.length === 0 ? (
            <div className="address-book__empty">
              <MapPin size={42} className="address-book__empty-icon" />
              <h3 className="address-book__empty-title">Chưa có địa chỉ nhận hàng nào</h3>
              <p className="address-book__empty-text">
                Hãy thêm địa chỉ giao hàng đầu tiên của bạn để thuận tiện đặt nông sản sạch chuỗi lạnh.
              </p>
              <button
                type="button"
                className="address-book__add-btn"
                onClick={handleOpenAddModal}
              >
                <Plus size={16} />
                <span>Thêm địa chỉ ngay</span>
              </button>
            </div>
          ) : (
            <div className="address-book__list">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className={`address-item-card ${addr.isDefault ? 'address-item-card--default' : ''}`}
                >
                  <div className="address-item-card__main">
                    <div className="address-item-card__top">
                      <div className="address-item-card__receiver-group">
                        <strong className="address-item-card__name">{addr.receiverName}</strong>
                        <span className="address-item-card__divider">|</span>
                        <span className="address-item-card__phone">{addr.receiverPhone}</span>
                      </div>

                      {addr.isDefault && (
                        <span className="address-item-card__default-badge">
                          <CheckCircle2 size={12} /> Mặc định
                        </span>
                      )}
                    </div>

                    <p className="address-item-card__detail">
                      <MapPin size={15} className="address-item-card__pin" />
                      <span>{addr.detailAddress}</span>
                    </p>

                    <div className="address-item-card__meta">
                      {addr.id && (
                        <span className="address-item-card__db-id">
                          Mã ID: <code>#{addr.id}</code>
                        </span>
                      )}
                      {addr.createdAt && (
                        <span className="address-item-card__created">
                          Ngày tạo: {new Date(addr.createdAt).toLocaleDateString('vi-VN')}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="address-item-card__actions">
                    <button
                      type="button"
                      className="address-action-btn address-action-btn--edit"
                      onClick={() => handleOpenEditModal(addr)}
                      title="Chỉnh sửa thông tin địa chỉ"
                    >
                      <Edit3 size={13} />
                      <span>Sửa</span>
                    </button>

                    {!addr.isDefault && (
                      <button
                        type="button"
                        className="address-action-btn address-action-btn--default"
                        onClick={() => handleSetDefault(addr.id)}
                      >
                        Thiết lập mặc định
                      </button>
                    )}

                    <button
                      type="button"
                      className="address-action-btn address-action-btn--delete"
                      onClick={() => handleDelete(addr.id)}
                      title="Xóa địa chỉ này"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Add / Edit Address Modal */}
      {showModal && (
        <div className="modal-backdrop" onClick={handleCloseModal}>
          <div className="modal-container" style={{ maxWidth: '540px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                {editingAddress ? 'Chỉnh sửa địa chỉ nhận hàng' : 'Thêm địa chỉ nhận hàng mới'}
              </h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={handleCloseModal}
                disabled={isSubmitting}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitForm}>
              <div className="modal-body" style={{ gap: '15px' }}>
                {formError && (
                  <div className="address-modal-alert">
                    <AlertCircle size={16} />
                    <span>{formError}</span>
                  </div>
                )}

                <div>
                  <label className="field-lbl">Tên người nhận (receiver_name) *</label>
                  <input
                    type="text"
                    className="personal-info__input"
                    placeholder="Ví dụ: Nguyễn Thị Mai"
                    value={receiverName}
                    onChange={(e) => setReceiverName(e.target.value)}
                    disabled={isSubmitting}
                    required
                  />
                </div>

                <div>
                  <label className="field-lbl">Số điện thoại nhận (receiver_phone) *</label>
                  <input
                    type="tel"
                    className="personal-info__input"
                    placeholder="Ví dụ: 0988123456 hoặc +84988123456"
                    value={receiverPhone}
                    onChange={(e) => setReceiverPhone(e.target.value)}
                    disabled={isSubmitting}
                    required
                  />
                  <span className="field-hint">Hệ thống chấp nhận định dạng số điện thoại di động Việt Nam.</span>
                </div>

                <div>
                  <label className="field-lbl">Địa chỉ chi tiết (detail_address) *</label>
                  <textarea
                    rows={3}
                    className="personal-info__input"
                    placeholder="Số nhà, tên tòa nhà, tên đường, ngõ ngách, phường/xã, quận/huyện, tỉnh/thành..."
                    value={detailAddress}
                    onChange={(e) => setDetailAddress(e.target.value)}
                    disabled={isSubmitting}
                    required
                    style={{ resize: 'none' }}
                  />
                </div>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '9px',
                    cursor: editingAddress?.isDefault ? 'not-allowed' : 'pointer',
                    fontSize: '13.5px',
                    color: '#334155',
                    marginTop: '2px',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={isDefault}
                    disabled={editingAddress?.isDefault || isSubmitting}
                    onChange={(e) => setIsDefault(e.target.checked)}
                  />
                  <span>
                    Đặt làm địa chỉ nhận hàng mặc định{' '}
                    {editingAddress?.isDefault && '(Địa chỉ này hiện đang là mặc định)'}
                  </span>
                </label>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleCloseModal}
                  disabled={isSubmitting}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={isSubmitting}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                >
                  {isSubmitting && <Loader2 size={16} className="spin-icon" />}
                  <span>{isSubmitting ? 'Đang lưu vào BE...' : editingAddress ? 'Cập nhật địa chỉ' : 'Lưu vào Database'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
