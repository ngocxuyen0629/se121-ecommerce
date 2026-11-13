import React, { useEffect, useState } from 'react';
import { CheckCircle2, LoaderCircle, X } from 'lucide-react';
import './AdminCertReview.css';

export interface AdminActionField {
  name: string;
  label: string;
  type?: 'text' | 'number' | 'textarea';
  required?: boolean;
  placeholder?: string;
  maxLength?: number;
  /** Gợi ý ngắn dưới ô nhập */
  hint?: string;
  defaultValue?: string;
}

interface AdminActionFormModalProps {
  title: string;
  /** Mô tả đối tượng đang thao tác (mã đơn, số tiền...) */
  subject: React.ReactNode;
  warning?: string;
  fields?: AdminActionField[];
  confirmLabel: string;
  danger?: boolean;
  onClose: () => void;
  /** Ném lỗi nếu thất bại — lỗi được hiển thị trong hộp thoại */
  onConfirm: (values: Record<string, string>) => Promise<void>;
}

// Hộp thoại xác nhận thao tác có ô nhập (mã giao dịch, số tiền, lý do...)
export const AdminActionFormModal: React.FC<AdminActionFormModalProps> = ({
  title,
  subject,
  warning,
  fields = [],
  confirmLabel,
  danger,
  onClose,
  onConfirm,
}) => {
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map((f) => [f.name, f.defaultValue ?? '']))
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !submitting && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, submitting]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const missing = fields.find((f) => f.required && !values[f.name]?.trim());
    if (missing) {
      setError(`Vui lòng nhập ${missing.label.toLowerCase()}.`);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const trimmed = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()]));
      await onConfirm(trimmed);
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
        aria-labelledby="admin-action-title"
        onClick={(e) => e.stopPropagation()}
      >
        <form onSubmit={submit}>
          <div className="admin-modal-header">
            <h2 id="admin-action-title" className="admin-modal-title">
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

            {fields.map((f, idx) => {
              const id = `admin-action-${f.name}`;
              const value = values[f.name] ?? '';
              const onChange = (v: string) => {
                setValues((prev) => ({ ...prev, [f.name]: v }));
                if (error) setError(null);
              };
              return (
                <div key={f.name} className="admin-form-group mt-3">
                  <label className="admin-form-label" htmlFor={id}>
                    {f.label} {f.required && <span className="admin-form-label-required">*</span>}
                  </label>
                  {f.type === 'textarea' ? (
                    <textarea
                      id={id}
                      className="admin-form-textarea"
                      rows={3}
                      maxLength={f.maxLength}
                      value={value}
                      placeholder={f.placeholder}
                      onChange={(e) => onChange(e.target.value)}
                      autoFocus={idx === 0}
                    />
                  ) : (
                    <input
                      id={id}
                      type={f.type === 'number' ? 'number' : 'text'}
                      min={f.type === 'number' ? 0 : undefined}
                      className="admin-form-input"
                      maxLength={f.maxLength}
                      value={value}
                      placeholder={f.placeholder}
                      onChange={(e) => onChange(e.target.value)}
                      autoFocus={idx === 0}
                    />
                  )}
                  {f.hint && <span className="acr-counter">{f.hint}</span>}
                </div>
              );
            })}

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
              className={`admin-btn admin-btn-sm acr-btn ${danger ? 'admin-btn-red' : 'admin-btn-primary'}`}
              disabled={submitting}
            >
              {submitting ? <LoaderCircle size={14} className="acr-spin" /> : <CheckCircle2 size={14} />}
              {confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
