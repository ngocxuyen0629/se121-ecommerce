import React, { useEffect, useState } from 'react';
import { CheckCircle2, LoaderCircle, X, XCircle } from 'lucide-react';
import './AdminCertReview.css';

interface AdminReviewDecisionModalProps {
  mode: 'approve' | 'reject';
  title: string;
  /** Mô tả đối tượng đang duyệt (tên sản phẩm, mã chứng nhận...) */
  subject: React.ReactNode;
  /** Cảnh báo thêm, vd "Hủy duyệt sẽ ẩn chứng nhận khỏi mọi sản phẩm" */
  warning?: string;
  /** Lý do gợi ý để chọn nhanh khi từ chối */
  presetReasons?: string[];
  onClose: () => void;
  /** Ném lỗi nếu thất bại — lỗi được hiển thị trong hộp thoại */
  onConfirm: (reason?: string) => Promise<void>;
}

const MAX_REASON = 500;

export const AdminReviewDecisionModal: React.FC<AdminReviewDecisionModalProps> = ({
  mode,
  title,
  subject,
  warning,
  presetReasons = [],
  onClose,
  onConfirm,
}) => {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isReject = mode === 'reject';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !submitting && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, submitting]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReject && !reason.trim()) {
      setError('Vui lòng nhập lý do từ chối để nhà vườn biết cần sửa gì.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(isReject ? reason.trim() : undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Thao tác thất bại, vui lòng thử lại.');
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-modal-backdrop" onClick={() => !submitting && onClose()}>
      <div
        className="admin-modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-review-title"
        onClick={(e) => e.stopPropagation()}
      >
        <form onSubmit={submit}>
          <div className="admin-modal-header">
            <h2 id="admin-review-title" className="admin-modal-title">
              {title}
            </h2>
            <button
              type="button"
              className="admin-modal-close-btn"
              aria-label="Đóng"
              onClick={onClose}
              disabled={submitting}
            >
              <X size={16} />
            </button>
          </div>

          <div className="admin-modal-body">
            <div className="acr-subject">{subject}</div>

            {warning && <div className="acr-warning">{warning}</div>}

            {isReject && (
              <div className="admin-form-group mt-3">
                <label className="admin-form-label" htmlFor="admin-review-reason">
                  Lý do từ chối <span className="admin-form-label-required">*</span>
                </label>
                {presetReasons.length > 0 && (
                  <div className="acr-presets">
                    {presetReasons.map((r) => (
                      <button key={r} type="button" className="acr-preset" onClick={() => setReason(r)}>
                        {r}
                      </button>
                    ))}
                  </div>
                )}
                <textarea
                  id="admin-review-reason"
                  className="admin-form-textarea"
                  rows={4}
                  maxLength={MAX_REASON}
                  value={reason}
                  placeholder="Lý do sẽ được gửi cho nhà vườn"
                  onChange={(e) => {
                    setReason(e.target.value);
                    if (error) setError(null);
                  }}
                  autoFocus
                />
                <span className="acr-counter">
                  {reason.length}/{MAX_REASON}
                </span>
              </div>
            )}

            {error && (
              <div className="acr-error" role="alert">
                {error}
              </div>
            )}
          </div>

          <div className="admin-modal-footer">
            <button type="button" className="admin-btn admin-btn-outline admin-btn-sm" onClick={onClose} disabled={submitting}>
              Hủy
            </button>
            <button
              type="submit"
              className={`admin-btn admin-btn-sm acr-btn ${isReject ? 'admin-btn-red' : 'admin-btn-primary'}`}
              disabled={submitting}
            >
              {submitting ? (
                <LoaderCircle size={14} className="acr-spin" />
              ) : isReject ? (
                <XCircle size={14} />
              ) : (
                <CheckCircle2 size={14} />
              )}
              {isReject ? 'Xác nhận từ chối' : 'Xác nhận duyệt'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
