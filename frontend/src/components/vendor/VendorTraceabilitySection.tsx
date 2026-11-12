import { useCallback, useEffect, useMemo, useState, type FC, type FormEvent, type ReactNode } from 'react';
import {
  Bug,
  CalendarDays,
  Copy,
  Download,
  Droplets,
  ExternalLink,
  Eye,
  Leaf,
  LoaderCircle,
  Package,
  Pencil,
  Plus,
  QrCode,
  Scissors,
  Sprout,
  Trash2,
  Wheat,
  X,
} from 'lucide-react';
import { vendorProductService } from '../../services/vendorProductService';
import { vendorTraceabilityService } from '../../services/vendorTraceabilityService';
import { UNIT_LABEL, type ProductUnit, type VendorProduct } from '../../types/vendorProduct';
import {
  BATCH_STATUSES,
  BATCH_STATUS_LABEL,
  FARMING_ACTIVITY_LABEL,
  FARMING_ACTIVITY_TYPES,
  type BatchStatus,
  type FarmingActivityType,
  type FarmingLog,
  type FarmingLogRequest,
  type VendorBatch,
  type VendorBatchRequest,
} from '../../types/vendorTraceability';
import './VendorProducts.css';
import './VendorCertifications.css';
import './VendorTraceability.css';

// ===================== Tiện ích =====================

const formatDate = (iso?: string | null) => {
  if (!iso) return null;
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('vi-VN');
};

/** Ngày hôm nay theo giờ máy (yyyy-MM-dd) — không dùng toISOString để tránh lệch múi giờ */
const today = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const formatQty = (n?: number | null) =>
  n === null || n === undefined ? null : Number(n).toLocaleString('vi-VN', { maximumFractionDigits: 3 });

const unitLabel = (unit?: string | null) => (unit ? (UNIT_LABEL[unit as ProductUnit] ?? unit.toLowerCase()) : '');

const errMsg = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);

const BATCH_CODE_PATTERN = /^[A-Z0-9-]{3,50}$/;

const ACTIVITY_ICON: Record<FarmingActivityType, ReactNode> = {
  SOWING: <Sprout size={16} />,
  WATERING: <Droplets size={16} />,
  FERTILIZING: <Leaf size={16} />,
  PEST_CONTROL: <Bug size={16} />,
  WEEDING: <Scissors size={16} />,
  HARVESTING: <Wheat size={16} />,
  PACKAGING: <Package size={16} />,
};

const sortLogs = (logs: FarmingLog[]) =>
  [...logs].sort((a, b) => a.activityDate.localeCompare(b.activityDate) || a.id - b.id);

const StatusBadge: FC<{ status: BatchStatus }> = ({ status }) => (
  <span className={`vprod-status vtrace-status--${status.toLowerCase()}`}>{BATCH_STATUS_LABEL[status] ?? status}</span>
);

const ProductThumb: FC<{ src?: string | null; size?: 'sm' }> = ({ src, size }) =>
  src ? (
    <img className={`vprod-thumb ${size === 'sm' ? 'vtrace-thumb--sm' : ''}`} src={src} alt="" />
  ) : (
    <span className={`vprod-thumb vprod-thumb--empty ${size === 'sm' ? 'vtrace-thumb--sm' : ''}`} aria-hidden="true">
      <Package size={20} />
    </span>
  );

// ===================== Form tạo / sửa lô =====================

interface BatchFormProps {
  batch: VendorBatch | null;
  products: VendorProduct[];
  defaultProductId?: number | null;
  onClose: () => void;
  onSubmit: (payload: VendorBatchRequest) => Promise<void>;
}

interface BatchFormState {
  productId: string;
  batchCode: string;
  productionDate: string;
  harvestDate: string;
  expiryDate: string;
  quantity: string;
  remainingQuantity: string;
  status: BatchStatus;
}

type BatchErrors = Partial<Record<keyof BatchFormState, string>>;

const numText = (n?: number | null) => (n === null || n === undefined ? '' : String(n));

