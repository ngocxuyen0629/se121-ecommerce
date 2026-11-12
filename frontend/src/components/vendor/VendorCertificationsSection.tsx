import { useEffect, useMemo, useRef, useState, type FC, type FormEvent } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  CloudUpload,
  ExternalLink,
  FileText,
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { uploadService } from '../../services/uploadService';
import { VENDOR_CERTS_MOCK, vendorCertificationService } from '../../services/vendorCertificationService';
import {
  CERTIFICATION_LABEL,
  CERT_STATUS_LABEL,
  type Certification,
  type CertificationStatus,
  type VendorCertificationInfo,
  type VendorCertificationPayload,
} from '../../types/vendorProduct';
import './VendorProducts.css';
import './VendorCertifications.css';

const EXPIRING_DAYS = 30;
const DAY_MS = 86400000;

const formatDate = (iso?: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('vi-VN');
};

const today = () => new Date().toISOString().slice(0, 10);

/** Trạng thái hiển thị: chứng nhận đã duyệt nhưng quá hạn thì coi là Hết hạn */
const displayStatus = (c: VendorCertificationInfo): CertificationStatus =>
  c.status === 'APPROVED' && c.expiryDate && c.expiryDate < today() ? 'EXPIRED' : c.status;

const daysLeft = (expiry?: string | null) =>
  expiry ? Math.ceil((new Date(expiry).getTime() - Date.now()) / DAY_MS) : null;

/** Chỉ chứng nhận chưa được duyệt mới được sửa / xóa */
const isEditable = (c: VendorCertificationInfo) => c.status === 'PENDING' || c.status === 'REJECTED';

// ===================== Form nộp / sửa =====================

interface CertFormProps {
  cert: VendorCertificationInfo | null;
  onClose: () => void;
  onSubmit: (payload: VendorCertificationPayload) => Promise<void>;
}

interface CertFormState {
  certificationType: Certification;
  certificateCode: string;
  issuer: string;
  issueDate: string;
  expiryDate: string;
  documentUrl: string;
  documentName: string;
  scopeItems: string[];
}

type CertErrors = Partial<Record<keyof CertFormState, string>>;

const MAX_SCOPE_ITEMS = 30;
const MAX_SCOPE_LENGTH = 100;

const fileNameFromUrl = (url?: string | null) => (url ? decodeURIComponent(url.split('/').pop() || 'tai-lieu') : '');

