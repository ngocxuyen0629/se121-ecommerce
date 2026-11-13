import React, { useState } from 'react';
import { Calendar, CheckCircle2, Eye, Search } from 'lucide-react';
import type { AdminRefundItem, RefundStatus } from '../../types/admin';
import { AdminActionFormModal } from './AdminActionFormModal';
import { REFUND_REASON_LABELS } from './refundLabels';
import './AdminCertReview.css';

interface AdminRefundSectionProps {
  refunds: AdminRefundItem[];
  loading?: boolean;
  error?: string | null;
  onReload?: () => void;
  /** Ném lỗi nếu thất bại — lỗi hiển thị trong hộp thoại */
  onCompleteRefund: (id: number, refundTransactionCode: string, note?: string) => Promise<void>;
  /** Mở chi tiết đơn hàng liên quan */
  onViewOrder?: (orderId: number) => void;
}

const formatCurrency = (val: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);

// Danh sách yêu cầu hoàn tiền: admin chuyển tiền trả khách rồi đánh dấu hoàn tất kèm mã giao dịch
export const AdminRefundSection: React.FC<AdminRefundSectionProps> = ({
  refunds,
  loading,
  error,
  onReload,
  onCompleteRefund,
  onViewOrder,
}) => {
  const [filterStatus, setFilterStatus] = useState<RefundStatus | 'ALL'>('PENDING');
  const [searchQuery, setSearchQuery] = useState('');
  const [completing, setCompleting] = useState<AdminRefundItem | null>(null);

  const q = searchQuery.trim().toLowerCase();
  const filtered = refunds.filter(
    (r) =>
      (filterStatus === 'ALL' || r.status === filterStatus) &&
      (!q ||
        r.orderCode.toLowerCase().includes(q) ||
        (r.sourceTransactionCode ?? '').toLowerCase().includes(q) ||
        (r.refundTransactionCode ?? '').toLowerCase().includes(q) ||
        (r.senderName ?? '').toLowerCase().includes(q))
  );
  const countOf = (s: RefundStatus) => refunds.filter((r) => r.status === s).length;
  const pendingTotal = refunds.filter((r) => r.status === 'PENDING').reduce((sum, r) => sum + r.amount, 0);

  return (
    <div className="admin-section-container">
      <div className="admin-section-header">
        <div>
          <h1 className="admin-page-title">Hoàn Tiền Cho Khách</h1>
          <p className="admin-page-desc">
            Yêu cầu hoàn tiền được tạo tự động khi hủy đơn đã thanh toán hoặc khi khách chuyển khoản trùng / thừa / thiếu,
            hoặc do admin tạo trong chi tiết đơn. Chuyển tiền trả khách rồi đánh dấu hoàn tất kèm mã giao dịch.
            {pendingTotal > 0 && (
              <>
                {' '}
                Đang chờ hoàn: <b>{formatCurrency(pendingTotal)}</b>.
              </>
            )}
          </p>
        </div>
      </div>

      <div className="admin-filter-bar">
        <div className="admin-tabs-list">
          {(
            [
              { key: 'PENDING', label: `Chờ hoàn (${countOf('PENDING')})` },
              { key: 'COMPLETED', label: `Đã hoàn (${countOf('COMPLETED')})` },
              { key: 'ALL', label: `Tất cả (${refunds.length})` },
            ] as { key: RefundStatus | 'ALL'; label: string }[]
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              className={`admin-tab-btn ${filterStatus === t.key ? 'is-active' : ''}`}
              onClick={() => setFilterStatus(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="admin-filter-search">
          <Search size={15} className="admin-filter-search-icon" />
          <input
            type="text"
            placeholder="Tìm theo mã đơn, mã giao dịch, người chuyển..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="admin-input-sm"
          />
        </div>
      </div>

      {loading ? (
        <div className="acr-state">Đang tải danh sách hoàn tiền...</div>
      ) : error ? (
        <div className="acr-state acr-state--error">
          {error}
          {onReload && (
            <div>
              <button type="button" className="admin-btn admin-btn-outline admin-btn-sm" onClick={onReload}>
                Thử lại
              </button>
            </div>
          )}
        </div>
      ) : refunds.length === 0 ? (
        <div className="acr-state">Chưa có yêu cầu hoàn tiền nào.</div>
      ) : (
        <div className="admin-card">
          <div className="admin-table-responsive">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Mã Đơn Hàng</th>
                  <th>Số Tiền</th>
                  <th>Lý Do</th>
                  <th>Giao Dịch Gốc</th>
                  <th>Ngày Tạo</th>
                  <th>Trạng Thái</th>
                  <th>Thao Tác</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <span className="font-mono font-bold text-ink text-sm">{r.orderCode}</span>
                    </td>
                    <td className="font-bold text-leaf text-sm">{formatCurrency(r.amount)}</td>
                    <td className="text-xs">
                      <div className="font-semibold text-ink">{REFUND_REASON_LABELS[r.reason] ?? r.reason}</div>
                      {r.note && <div className="text-muted">{r.note}</div>}
                    </td>
                    <td className="text-xs">
                      <div className="font-mono">{r.sourceTransactionCode || '—'}</div>
                      {(r.senderName || r.senderAccount) && (
                        <div className="text-muted">
                          {r.senderName}
                          {r.senderAccount ? ` • ${r.senderAccount}` : ''}
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="text-xs font-mono text-muted flex items-center gap-1">
                        <Calendar size={11} />
                        {new Date(r.createdAt).toLocaleString('vi-VN')}
                      </div>
                    </td>
                    <td>
                      <span className={`admin-status-badge badge-${r.status === 'COMPLETED' ? 'green' : 'amber'}`}>
                        {r.status === 'COMPLETED' ? 'Đã hoàn' : 'Chờ hoàn'}
                      </span>
                      {r.status === 'COMPLETED' && (
                        <div className="text-xs text-muted mt-0.5">
                          <span className="font-mono">{r.refundTransactionCode}</span>
                          {r.completedAt && <div>{new Date(r.completedAt).toLocaleString('vi-VN')}</div>}
                          {r.completedBy && <div>bởi {r.completedBy}</div>}
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {r.status === 'PENDING' && (
                          <button
                            type="button"
                            className="admin-btn admin-btn-primary admin-btn-xs"
                            onClick={() => setCompleting(r)}
                          >
                            <CheckCircle2 size={13} className="mr-1" />
                            Đã chuyển trả
                          </button>
                        )}
                        {onViewOrder && (
                          <button
                            type="button"
                            className="admin-btn admin-btn-outline admin-btn-xs"
                            onClick={() => onViewOrder(r.orderId)}
                          >
                            <Eye size={13} className="mr-1" />
                            Đơn hàng
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-muted">
                      Không có yêu cầu hoàn tiền nào phù hợp.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {completing && (
        <AdminActionFormModal
          title="Xác nhận đã hoàn tiền"
          subject={
            <>
              Hoàn <b>{formatCurrency(completing.amount)}</b> cho đơn{' '}
              <b className="font-mono">{completing.orderCode}</b>
              <div className="text-xs text-muted mt-1">
                {REFUND_REASON_LABELS[completing.reason] ?? completing.reason}
                {completing.senderAccount ? ` • TK người chuyển: ${completing.senderAccount}` : ''}
              </div>
            </>
          }
          warning="Chỉ xác nhận sau khi đã chuyển tiền trả khách thành công."
          fields={[
            {
              name: 'refundTransactionCode',
              label: 'Mã giao dịch chuyển trả',
              required: true,
              maxLength: 100,
              placeholder: 'Mã giao dịch ngân hàng của lần chuyển trả',
            },
            { name: 'note', label: 'Ghi chú', type: 'textarea', maxLength: 500 },
          ]}
          confirmLabel="Đánh dấu đã hoàn"
          onClose={() => setCompleting(null)}
          onConfirm={async (v) => {
            await onCompleteRefund(completing.id, v.refundTransactionCode, v.note || undefined);
            setCompleting(null);
          }}
        />
      )}
    </div>
  );
};
