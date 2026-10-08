import { useState, type FC } from 'react';
import {
  MapPin,
  Plus,
  CheckCircle2,
  Trash2,
  X,
} from 'lucide-react';
import type { AddressItem } from '../../../types/profile';
import './AddressBookSection.css';

interface AddressBookSectionProps {
  initialAddresses: AddressItem[];
  onShowToast: (msg: string) => void;
}

export const AddressBookSection: FC<AddressBookSectionProps> = ({
  initialAddresses,
  onShowToast,
}) => {
  const [addresses, setAddresses] = useState<AddressItem[]>(initialAddresses);
  const [showAddModal, setShowAddModal] = useState(false);

  // Form states
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [detailAddress, setDetailAddress] = useState('');
  const [isDefault, setIsDefault] = useState(false);

  const handleSetDefault = (id: number) => {
    setAddresses((prev) =>
      prev.map((a) => ({
        ...a,
        isDefault: a.id === id,
      }))
    );
    onShowToast('Đã đặt làm địa chỉ giao hàng mặc định!');
  };

  const handleDelete = (id: number) => {
    if (addresses.length <= 1) {
      onShowToast('Bạn cần giữ lại ít nhất 1 địa chỉ nhận hàng!');
      return;
    }
    setAddresses((prev) => prev.filter((a) => a.id !== id));
    onShowToast('Đã xóa địa chỉ thành công!');
  };

  const handleAddNew = (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiverName.trim() || !receiverPhone.trim() || !detailAddress.trim()) {
      onShowToast('Vui lòng điền đầy đủ thông tin địa chỉ!');
      return;
    }

    const newId = Date.now();
    const newAddr: AddressItem = {
      id: newId,
      receiverName: receiverName.trim(),
      receiverPhone: receiverPhone.trim(),
      detailAddress: detailAddress.trim(),
      isDefault: isDefault || addresses.length === 0,
      createdAt: new Date().toISOString(),
    };

    setAddresses((prev) => {
      if (newAddr.isDefault) {
        return [newAddr, ...prev.map((a) => ({ ...a, isDefault: false }))];
      }
      return [...prev, newAddr];
    });

    onShowToast('Đã thêm địa chỉ nhận hàng mới thành công!');
    setShowAddModal(false);
    setReceiverName('');
    setReceiverPhone('');
    setDetailAddress('');
    setIsDefault(false);
  };

  return (
    <section className="address-book">
      {/* Header */}
      <div className="address-book__header">
        <div>
          <h1 className="address-book__title">Địa chỉ nhận hàng</h1>
          <p className="address-book__subtitle">
            Quản lý danh sách địa chỉ giao nông sản chuỗi lạnh (bảng <code>addresses</code> &bull; Customer.addresses)
          </p>
        </div>

        <button
          type="button"
          className="address-book__add-btn"
          onClick={() => setShowAddModal(true)}
        >
          <Plus size={16} />
          <span>Thêm địa chỉ mới</span>
        </button>
      </div>

      {/* Address cards list */}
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
                <MapPin size={14} className="address-item-card__pin" />
                <span>{addr.detailAddress}</span>
              </p>

              {addr.createdAt && (
                <span className="address-item-card__created">
                  Ngày tạo: {new Date(addr.createdAt).toLocaleDateString('vi-VN')}
                </span>
              )}
            </div>

            <div className="address-item-card__actions">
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
                title="Xóa địa chỉ"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Add Address Modal */}
      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div className="modal-container" style={{ maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Thêm địa chỉ nhận hàng mới</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowAddModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddNew}>
              <div className="modal-body" style={{ gap: '14px' }}>
                <div>
                  <label className="field-lbl">Tên người nhận (receiver_name) *</label>
                  <input
                    type="text"
                    className="personal-info__input"
                    placeholder="Ví dụ: Nguyễn Thị Mai"
                    value={receiverName}
                    onChange={(e) => setReceiverName(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label className="field-lbl">Số điện thoại nhận (receiver_phone) *</label>
                  <input
                    type="tel"
                    className="personal-info__input"
                    placeholder="Ví dụ: 0988 123 456"
                    value={receiverPhone}
                    onChange={(e) => setReceiverPhone(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label className="field-lbl">Địa chỉ chi tiết (detail_address) *</label>
                  <textarea
                    rows={3}
                    className="personal-info__input"
                    placeholder="Số nhà, tên đường, ngõ ngách, phường/xã, quận/huyện, tỉnh/thành phố..."
                    value={detailAddress}
                    onChange={(e) => setDetailAddress(e.target.value)}
                    required
                    style={{ resize: 'none' }}
                  />
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', color: '#334155' }}>
                  <input
                    type="checkbox"
                    checked={isDefault}
                    onChange={(e) => setIsDefault(e.target.checked)}
                  />
                  <span>Đặt làm địa chỉ nhận hàng mặc định</span>
                </label>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowAddModal(false)}
                >
                  Hủy
                </button>
                <button type="submit" className="btn-primary">
                  Lưu địa chỉ vào Database
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