const CertForm: FC<CertFormProps> = ({ cert, onClose, onSubmit }) => {
  const [form, setForm] = useState<CertFormState>({
    certificationType: cert?.type ?? 'VIETGAP',
    certificateCode: cert?.certificateCode ?? '',
    issuer: cert?.issuer ?? '',
    issueDate: cert?.issueDate ?? '',
    expiryDate: cert?.expiryDate ?? '',
    documentUrl: cert?.documentUrl ?? '',
    documentName: fileNameFromUrl(cert?.documentUrl),
    scopeItems: cert?.scopeItems ?? [],
  });
  const [scopeDraft, setScopeDraft] = useState('');
  const [errors, setErrors] = useState<CertErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Esc để đóng
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !submitting && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, submitting]);

  const set = <K extends keyof CertFormState>(key: K, value: CertFormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  /** Thêm 1 hoặc nhiều sản phẩm (cho phép dán danh sách ngăn cách bằng dấu phẩy / xuống dòng) */
  const addScopeItems = () => {
    const incoming = scopeDraft
      .split(/[,;\n]/)
      .map((s) => s.trim().replace(/\s+/g, ' '))
      .filter(Boolean);
    if (!incoming.length) return;
    if (incoming.some((s) => s.length > MAX_SCOPE_LENGTH)) {
      setErrors((e) => ({ ...e, scopeItems: `Mỗi sản phẩm tối đa ${MAX_SCOPE_LENGTH} ký tự` }));
      return;
    }
    const existing = new Set(form.scopeItems.map((s) => s.toLowerCase()));
    const merged = [...form.scopeItems];
    incoming.forEach((s) => {
      if (!existing.has(s.toLowerCase())) {
        existing.add(s.toLowerCase());
        merged.push(s);
      }
    });
    if (merged.length > MAX_SCOPE_ITEMS) {
      setErrors((e) => ({ ...e, scopeItems: `Tối đa ${MAX_SCOPE_ITEMS} sản phẩm` }));
      return;
    }
    set('scopeItems', merged);
    setScopeDraft('');
  };

  const removeScopeItem = (item: string) => set('scopeItems', form.scopeItems.filter((s) => s !== item));

  const handleFile = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    setFormError(null);
    try {
      const uploaded = await uploadService.upload(file, 'CERTIFICATION');
      setForm((f) => ({ ...f, documentUrl: uploaded.url, documentName: uploaded.fileName }));
    } catch (err) {
      // Chế độ xem thử: không có backend/Cloudinary thì dùng tệp cục bộ
      if (VENDOR_CERTS_MOCK) setForm((f) => ({ ...f, documentUrl: URL.createObjectURL(file), documentName: file.name }));
      else setFormError(err instanceof Error ? err.message : 'Tải tệp thất bại');
    } finally {
      setUploading(false);
      setErrors((e) => ({ ...e, documentUrl: undefined }));
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: CertErrors = {};
    if (!form.certificateCode.trim()) errs.certificateCode = 'Vui lòng nhập mã chứng nhận';
    if (!form.documentUrl) errs.documentUrl = 'Vui lòng tải lên bản scan / ảnh giấy chứng nhận';
    if (form.scopeItems.length === 0) {
      errs.scopeItems = scopeDraft.trim()
        ? 'Bấm "Thêm" để thêm sản phẩm vào danh sách'
        : 'Vui lòng ghi ít nhất 1 sản phẩm có trong giấy chứng nhận';
    }
    if (form.issueDate && form.issueDate > today()) errs.issueDate = 'Ngày cấp không được ở tương lai';
    if (form.issueDate && form.expiryDate && form.expiryDate <= form.issueDate) {
      errs.expiryDate = 'Ngày hết hạn phải sau ngày cấp';
    } else if (form.expiryDate && form.expiryDate < today()) {
      errs.expiryDate = 'Chứng nhận đã hết hạn, không thể nộp';
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSubmitting(true);
    setFormError(null);
    try {
      await onSubmit({
        certificationType: form.certificationType,
        certificateCode: form.certificateCode.trim(),
        issuer: form.issuer.trim() || undefined,
        issueDate: form.issueDate || undefined,
        expiryDate: form.expiryDate || undefined,
        documentUrl: form.documentUrl,
        scopeItems: form.scopeItems,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Nộp chứng nhận thất bại');
      setSubmitting(false);
    }
  };

  const fieldClass = (key: keyof CertFormState) => `vprod-input ${errors[key] ? 'vprod-input--error' : ''}`;
  const errorText = (key: keyof CertFormState) =>
    errors[key] ? <span className="vprod-field-error">{errors[key]}</span> : null;

  return (
    <div className="vprod-modal-backdrop" onClick={() => !submitting && onClose()}>
      <form
        className="vprod-modal vcert-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="vcert-form-title"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        noValidate
      >
        <div className="vcert-modal__head">
          <h2 id="vcert-form-title" className="vprod-group__title">
            {cert ? 'Sửa và nộp lại chứng nhận' : 'Nộp chứng nhận mới'}
          </h2>
          <button type="button" className="vprod-icon-btn" aria-label="Đóng" onClick={onClose} disabled={submitting}>
            <X size={18} />
          </button>
        </div>

        {cert?.status === 'REJECTED' && cert.rejectionReason && (
          <div className="vcert-reason">
            <strong>Lý do bị từ chối:</strong> {cert.rejectionReason}
          </div>
        )}
        {formError && (
          <div className="vprod-alert" role="alert">
            {formError}
          </div>
        )}

        <div className="vcert-modal__body">
          <div className="vprod-row">
            <label className="vprod-field">
              <span className="vprod-label">
                Loại chứng nhận <em>*</em>
              </span>
              <select
                className="vprod-input"
                value={form.certificationType}
                onChange={(e) => set('certificationType', e.target.value as Certification)}
              >
                {(Object.keys(CERTIFICATION_LABEL) as Certification[]).map((c) => (
                  <option key={c} value={c}>
                    {CERTIFICATION_LABEL[c]}
                  </option>
                ))}
              </select>
            </label>
            <label className="vprod-field">
              <span className="vprod-label">
                Mã chứng nhận <em>*</em>
              </span>
              <input
                className={fieldClass('certificateCode')}
                value={form.certificateCode}
                placeholder="VD: VG-LD-2025-0141"
                onChange={(e) => set('certificateCode', e.target.value)}
              />
              {errorText('certificateCode')}
            </label>
          </div>

          <label className="vprod-field">
            <span className="vprod-label">Đơn vị cấp</span>
            <input
              className="vprod-input"
              value={form.issuer}
              placeholder="VD: Sở NN&PTNT Lâm Đồng"
              onChange={(e) => set('issuer', e.target.value)}
            />
          </label>

          <div className="vprod-row">
            <label className="vprod-field">
              <span className="vprod-label">Ngày cấp</span>
              <input
                type="date"
                className={fieldClass('issueDate')}
                value={form.issueDate}
                max={today()}
                onChange={(e) => set('issueDate', e.target.value)}
              />
              {errorText('issueDate')}
            </label>
            <label className="vprod-field">
              <span className="vprod-label">Ngày hết hạn</span>
              <input
                type="date"
                className={fieldClass('expiryDate')}
                value={form.expiryDate}
                min={form.issueDate || today()}
                onChange={(e) => set('expiryDate', e.target.value)}
              />
              {errorText('expiryDate')}
            </label>
          </div>

          <div className="vprod-field">
            <span className="vprod-label">
              Bản scan / ảnh giấy chứng nhận <em>*</em>
            </span>
            <input
              ref={fileRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              hidden
              onChange={(e) => void handleFile(e.target.files?.[0])}
            />
            {form.documentUrl ? (
              <div className="vcert-file">
                <FileText size={20} />
                <span className="vcert-file__name" title={form.documentName}>
                  {form.documentName || 'Tài liệu chứng nhận'}
                </span>
                <a href={form.documentUrl} target="_blank" rel="noreferrer" className="vcert-link">
                  Xem
                </a>
                <button
                  type="button"
                  className="vcert-link"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                >
                  {uploading ? 'Đang tải...' : 'Thay tệp'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                className={`vcert-drop ${errors.documentUrl ? 'vcert-drop--error' : ''}`}
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? <LoaderCircle size={22} className="vendor-channel__spinner" /> : <CloudUpload size={22} />}
                <strong>{uploading ? 'Đang tải tệp lên...' : 'Bấm để chọn tệp'}</strong>
                <span>PDF, JPG, PNG hoặc WEBP · tối đa 10MB</span>
              </button>
            )}
            {errorText('documentUrl')}
          </div>

          <div className="vprod-field">
            <label className="vprod-label" htmlFor="vcert-scope-input">
              Sản phẩm ghi trên giấy chứng nhận <em>*</em>
            </label>
            <div className="vcert-scope-input">
              <input
                id="vcert-scope-input"
                className={fieldClass('scopeItems')}
                value={scopeDraft}
                placeholder="VD: Cải bó xôi, Xà lách"
                onChange={(e) => {
                  setScopeDraft(e.target.value);
                  if (errors.scopeItems) setErrors((er) => ({ ...er, scopeItems: undefined }));
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addScopeItems();
                  }
                }}
              />
              <button
                type="button"
                className="vendor-channel__btn vendor-channel__btn--ghost vcert-scope-add"
                onClick={addScopeItems}
              >
                <Plus size={15} /> Thêm
              </button>
            </div>
            {form.scopeItems.length > 0 && (
              <ul className="vcert-scope-list">
                {form.scopeItems.map((item) => (
                  <li key={item} className="vcert-scope-chip">
                    <span>{item}</span>
                    <button type="button" aria-label={`Bỏ ${item}`} onClick={() => removeScopeItem(item)}>
                      <X size={12} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {errorText('scopeItems')}
            <span className="vprod-hint">
              Ghi đúng tên sản phẩm như trên giấy (có thể dán nhiều tên, ngăn cách bằng dấu phẩy). Quản trị viên sẽ đối
              chiếu danh sách này với tài liệu, và chỉ những sản phẩm trong danh sách mới được gắn chứng nhận.
            </span>
          </div>

          <p className="vprod-hint">
            Chứng nhận sẽ được quản trị viên xét duyệt trước khi bạn gắn được vào sản phẩm.
          </p>
        </div>

        <div className="vprod-modal__actions">
          <button
            type="button"
            className="vendor-channel__btn vendor-channel__btn--ghost"
            onClick={onClose}
            disabled={submitting}
          >
            Hủy
          </button>
          <button
            type="submit"
            className="vendor-channel__btn vendor-channel__btn--primary"
            disabled={submitting || uploading}
          >
            {submitting && <LoaderCircle size={16} className="vendor-channel__spinner" />}
            {cert ? 'Nộp lại' : 'Nộp chứng nhận'}
          </button>
        </div>
      </form>
    </div>
  );
};

// ===================== Danh sách =====================

type FormView = { mode: 'closed' } | { mode: 'create' } | { mode: 'edit'; cert: VendorCertificationInfo };

export const VendorCertificationsSection: FC = () => {
  const [certs, setCerts] = useState<VendorCertificationInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formView, setFormView] = useState<FormView>({ mode: 'closed' });
  const [pendingDelete, setPendingDelete] = useState<VendorCertificationInfo | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    vendorCertificationService
      .list()
      .then((items) => active && setCerts(items))
      .catch((err) => active && setLoadError(err instanceof Error ? err.message : 'Không tải được chứng nhận'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // Cần xử lý trước: bị từ chối, sắp hết hạn, hết hạn
  const sorted = useMemo(() => {
    const rank: Record<CertificationStatus, number> = { REJECTED: 0, PENDING: 1, APPROVED: 2, EXPIRED: 3 };
    return [...certs].sort((a, b) => rank[displayStatus(a)] - rank[displayStatus(b)]);
  }, [certs]);

  const summary = useMemo(() => {
    const s = { APPROVED: 0, PENDING: 0, REJECTED: 0, EXPIRED: 0, expiring: 0 };
    certs.forEach((c) => {
      const st = displayStatus(c);
      s[st] += 1;
      const left = daysLeft(c.expiryDate);
      if (st === 'APPROVED' && left !== null && left <= EXPIRING_DAYS) s.expiring += 1;
    });
    return s;
  }, [certs]);

  const handleSubmit = async (payload: VendorCertificationPayload) => {
    if (formView.mode === 'edit') {
      const updated = await vendorCertificationService.update(formView.cert.id, payload);
      setCerts((list) => list.map((c) => (c.id === updated.id ? updated : c)));
      setToast('Đã nộp lại chứng nhận, vui lòng chờ duyệt');
    } else {
      const created = await vendorCertificationService.create(payload);
      setCerts((list) => [created, ...list]);
      setToast('Đã nộp chứng nhận, vui lòng chờ duyệt');
    }
    setFormView({ mode: 'closed' });
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await vendorCertificationService.remove(pendingDelete.id);
      setCerts((list) => list.filter((c) => c.id !== pendingDelete.id));
      setToast('Đã xóa chứng nhận');
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Xóa thất bại');
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  };

  return (
    <>
      <header className="vendor-channel__page-head">
        <div>
          <h1 className="vendor-channel__page-title">Chứng nhận</h1>
          <p className="vendor-channel__page-desc">
            Nộp giấy chứng nhận VietGAP, GlobalGAP, OCOP, hữu cơ… Sau khi được duyệt, bạn có thể gắn chứng nhận vào sản
            phẩm và hiển thị trên trang truy xuất nguồn gốc.
          </p>
        </div>
        <button
          type="button"
          className="vendor-channel__btn vendor-channel__btn--primary"
          onClick={() => setFormView({ mode: 'create' })}
        >
          <Plus size={16} /> Nộp chứng nhận
        </button>
      </header>

      {VENDOR_CERTS_MOCK && (
        <div className="vprod-mock-note">
          Đang dùng <strong>dữ liệu mẫu</strong> để xem giao diện — thay đổi sẽ mất khi tải lại trang.
        </div>
      )}

      {!loading && certs.length > 0 && (
        <div className="vcert-summary">
          <span className="vcert-summary__item">
            <strong>{summary.APPROVED}</strong> đã duyệt
          </span>
          <span className="vcert-summary__item">
            <strong>{summary.PENDING}</strong> chờ duyệt
          </span>
          {summary.REJECTED > 0 && (
            <span className="vcert-summary__item vcert-summary__item--danger">
              <strong>{summary.REJECTED}</strong> bị từ chối
            </span>
          )}
          {summary.expiring > 0 && (
            <span className="vcert-summary__item vcert-summary__item--warn">
              <strong>{summary.expiring}</strong> sắp hết hạn
            </span>
          )}
        </div>
      )}

      {loading ? (
        <section className="vendor-channel__panel vprod-state">
          <LoaderCircle size={26} className="vendor-channel__spinner" />
          <span>Đang tải chứng nhận...</span>
        </section>
      ) : loadError ? (
        <section className="vendor-channel__panel vprod-state vprod-state--error">{loadError}</section>
      ) : certs.length === 0 ? (
        <section className="vendor-channel__panel vprod-state">
          <span className="vendor-channel__center-icon">
            <BadgeCheck size={26} />
          </span>
          <strong>Chưa có chứng nhận nào</strong>
          <span>Nộp chứng nhận để tăng uy tín và gắn nhãn chất lượng cho sản phẩm.</span>
          <button
            type="button"
            className="vendor-channel__btn vendor-channel__btn--primary"
            onClick={() => setFormView({ mode: 'create' })}
          >
            <Plus size={16} /> Nộp chứng nhận
          </button>
        </section>
      ) : (
        <div className="vcert-grid">
          {sorted.map((c) => {
            const st = displayStatus(c);
            const left = daysLeft(c.expiryDate);
            const expiring = st === 'APPROVED' && left !== null && left <= EXPIRING_DAYS;
            const issued = formatDate(c.issueDate);
            const expiry = formatDate(c.expiryDate);
            return (
              <article key={c.id} className={`vcert-card vcert-card--${st.toLowerCase()}`}>
                <div className="vcert-card__top">
                  <span className="vcert-card__icon">
                    <BadgeCheck size={22} />
                  </span>
                  <div className="vcert-card__title">
                    <h2>{CERTIFICATION_LABEL[c.type]}</h2>
                    <span className="vprod-meta">{c.certificateCode}</span>
                  </div>
                  <span className={`vcert-status vcert-status--${st.toLowerCase()}`}>{CERT_STATUS_LABEL[st]}</span>
                </div>

                <dl className="vcert-card__info">
                  <div>
                    <dt>Đơn vị cấp</dt>
                    <dd>{c.issuer || '—'}</dd>
                  </div>
                  <div>
                    <dt>Ngày cấp</dt>
                    <dd>{issued || '—'}</dd>
                  </div>
                  <div>
                    <dt>Hết hạn</dt>
                    <dd>{expiry || 'Không thời hạn'}</dd>
                  </div>
                </dl>

                {c.scopeItems.length > 0 && (
                  <div className="vcert-card__scope">
                    <span className="vcert-card__scope-label">Sản phẩm trong chứng nhận ({c.scopeItems.length})</span>
                    <ul className="vcert-scope-list">
                      {c.scopeItems.slice(0, 6).map((item) => (
                        <li key={item} className="vcert-scope-chip vcert-scope-chip--static">
                          {item}
                        </li>
                      ))}
                      {c.scopeItems.length > 6 && (
                        <li className="vcert-scope-chip vcert-scope-chip--more" title={c.scopeItems.slice(6).join(', ')}>
                          +{c.scopeItems.length - 6}
                        </li>
                      )}
                    </ul>
                  </div>
                )}

                {expiring && (
                  <p className="vcert-note vcert-note--warn">
                    <AlertTriangle size={14} /> Còn {left} ngày hết hạn — hãy nộp chứng nhận gia hạn.
                  </p>
                )}
                {st === 'REJECTED' && (
                  <p className="vcert-note vcert-note--danger">
                    <AlertTriangle size={14} /> {c.rejectionReason || 'Chứng nhận bị từ chối.'}
                  </p>
                )}
                {st === 'PENDING' && <p className="vcert-note">Đang chờ quản trị viên xét duyệt.</p>}

                <div className="vcert-card__actions">
                  {c.documentUrl && (
                    <a href={c.documentUrl} target="_blank" rel="noreferrer" className="vcert-link">
                      <ExternalLink size={14} /> Xem tài liệu
                    </a>
                  )}
                  {isEditable(c) && (
                    <span className="vcert-card__edit">
                      <button
                        type="button"
                        className="vprod-icon-btn"
                        title={st === 'REJECTED' ? 'Sửa và nộp lại' : 'Sửa'}
                        aria-label={`Sửa chứng nhận ${c.certificateCode}`}
                        onClick={() => setFormView({ mode: 'edit', cert: c })}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        className="vprod-icon-btn vprod-icon-btn--danger"
                        title="Xóa"
                        aria-label={`Xóa chứng nhận ${c.certificateCode}`}
                        onClick={() => setPendingDelete(c)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {formView.mode !== 'closed' && (
        <CertForm
          key={formView.mode === 'edit' ? formView.cert.id : 'new'}
          cert={formView.mode === 'edit' ? formView.cert : null}
          onClose={() => setFormView({ mode: 'closed' })}
          onSubmit={handleSubmit}
        />
      )}

      {pendingDelete && (
        <div className="vprod-modal-backdrop" onClick={() => !deleting && setPendingDelete(null)}>
          <div
            className="vprod-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="vcert-delete-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="vcert-delete-title" className="vprod-group__title">
              Xóa chứng nhận?
            </h2>
            <p className="vendor-channel__card-text">
              Chứng nhận {CERTIFICATION_LABEL[pendingDelete.type]} “{pendingDelete.certificateCode}” sẽ bị xóa khỏi hồ
              sơ gian hàng.
            </p>
            <div className="vprod-modal__actions">
              <button
                type="button"
                className="vendor-channel__btn vendor-channel__btn--ghost"
                onClick={() => setPendingDelete(null)}
                disabled={deleting}
              >
                Hủy
              </button>
              <button
                type="button"
                className="vendor-channel__btn vprod-btn-danger"
                disabled={deleting}
                onClick={() => void confirmDelete()}
              >
                <Trash2 size={16} /> Xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="vprod-toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
};

export default VendorCertificationsSection;