const BatchForm: FC<BatchFormProps> = ({ batch, products, defaultProductId, onClose, onSubmit }) => {
  const isEdit = Boolean(batch);
  const [form, setForm] = useState<BatchFormState>({
    productId: batch ? String(batch.productId) : defaultProductId ? String(defaultProductId) : '',
    batchCode: batch?.batchCode ?? '',
    productionDate: batch?.productionDate ?? '',
    harvestDate: batch?.harvestDate ?? '',
    expiryDate: batch?.expiryDate ?? '',
    quantity: numText(batch?.quantity),
    remainingQuantity: numText(batch?.remainingQuantity),
    status: batch?.status ?? 'PLANTED',
  });
  const [errors, setErrors] = useState<BatchErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !submitting && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, submitting]);

  const set = <K extends keyof BatchFormState>(key: K, value: BatchFormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const selectedProduct = products.find((p) => String(p.id) === form.productId);
  const unit = unitLabel(selectedProduct?.unit ?? batch?.unit);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: BatchErrors = {};
    const code = form.batchCode.trim().toUpperCase();
    const qty = form.quantity.trim() === '' ? undefined : Number(form.quantity);
    const remaining = form.remainingQuantity.trim() === '' ? undefined : Number(form.remainingQuantity);

    if (!form.productId) errs.productId = 'Vui lòng chọn sản phẩm';
    if (!isEdit && code && !BATCH_CODE_PATTERN.test(code)) {
      errs.batchCode = 'Mã lô gồm 3–50 ký tự: chữ cái không dấu, chữ số hoặc dấu gạch ngang';
    }
    if (form.productionDate && form.harvestDate && form.harvestDate < form.productionDate) {
      errs.harvestDate = 'Ngày thu hoạch không được trước ngày gieo trồng';
    }
    const expiryBase = form.harvestDate || form.productionDate;
    if (form.expiryDate && expiryBase && form.expiryDate < expiryBase) {
      errs.expiryDate = form.harvestDate
        ? 'Hạn sử dụng không được trước ngày thu hoạch'
        : 'Hạn sử dụng không được trước ngày gieo trồng';
    }
    if (qty !== undefined && (!Number.isFinite(qty) || qty < 0)) errs.quantity = 'Sản lượng phải là số không âm';
    if (remaining !== undefined && (!Number.isFinite(remaining) || remaining < 0)) {
      errs.remainingQuantity = 'Số lượng còn lại phải là số không âm';
    } else if (remaining !== undefined && qty !== undefined && Number.isFinite(qty) && remaining > qty) {
      errs.remainingQuantity = 'Số lượng còn lại không được lớn hơn sản lượng';
    } else if (remaining !== undefined && qty === undefined) {
      errs.quantity = 'Nhập sản lượng trước khi nhập số lượng còn lại';
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSubmitting(true);
    setFormError(null);
    try {
      await onSubmit({
        productId: Number(form.productId),
        batchCode: isEdit ? batch!.batchCode : code || undefined,
        productionDate: form.productionDate || undefined,
        harvestDate: form.harvestDate || undefined,
        expiryDate: form.expiryDate || undefined,
        quantity: qty,
        remainingQuantity: remaining,
        status: form.status,
      });
    } catch (err) {
      setFormError(errMsg(err, isEdit ? 'Cập nhật lô thất bại' : 'Tạo lô thất bại'));
      setSubmitting(false);
    }
  };

  const fieldClass = (key: keyof BatchFormState) => `vprod-input ${errors[key] ? 'vprod-input--error' : ''}`;
  const errorText = (key: keyof BatchFormState) =>
    errors[key] ? <span className="vprod-field-error">{errors[key]}</span> : null;

  return (
    <div className="vprod-modal-backdrop vtrace-modal-layer" onClick={() => !submitting && onClose()}>
      <form
        className="vprod-modal vcert-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="vtrace-form-title"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        noValidate
      >
        <div className="vcert-modal__head">
          <h2 id="vtrace-form-title" className="vprod-group__title">
            {isEdit ? `Sửa lô ${batch!.batchCode}` : 'Tạo lô hàng mới'}
          </h2>
          <button type="button" className="vprod-icon-btn" aria-label="Đóng" onClick={onClose} disabled={submitting}>
            <X size={18} />
          </button>
        </div>

        {formError && (
          <div className="vprod-alert" role="alert">
            {formError}
          </div>
        )}

        <div className="vcert-modal__body">
          <label className="vprod-field">
            <span className="vprod-label">
              Sản phẩm <em>*</em>
            </span>
            <select
              className={fieldClass('productId')}
              value={form.productId}
              disabled={isEdit}
              onChange={(e) => set('productId', e.target.value)}
            >
              <option value="">— Chọn sản phẩm —</option>
              {isEdit && !selectedProduct && batch && <option value={String(batch.productId)}>{batch.productName}</option>}
              {products.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.name}
                </option>
              ))}
            </select>
            {errorText('productId')}
            {isEdit && <span className="vprod-hint">Không thể đổi sản phẩm của lô đã phát hành mã QR.</span>}
          </label>

          <label className="vprod-field">
            <span className="vprod-label">Mã lô</span>
            <input
              className={`${fieldClass('batchCode')} ${isEdit ? 'vtrace-input--readonly' : ''}`}
              value={form.batchCode}
              readOnly={isEdit}
              maxLength={50}
              placeholder="Để trống để tự sinh"
              onChange={(e) => set('batchCode', e.target.value.toUpperCase())}
            />
            {errorText('batchCode')}
            <span className="vprod-hint">
              {isEdit
                ? 'Mã QR của lô đã được phát hành nên không thể đổi mã lô.'
                : 'Chữ cái không dấu, chữ số và dấu gạch ngang, VD: CAICHUA-T11. Để trống, hệ thống sẽ tự tạo mã.'}
            </span>
          </label>

          <div className="vtrace-row3">
            <label className="vprod-field">
              <span className="vprod-label">Ngày gieo trồng</span>
              <input
                type="date"
                className={fieldClass('productionDate')}
                value={form.productionDate}
                max={form.harvestDate || undefined}
                onChange={(e) => set('productionDate', e.target.value)}
              />
              {errorText('productionDate')}
            </label>
            <label className="vprod-field">
              <span className="vprod-label">Ngày thu hoạch</span>
              <input
                type="date"
                className={fieldClass('harvestDate')}
                value={form.harvestDate}
                min={form.productionDate || undefined}
                max={form.expiryDate || undefined}
                onChange={(e) => set('harvestDate', e.target.value)}
              />
              {errorText('harvestDate')}
            </label>
            <label className="vprod-field">
              <span className="vprod-label">Hạn sử dụng</span>
              <input
                type="date"
                className={fieldClass('expiryDate')}
                value={form.expiryDate}
                min={form.harvestDate || form.productionDate || undefined}
                onChange={(e) => set('expiryDate', e.target.value)}
              />
              {errorText('expiryDate')}
            </label>
          </div>

          <div className="vprod-row">
            <label className="vprod-field">
              <span className="vprod-label">Sản lượng{unit ? ` (${unit})` : ''}</span>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                className={fieldClass('quantity')}
                value={form.quantity}
                placeholder="VD: 500"
                onChange={(e) => set('quantity', e.target.value)}
              />
              {errorText('quantity')}
            </label>
            <label className="vprod-field">
              <span className="vprod-label">Còn lại{unit ? ` (${unit})` : ''}</span>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                className={fieldClass('remainingQuantity')}
                value={form.remainingQuantity}
                placeholder={isEdit ? '' : 'Mặc định bằng sản lượng'}
                onChange={(e) => set('remainingQuantity', e.target.value)}
              />
              {errorText('remainingQuantity')}
            </label>
          </div>

          <label className="vprod-field">
            <span className="vprod-label">Trạng thái</span>
            <select
              className="vprod-input"
              value={form.status}
              onChange={(e) => set('status', e.target.value as BatchStatus)}
            >
              {BATCH_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {BATCH_STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </label>

          {!isEdit && (
            <p className="vprod-hint">
              Sau khi tạo, lô sẽ có một mã QR riêng. Hãy ghi nhật ký canh tác để người mua thấy quá trình trồng trọt khi
              quét mã.
            </p>
          )}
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
          <button type="submit" className="vendor-channel__btn vendor-channel__btn--primary" disabled={submitting}>
            {submitting && <LoaderCircle size={16} className="vendor-channel__spinner" />}
            {isEdit ? 'Lưu thay đổi' : 'Tạo lô'}
          </button>
        </div>
      </form>
    </div>
  );
};

