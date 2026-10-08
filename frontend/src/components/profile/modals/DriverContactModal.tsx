import { useState, type FC } from 'react';
import { X, Phone, Truck, Send } from 'lucide-react';
import type { Order } from '../../../types/profile';

interface DriverContactModalProps {
  order: Order;
  onClose: () => void;
  onSendMessage: (msg: string) => void;
}

export const DriverContactModal: FC<DriverContactModalProps> = ({
  order,
  onClose,
  onSendMessage,
}) => {
  const coldData = order.coldChainData;
  const [note, setNote] = useState('');

  if (!coldData) return null;

  const quickNotes = [
    'Giao hàng gọi trước 5 phút giúp mình',
    'Gửi bảo vệ sảnh chung cư giúp mình',
    'Mình đang ở nhà, bấm chuông nhé',
    'Thùng lạnh giữ nguyên niêm phong giúp mình',
  ];

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (note.trim()) {
      onSendMessage(note);
      onClose();
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-container" style={{ maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">Liên hệ tài xế chuỗi lạnh</h3>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {/* Driver profile card */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '12px',
            padding: '14px 16px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{
                width: '42px',
                height: '42px',
                borderRadius: '50%',
                background: '#dcfce7',
                color: '#15803d',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
                <Truck size={22} />
              </div>
              <div>
                <strong style={{ display: 'block', fontSize: '14px', color: '#0f172a' }}>
                  {coldData.driverName}
                </strong>
                <span style={{ fontSize: '12px', color: '#64748b' }}>
                  Biển số xe: {coldData.truckPlate} &bull; Chuỗi lạnh 3.6°C
                </span>
              </div>
            </div>

            <a
              href={`tel:${coldData.driverPhone}`}
              style={{
                background: '#15803d',
                color: '#ffffff',
                padding: '8px 14px',
                borderRadius: '8px',
                fontSize: '12.5px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                textDecoration: 'none',
              }}
            >
              <Phone size={14} />
              <span>Gọi ngay</span>
            </a>
          </div>

          {/* Quick note to driver */}
          <form onSubmit={handleSend} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <label style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>
              Gửi lời nhắn trực tiếp tới tài xế:
            </label>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {quickNotes.map((q) => (
                <button
                  key={q}
                  type="button"
                  style={{
                    fontSize: '11.5px',
                    padding: '4px 10px',
                    borderRadius: '9999px',
                    border: '1px solid #e2e8f0',
                    background: '#ffffff',
                    cursor: 'pointer',
                    color: '#475569',
                  }}
                  onClick={() => setNote(q)}
                >
                  {q}
                </button>
              ))}
            </div>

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
              placeholder="Nhập ghi chú giao nhận..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />

            <button
              type="submit"
              className="btn-primary"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
            >
              <Send size={14} />
              <span>Gửi lời nhắn tới tài xế</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
