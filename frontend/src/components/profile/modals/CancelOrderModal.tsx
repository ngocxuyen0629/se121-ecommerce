import { useState, type FC } from 'react';
import { X, Loader2 } from 'lucide-react';
import type { Order } from '../../../types/profile';
// Dùng chung style modal (.modal-backdrop, .modal-container, .btn-primary...)
import './GpsTrackingModal.css';

interface CancelOrderModalProps {
  order: Order;
  onClose: () => void;
  /** Gọi API hủy đơn; ném lỗi nếu thất bại để modal hiện thông báo */
  onConfirm: (reason: string) => Promise<void>;
}

const OTHER_REASON = 'Lý do khác';
const REASONS = [
  'Tôi muốn đổi địa chỉ / thông tin nhận hàng',
  'Tôi đặt nhầm sản phẩm',
  'Tôi không còn nhu cầu',
  OTHER_REASON,
];
const MAX_REASON_LENGTH = 500;

export const CancelOrderModal: FC<CancelOrderModalProps> = ({ order, onClose, onConfirm }) => {
  const [selected, setSelected] = useState<string>('');
  const [otherText, setOtherText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reason = selected === OTHER_REASON ? otherText.trim() : selected;
  const canSubmit = reason.length > 0 && !submitting;

  const close = () => {
    if (!submitting) onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(reason);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Không thể hủy đơn hàng. Vui lòng thử lại!');
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={close} role="dialog" aria-modal="true">
      <div className="modal-container" style={{ maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">Hủy đơn hàng {order.orderCode}</h3>
          <button type="button" className="modal-close-btn" onClick={close} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <p style={{ margin: 0, fontSize: '13px', color: '#475569' }}>
              Vui lòng cho chúng tôi biết lý do bạn muốn hủy đơn. Nếu đơn đã thanh toán, tiền sẽ được hoàn lại cho bạn.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {REASONS.map((r) => (
                <label
                  key={r}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: `1px solid ${selected === r ? '#385723' : '#e2e8f0'}`,
                    background: selected === r ? '#f0fdf4' : '#ffffff',
                    fontSize: '13px',
                    color: '#334155',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="radio"
                    name="cancel-reason"
                    value={r}
                    checked={selected === r}
                    onChange={() => setSelected(r)}
                    disabled={submitting}
                  />
                  <span>{r}</span>
                </label>
              ))}
            </div>

            {selected === OTHER_REASON && (
              <textarea
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid #d1d5db',
                  fontSize: '13px',
                  boxSizing: 'border-box',
                  outline: 'none',
                  resize: 'none',
                }}
                rows={3}
                maxLength={MAX_REASON_LENGTH}
                placeholder="Nhập lý do hủy đơn..."
                value={otherText}
                onChange={(e) => setOtherText(e.target.value)}
                disabled={submitting}
                autoFocus
              />
            )}

            {error && (
              <p style={{ margin: 0, fontSize: '12.5px', color: '#b91c1c' }} role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={close} disabled={submitting}>
              Giữ đơn hàng
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={!canSubmit}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                background: '#b91c1c',
                borderColor: '#b91c1c',
                opacity: canSubmit ? 1 : 0.6,
                cursor: canSubmit ? 'pointer' : 'not-allowed',
              }}
            >
              {submitting && <Loader2 size={14} className="spin-icon" />}
              <span>Xác nhận hủy đơn</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