// ===================== Form nhật ký canh tác (trong ngăn chi tiết) =====================

interface LogFormProps {
  log: FarmingLog | null;
  onCancel: () => void;
  onSubmit: (payload: FarmingLogRequest) => Promise<void>;
}

const LogForm: FC<LogFormProps> = ({ log, onCancel, onSubmit }) => {
  const [activityType, setActivityType] = useState<FarmingActivityType>(log?.activityType ?? 'SOWING');
  const [activityDate, setActivityDate] = useState(log?.activityDate ?? today());
  const [description, setDescription] = useState(log?.description ?? '');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activityDate) return setError('Vui lòng chọn ngày thực hiện');
    if (activityDate > today()) return setError('Ngày thực hiện không được ở tương lai');
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({ activityDate, activityType, description: description.trim() || undefined });
    } catch (err) {
      setError(errMsg(err, 'Lưu nhật ký thất bại'));
      setSubmitting(false);
    }
  };

  return (
    <form className="vtrace-logform" onSubmit={handleSubmit} noValidate>
      <div className="vprod-row">
        <label className="vprod-field">
          <span className="vprod-label">
            Hoạt động <em>*</em>
          </span>
          <select
            className="vprod-input"
            value={activityType}
            onChange={(e) => setActivityType(e.target.value as FarmingActivityType)}
          >
            {FARMING_ACTIVITY_TYPES.map((t) => (
              <option key={t} value={t}>
                {FARMING_ACTIVITY_LABEL[t]}
              </option>
            ))}
          </select>
        </label>
        <label className="vprod-field">
          <span className="vprod-label">
            Ngày thực hiện <em>*</em>
          </span>
          <input
            type="date"
            className="vprod-input"
            value={activityDate}
            max={today()}
            onChange={(e) => setActivityDate(e.target.value)}
          />
        </label>
      </div>
      <label className="vprod-field">
        <span className="vprod-label">Mô tả</span>
        <textarea
          className="vprod-input"
          rows={3}
          maxLength={1000}
          value={description}
          placeholder="VD: Bón phân hữu cơ vi sinh 20kg/1000m²"
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      {error && <span className="vprod-field-error">{error}</span>}
      <div className="vtrace-logform__actions">
        <button
          type="button"
          className="vendor-channel__btn vendor-channel__btn--ghost vtrace-btn-sm"
          onClick={onCancel}
          disabled={submitting}
        >
          Hủy
        </button>
        <button
          type="submit"
          className="vendor-channel__btn vendor-channel__btn--primary vtrace-btn-sm"
          disabled={submitting}
        >
          {submitting && <LoaderCircle size={14} className="vendor-channel__spinner" />}
          {log ? 'Lưu' : 'Thêm nhật ký'}
        </button>
      </div>
    </form>
  );
};

