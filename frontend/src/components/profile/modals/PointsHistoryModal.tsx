import type { FC } from 'react';
import { X, Award, TrendingUp, Sparkles, ShoppingBag, Star } from 'lucide-react';
import type { PointTransactionItem } from '../../../types/profile';
import './PointsHistoryModal.css';

interface PointsHistoryModalProps {
  points: number;
  totalSpent: number;
  tier: string;
  transactions?: PointTransactionItem[];
  onClose: () => void;
}

export const PointsHistoryModal: FC<PointsHistoryModalProps> = ({
  points,
  totalSpent,
  tier,
  transactions = [],
  onClose,
}) => {
  const getIcon = (type: PointTransactionItem['type']) => {
    switch (type) {
      case 'EARN_ORDER':
        return <ShoppingBag size={14} className="text-forest" />;
      case 'EARN_REVIEW':
        return <Star size={14} className="text-amber" />;
      case 'REDEEM_ORDER':
        return <TrendingUp size={14} className="text-blue" />;
      default:
        return <Sparkles size={14} className="text-forest" />;
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-container points-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <div className="points-modal__title-group">
            <span className="points-modal__badge">
              <Award size={12} /> BẢNG LỊCH SỬ BIẾN ĐỘNG ĐIỂM
            </span>
            <h3 className="modal-title">Lịch sử tích lũy điểm Sen Xanh (PointTransaction)</h3>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="modal-body">
          {/* Summary Banner */}
          <div className="points-summary-card">
            <div className="points-summary-item">
              <span className="lbl">Điểm khả dụng</span>
              <strong className="val text-forest">{points.toLocaleString('vi-VN')} điểm</strong>
              <span className="sub">Quy đổi: {(points * 100).toLocaleString('vi-VN')} đ</span>
            </div>
            <div className="points-summary-divider" />
            <div className="points-summary-item">
              <span className="lbl">Hạng hội viên</span>
              <strong className="val text-amber">{tier}</strong>
              <span className="sub">Ưu tiên đơn chuỗi lạnh</span>
            </div>
            <div className="points-summary-divider" />
            <div className="points-summary-item">
              <span className="lbl">Tổng chi tiêu</span>
              <strong className="val">{totalSpent.toLocaleString('vi-VN')} đ</strong>
              <span className="sub">Xét thăng hạng tự động</span>
            </div>
          </div>

          {/* Transactions List */}
          <div className="points-list-wrapper">
            <h4 className="points-list-title">Chi tiết giao dịch tích / tiêu điểm gần đây</h4>
            <div className="points-list">
              {transactions.length > 0 ? (
                transactions.map((tx) => (
                  <div key={tx.id} className="points-item">
                    <div className="points-item__icon-wrap">
                      {getIcon(tx.type)}
                    </div>
                    <div className="points-item__info">
                      <strong className="points-item__desc">{tx.description}</strong>
                      <span className="points-item__date">
                        {new Date(tx.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} &bull;{' '}
                        {new Date(tx.createdAt).toLocaleDateString('vi-VN')}
                      </span>
                    </div>
                    <div className="points-item__amount">
                      <span className={tx.amount > 0 ? 'text-forest' : 'text-danger'}>
                        {tx.amount > 0 ? `+${tx.amount}` : tx.amount} điểm
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <p style={{ textAlign: 'center', color: '#64748b', fontSize: '13px', padding: '20px 0' }}>
                  Chưa có giao dịch tích điểm nào.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="modal-footer">
          <button type="button" className="btn-primary" onClick={onClose}>
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