// ===================== Ngăn chi tiết lô =====================

interface BatchDrawerProps {
  batch: VendorBatch;
  /** Có hộp thoại khác đang mở → không đóng ngăn khi bấm Esc */
  blocked: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onLogCountChange: (batchId: number, count: number) => void;
  onToast: (msg: string) => void;
}

type LogView = { mode: 'closed' } | { mode: 'create' } | { mode: 'edit'; log: FarmingLog };

const BatchDrawer: FC<BatchDrawerProps> = ({
  batch,
  blocked,
  onClose,
  onEdit,
  onDelete,
  onLogCountChange,
  onToast,
}) => {
  const [logs, setLogs] = useState<FarmingLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [logsError, setLogsError] = useState<string | null>(null);
  const [logView, setLogView] = useState<LogView>({ mode: 'closed' });
  const [pendingDeleteLog, setPendingDeleteLog] = useState<FarmingLog | null>(null);
  const [deletingLog, setDeletingLog] = useState(false);
  const [qrFailed, setQrFailed] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const batchId = batch.id;

  useEffect(() => {
    let active = true;
    vendorTraceabilityService
      .listLogs(batchId)
      .then((items) => active && setLogs(sortLogs(items)))
      .catch((err) => active && setLogsError(errMsg(err, 'Không tải được nhật ký canh tác')))
      .finally(() => active && setLogsLoading(false));
    return () => {
      active = false;
    };
  }, [batchId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !blocked && !pendingDeleteLog && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, blocked, pendingDeleteLog]);

  const updateLogs = (next: FarmingLog[]) => {
    const sorted = sortLogs(next);
    setLogs(sorted);
    onLogCountChange(batchId, sorted.length);
  };

  const handleLogSubmit = async (payload: FarmingLogRequest) => {
    if (logView.mode === 'edit') {
      const updated = await vendorTraceabilityService.updateLog(logView.log.id, payload);
      updateLogs(logs.map((l) => (l.id === updated.id ? updated : l)));
      onToast('Đã cập nhật nhật ký');
    } else {
      const created = await vendorTraceabilityService.createLog(batchId, payload);
      updateLogs([...logs, created]);
      onToast('Đã thêm nhật ký canh tác');
    }
    setLogView({ mode: 'closed' });
  };

  const confirmDeleteLog = async () => {
    if (!pendingDeleteLog) return;
    setDeletingLog(true);
    try {
      await vendorTraceabilityService.deleteLog(pendingDeleteLog.id);
      updateLogs(logs.filter((l) => l.id !== pendingDeleteLog.id));
      onToast('Đã xóa nhật ký');
    } catch (err) {
      onToast(errMsg(err, 'Xóa nhật ký thất bại'));
    } finally {
      setDeletingLog(false);
      setPendingDeleteLog(null);
    }
  };

  const qrUrl = vendorTraceabilityService.qrImageUrl(batch.qrCode, 320);

  const downloadQr = async () => {
    const src = vendorTraceabilityService.qrImageUrl(batch.qrCode, 1000);
    setDownloading(true);
    try {
      const res = await fetch(src);
      if (!res.ok) throw new Error();
      const blobUrl = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `QR-${batch.batchCode}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    } catch {
      window.open(src, '_blank', 'noopener');
      onToast('Không tải trực tiếp được — đã mở ảnh QR ở tab mới');
    } finally {
      setDownloading(false);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(batch.scanUrl);
      onToast('Đã sao chép liên kết truy xuất');
    } catch {
      window.prompt('Sao chép liên kết truy xuất:', batch.scanUrl);
    }
  };

  const unit = unitLabel(batch.unit);
  const qty = formatQty(batch.quantity);
  const remaining = formatQty(batch.remainingQuantity);
  const hasLogs = batch.farmingLogCount > 0;

  return (
    <div className="vtrace-drawer-backdrop" onClick={onClose}>
      <aside
        className="vtrace-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="vtrace-drawer-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="vtrace-drawer__head">
          <div className="vtrace-drawer__title">
            <ProductThumb src={batch.productImageUrl} />
            <div className="vprod-cell-info">
              <span className="vprod-meta">{batch.productName}</span>
              <h2 id="vtrace-drawer-title" className="vtrace-code">
                {batch.batchCode}
              </h2>
              <StatusBadge status={batch.status} />
            </div>
          </div>
          <button type="button" className="vprod-icon-btn" aria-label="Đóng" onClick={onClose}>
            <X size={18} />
          </button>
        </header>

        <div className="vtrace-drawer__body">
          {/* ----- Mã QR ----- */}
          <section className="vtrace-qr">
            <div className="vtrace-qr__img">
              {qrFailed ? (
                <span className="vtrace-qr__fallback">
                  <QrCode size={36} />
                  Không tải được ảnh QR
                </span>
              ) : (
                <img src={qrUrl} alt={`Mã QR truy xuất lô ${batch.batchCode}`} onError={() => setQrFailed(true)} />
              )}
            </div>
            <div className="vtrace-qr__side">
              <h3 className="vtrace-subtitle">Mã QR truy xuất</h3>
              <p className="vprod-hint">
                In mã này lên bao bì, tem nhãn của lô. Người mua quét mã sẽ xem được nguồn gốc, nhật ký canh tác và chứng
                nhận của sản phẩm.
              </p>
              <span className="vtrace-qr__url" title={batch.scanUrl}>
                {batch.scanUrl}
              </span>
              <div className="vtrace-qr__actions">
                <button
                  type="button"
                  className="vendor-channel__btn vendor-channel__btn--primary vtrace-btn-sm"
                  onClick={() => void downloadQr()}
                  disabled={downloading}
                >
                  {downloading ? <LoaderCircle size={14} className="vendor-channel__spinner" /> : <Download size={14} />}
                  Tải mã QR
                </button>
                <button
                  type="button"
                  className="vendor-channel__btn vendor-channel__btn--ghost vtrace-btn-sm"
                  onClick={() => void copyLink()}
                >
                  <Copy size={14} /> Sao chép liên kết
                </button>
                <a
                  href={batch.scanUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="vendor-channel__btn vendor-channel__btn--ghost vtrace-btn-sm"
                >
                  <ExternalLink size={14} /> Xem trang truy xuất
                </a>
              </div>
            </div>
          </section>

          {/* ----- Thông tin lô ----- */}
          <section className="vtrace-block">
            <div className="vtrace-block__head">
              <h3 className="vtrace-subtitle">Thông tin lô</h3>
              <div className="vtrace-block__tools">
                <button type="button" className="vcert-link" onClick={onEdit}>
                  <Pencil size={14} /> Sửa
                </button>
                <span title={hasLogs ? 'Lô đã có nhật ký canh tác, không thể xóa' : undefined}>
                  <button type="button" className="vcert-link vtrace-link-danger" onClick={onDelete} disabled={hasLogs}>
                    <Trash2 size={14} /> Xóa lô
                  </button>
                </span>
              </div>
            </div>
            <dl className="vcert-card__info vtrace-info">
              <div>
                <dt>Ngày gieo trồng</dt>
                <dd>{formatDate(batch.productionDate) || '—'}</dd>
              </div>
              <div>
                <dt>Ngày thu hoạch</dt>
                <dd>{formatDate(batch.harvestDate) || '—'}</dd>
              </div>
              <div>
                <dt>Hạn sử dụng</dt>
                <dd>{formatDate(batch.expiryDate) || '—'}</dd>
              </div>
              <div>
                <dt>Sản lượng</dt>
                <dd>{qty ? `${qty} ${unit}` : '—'}</dd>
              </div>
              <div>
                <dt>Còn lại</dt>
                <dd>{remaining ? `${remaining} ${unit}` : '—'}</dd>
              </div>
              <div>
                <dt>Tạo lúc</dt>
                <dd>{formatDate(batch.createdAt) || '—'}</dd>
              </div>
            </dl>
          </section>

          {/* ----- Nhật ký canh tác ----- */}
          <section className="vtrace-block">
            <div className="vtrace-block__head">
              <h3 className="vtrace-subtitle">
                Nhật ký canh tác {!logsLoading && !logsError && <span className="vprod-tab__count">{logs.length}</span>}
              </h3>
              {logView.mode === 'closed' && !logsLoading && !logsError && (
                <button type="button" className="vcert-link" onClick={() => setLogView({ mode: 'create' })}>
                  <Plus size={14} /> Thêm nhật ký
                </button>
              )}
            </div>

            {logView.mode === 'create' && (
              <LogForm log={null} onCancel={() => setLogView({ mode: 'closed' })} onSubmit={handleLogSubmit} />
            )}

            {logsLoading ? (
              <div className="vtrace-inline-state">
                <LoaderCircle size={18} className="vendor-channel__spinner" /> Đang tải nhật ký...
              </div>
            ) : logsError ? (
              <div className="vtrace-inline-state vprod-state--error">{logsError}</div>
            ) : logs.length === 0 ? (
              logView.mode === 'closed' && (
                <div className="vtrace-inline-state vtrace-inline-state--empty">
                  <Sprout size={22} />
                  <strong>Chưa có nhật ký canh tác</strong>
                  <span>
                    Ghi lại các bước gieo trồng, tưới, bón phân, phòng trừ sâu bệnh, thu hoạch… để người mua tin tưởng
                    hơn khi quét mã QR.
                  </span>
                  <button
                    type="button"
                    className="vendor-channel__btn vendor-channel__btn--primary vtrace-btn-sm"
                    onClick={() => setLogView({ mode: 'create' })}
                  >
                    <Plus size={14} /> Thêm nhật ký đầu tiên
                  </button>
                </div>
              )
            ) : (
              <ol className="vtrace-timeline">
                {logs.map((log) =>
                  logView.mode === 'edit' && logView.log.id === log.id ? (
                    <li key={log.id} className="vtrace-timeline__item vtrace-timeline__item--editing">
                      <span className="vtrace-timeline__dot">{ACTIVITY_ICON[log.activityType] ?? <Leaf size={16} />}</span>
                      <LogForm log={log} onCancel={() => setLogView({ mode: 'closed' })} onSubmit={handleLogSubmit} />
                    </li>
                  ) : (
                    <li key={log.id} className="vtrace-timeline__item">
                      <span className="vtrace-timeline__dot">{ACTIVITY_ICON[log.activityType] ?? <Leaf size={16} />}</span>
                      <div className="vtrace-timeline__body">
                        <div className="vtrace-timeline__top">
                          <strong>{FARMING_ACTIVITY_LABEL[log.activityType] ?? log.activityLabel ?? log.activityType}</strong>
                          <span className="vprod-meta">
                            <CalendarDays size={12} /> {formatDate(log.activityDate)}
                          </span>
                        </div>
                        {log.description && <p className="vtrace-timeline__desc">{log.description}</p>}
                      </div>
                      <span className="vtrace-timeline__actions">
                        <button
                          type="button"
                          className="vprod-icon-btn"
                          title="Sửa"
                          aria-label="Sửa nhật ký"
                          disabled={logView.mode !== 'closed'}
                          onClick={() => setLogView({ mode: 'edit', log })}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="vprod-icon-btn vprod-icon-btn--danger"
                          title="Xóa"
                          aria-label="Xóa nhật ký"
                          disabled={logView.mode !== 'closed'}
                          onClick={() => setPendingDeleteLog(log)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </span>
                    </li>
                  ),
                )}
              </ol>
            )}
          </section>
        </div>
      </aside>

      {pendingDeleteLog && (
        <div
          className="vprod-modal-backdrop vtrace-modal-layer"
          onClick={(e) => {
            e.stopPropagation();
            if (!deletingLog) setPendingDeleteLog(null);
          }}
        >
          <div
            className="vprod-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="vtrace-log-delete-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="vtrace-log-delete-title" className="vprod-group__title">
              Xóa nhật ký?
            </h2>
            <p className="vendor-channel__card-text">
              Nhật ký “{FARMING_ACTIVITY_LABEL[pendingDeleteLog.activityType]}” ngày{' '}
              {formatDate(pendingDeleteLog.activityDate)} sẽ bị xóa và không còn hiển thị trên trang truy xuất.
            </p>
            <div className="vprod-modal__actions">
              <button
                type="button"
                className="vendor-channel__btn vendor-channel__btn--ghost"
                onClick={() => setPendingDeleteLog(null)}
                disabled={deletingLog}
              >
                Hủy
              </button>
              <button
                type="button"
                className="vendor-channel__btn vprod-btn-danger"
                disabled={deletingLog}
                onClick={() => void confirmDeleteLog()}
              >
                <Trash2 size={16} /> Xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ===================== Danh sách lô =====================

type FormView = { mode: 'closed' } | { mode: 'create' } | { mode: 'edit'; batch: VendorBatch };

export const VendorTraceabilitySection: FC = () => {
  const [products, setProducts] = useState<VendorProduct[]>([]);
  const [productFilter, setProductFilter] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<BatchStatus | ''>('');
  const [batches, setBatches] = useState<VendorBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [formView, setFormView] = useState<FormView>({ mode: 'closed' });
  const [detailId, setDetailId] = useState<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<VendorBatch | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Sản phẩm của gian hàng (bộ lọc + chọn sản phẩm khi tạo lô)
  useEffect(() => {
    let active = true;
    vendorProductService
      .list()
      .then((items) => active && setProducts(items))
      .catch(() => active && setProducts([]));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    vendorTraceabilityService
      .listBatches(productFilter)
      .then((items) => {
        if (!active) return;
        setBatches(items);
        setLoadError(null);
      })
      .catch((err) => active && setLoadError(errMsg(err, 'Không tải được danh sách lô hàng')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [productFilter, reloadKey]);

  // Đổi bộ lọc sản phẩm / tải lại → hiện trạng thái đang tải rồi effect bên dưới gọi API
  const changeProductFilter = (id: number | null) => {
    if (id === productFilter) return;
    setLoading(true);
    setLoadError(null);
    setProductFilter(id);
  };

  const reload = () => {
    setLoading(true);
    setLoadError(null);
    setReloadKey((k) => k + 1);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const visible = useMemo(
    () => (statusFilter ? batches.filter((b) => b.status === statusFilter) : batches),
    [batches, statusFilter],
  );

  const detail = detailId !== null ? (batches.find((b) => b.id === detailId) ?? null) : null;

  const handleSubmit = async (payload: VendorBatchRequest) => {
    if (formView.mode === 'edit') {
      const updated = await vendorTraceabilityService.updateBatch(formView.batch.id, payload);
      setBatches((list) => list.map((b) => (b.id === updated.id ? updated : b)));
      setToast('Đã cập nhật lô hàng');
    } else {
      const created = await vendorTraceabilityService.createBatch(payload);
      if (!productFilter || productFilter === created.productId) setBatches((list) => [created, ...list]);
      setToast(`Đã tạo lô ${created.batchCode} và mã QR`);
      setDetailId(created.id);
      if (productFilter && productFilter !== created.productId) changeProductFilter(created.productId);
    }
    setFormView({ mode: 'closed' });
  };

  const handleLogCountChange = useCallback((batchId: number, count: number) => {
    setBatches((list) => list.map((b) => (b.id === batchId ? { ...b, farmingLogCount: count } : b)));
  }, []);

  const closeDetail = useCallback(() => setDetailId(null), []);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await vendorTraceabilityService.deleteBatch(pendingDelete.id);
      setBatches((list) => list.filter((b) => b.id !== pendingDelete.id));
      if (detailId === pendingDelete.id) setDetailId(null);
      setToast('Đã xóa lô hàng');
      setPendingDelete(null);
    } catch (err) {
      setDeleteError(errMsg(err, 'Xóa lô thất bại'));
    } finally {
      setDeleting(false);
    }
  };

  const openDelete = (b: VendorBatch) => {
    setDeleteError(null);
    setPendingDelete(b);
  };

  const filtered = Boolean(productFilter || statusFilter);

  return (
    <>
      <header className="vendor-channel__page-head">
        <div>
          <h1 className="vendor-channel__page-title">Truy xuất / mã QR</h1>
          <p className="vendor-channel__page-desc">
            Quản lý lô hàng theo từng vụ thu hoạch, ghi nhật ký canh tác và in mã QR để người mua truy xuất nguồn gốc.
          </p>
        </div>
        <button
          type="button"
          className="vendor-channel__btn vendor-channel__btn--primary"
          onClick={() => setFormView({ mode: 'create' })}
        >
          <Plus size={16} /> Tạo lô mới
        </button>
      </header>

      <section className="vendor-channel__panel vprod-list">
        <div className="vprod-toolbar">
          <select
            className="vprod-input vtrace-filter"
            aria-label="Lọc theo sản phẩm"
            value={productFilter ?? ''}
            onChange={(e) => changeProductFilter(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">Tất cả sản phẩm</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            className="vprod-input vtrace-filter vtrace-filter--status"
            aria-label="Lọc theo trạng thái"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as BatchStatus | '')}
          >
            <option value="">Mọi trạng thái</option>
            {BATCH_STATUSES.map((s) => (
              <option key={s} value={s}>
                {BATCH_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="vprod-state">
            <LoaderCircle size={26} className="vendor-channel__spinner" />
            <span>Đang tải lô hàng...</span>
          </div>
        ) : loadError ? (
          <div className="vprod-state vprod-state--error">
            <span>{loadError}</span>
            <button
              type="button"
              className="vendor-channel__btn vendor-channel__btn--ghost vtrace-btn-sm"
              onClick={reload}
            >
              Thử lại
            </button>
          </div>
        ) : visible.length === 0 ? (
          filtered ? (
            <div className="vprod-state">
              <strong>Không có lô hàng phù hợp</strong>
              <span>Thử chọn sản phẩm hoặc trạng thái khác.</span>
              <button
                type="button"
                className="vendor-channel__btn vendor-channel__btn--ghost vtrace-btn-sm"
                onClick={() => {
                  if (productFilter) changeProductFilter(null);
                  setStatusFilter('');
                }}
              >
                Bỏ lọc
              </button>
            </div>
          ) : (
            <div className="vprod-state">
              <span className="vendor-channel__center-icon">
                <QrCode size={26} />
              </span>
              <strong>Chưa có lô hàng nào</strong>
              <span className="vtrace-empty-text">
                Mỗi lô hàng là một vụ gieo trồng / thu hoạch của một sản phẩm. Mỗi lô có một mã QR riêng — người mua quét
                mã sẽ thấy ngày thu hoạch, nhật ký canh tác và chứng nhận của đúng lô đó.
              </span>
              {products.length === 0 ? (
                <span className="vprod-hint">Bạn cần có ít nhất một sản phẩm trước khi tạo lô hàng.</span>
              ) : (
                <button
                  type="button"
                  className="vendor-channel__btn vendor-channel__btn--primary"
                  onClick={() => setFormView({ mode: 'create' })}
                >
                  <Plus size={16} /> Tạo lô đầu tiên
                </button>
              )}
            </div>
          )
        ) : (
          <div className="vprod-table-wrap">
            <table className="vprod-table">
              <thead>
                <tr>
                  <th>Mã lô</th>
                  <th>Sản phẩm</th>
                  <th>Thu hoạch</th>
                  <th>Sản lượng / còn lại</th>
                  <th>Trạng thái</th>
                  <th>Nhật ký</th>
                  <th aria-label="Thao tác" />
                </tr>
              </thead>
              <tbody>
                {visible.map((b) => {
                  const unit = unitLabel(b.unit);
                  const qty = formatQty(b.quantity);
                  const remaining = formatQty(b.remainingQuantity);
                  const hasLogs = b.farmingLogCount > 0;
                  return (
                    <tr key={b.id}>
                      <td>
                        <button type="button" className="vtrace-code-btn" onClick={() => setDetailId(b.id)}>
                          <QrCode size={14} /> {b.batchCode}
                        </button>
                      </td>
                      <td data-label="Sản phẩm">
                        <div className="vprod-cell-product vtrace-cell-product">
                          <ProductThumb src={b.productImageUrl} size="sm" />
                          <span className="vprod-name">{b.productName}</span>
                        </div>
                      </td>
                      <td data-label="Thu hoạch">{formatDate(b.harvestDate) || '—'}</td>
                      <td data-label="Sản lượng / còn lại" className="vtrace-nowrap">
                        {qty ? (
                          <>
                            {qty} / {remaining ?? '—'} <span className="vprod-meta">{unit}</span>
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td data-label="Trạng thái">
                        <StatusBadge status={b.status} />
                      </td>
                      <td data-label="Nhật ký">
                        <span className={`vtrace-logcount ${hasLogs ? '' : 'vtrace-logcount--zero'}`}>
                          {b.farmingLogCount} mục
                        </span>
                      </td>
                      <td className="vprod-actions">
                        <button
                          type="button"
                          className="vprod-icon-btn"
                          title="Chi tiết & mã QR"
                          aria-label={`Xem lô ${b.batchCode}`}
                          onClick={() => setDetailId(b.id)}
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          type="button"
                          className="vprod-icon-btn"
                          title="Sửa"
                          aria-label={`Sửa lô ${b.batchCode}`}
                          onClick={() => setFormView({ mode: 'edit', batch: b })}
                        >
                          <Pencil size={16} />
                        </button>
                        <span title={hasLogs ? 'Lô đã có nhật ký canh tác, không thể xóa' : 'Xóa'}>
                          <button
                            type="button"
                            className="vprod-icon-btn vprod-icon-btn--danger"
                            aria-label={`Xóa lô ${b.batchCode}`}
                            disabled={hasLogs}
                            onClick={() => openDelete(b)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {detail && (
        <BatchDrawer
          key={detail.id}
          batch={detail}
          blocked={formView.mode !== 'closed' || pendingDelete !== null}
          onClose={closeDetail}
          onEdit={() => setFormView({ mode: 'edit', batch: detail })}
          onDelete={() => openDelete(detail)}
          onLogCountChange={handleLogCountChange}
          onToast={setToast}
        />
      )}

      {formView.mode !== 'closed' && (
        <BatchForm
          key={formView.mode === 'edit' ? formView.batch.id : 'new'}
          batch={formView.mode === 'edit' ? formView.batch : null}
          products={products}
          defaultProductId={productFilter}
          onClose={() => setFormView({ mode: 'closed' })}
          onSubmit={handleSubmit}
        />
      )}

      {pendingDelete && (
        <div className="vprod-modal-backdrop vtrace-modal-layer" onClick={() => !deleting && setPendingDelete(null)}>
          <div
            className="vprod-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="vtrace-delete-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="vtrace-delete-title" className="vprod-group__title">
              Xóa lô hàng?
            </h2>
            <p className="vendor-channel__card-text">
              Lô “{pendingDelete.batchCode}” ({pendingDelete.productName}) và mã QR của lô sẽ bị xóa. Các mã QR đã in sẽ
              không còn truy xuất được.
            </p>
            {deleteError && (
              <div className="vprod-alert vtrace-alert" role="alert">
                {deleteError}
              </div>
            )}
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
                {deleting ? <LoaderCircle size={16} className="vendor-channel__spinner" /> : <Trash2 size={16} />} Xóa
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

export default VendorTraceabilitySection;
