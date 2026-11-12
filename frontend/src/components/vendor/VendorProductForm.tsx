import { useRef, useState, type FC, type FormEvent } from 'react';
import { ArrowLeft, BadgeCheck, ImagePlus, LoaderCircle, Star, X } from 'lucide-react';
import type { Category } from '../../services/shoppingService';
import { uploadService } from '../../services/uploadService';
import { VENDOR_PRODUCTS_MOCK } from '../../services/vendorProductService';
import {
  CERTIFICATION_LABEL,
  SEASON_LABEL,
  STATUS_LABEL,
  UNIT_LABEL,
  type ProductStatus,
  type ProductUnit,
  type Season,
  type VendorCertificationInfo,
  type VendorProduct,
  type VendorProductPayload,
} from '../../types/vendorProduct';

const MAX_IMAGES = 6;

interface VendorProductFormProps {
  product?: VendorProduct | null;
  categories: Category[];
  /** Chứng nhận của gian hàng (mọi trạng thái); chỉ chứng nhận APPROVED được chọn */
  certifications: VendorCertificationInfo[];
  onCancel: () => void;
  onSubmit: (payload: VendorProductPayload) => Promise<void>;
}

interface FormState {
  name: string;
  categoryId: string;
  description: string;
  price: string;
  unit: ProductUnit;
  status: ProductStatus;
  region: string;
  season: Season | '';
  harvestDate: string;
  expiryDate: string;
  vendorCertificationIds: number[];
  cultivationProcess: string;
  freshnessNote: string;
  imageUrls: string[];
  videoUrl: string;
}

type Errors = Partial<Record<keyof FormState, string>>;

/** Chứng nhận đang gắn: ưu tiên id từ backend, nếu chưa có thì suy ra theo loại chứng nhận */
const initialCertIds = (p: VendorProduct | null | undefined, approved: VendorCertificationInfo[]) => {
  if (p?.vendorCertificationIds) return p.vendorCertificationIds;
  const types = p?.certifications ?? [];
  return approved.filter((c) => types.includes(c.type)).map((c) => c.id);
};

const toForm = (p: VendorProduct | null | undefined, approved: VendorCertificationInfo[]): FormState => ({
  name: p?.name ?? '',
  categoryId: p?.categoryId ? String(p.categoryId) : '',
  description: p?.description ?? '',
  price: p?.price != null ? String(p.price) : '',
  unit: p?.unit ?? 'KG',
  status: p?.status ?? 'AVAILABLE',
  region: p?.region ?? '',
  season: p?.season ?? '',
  harvestDate: p?.harvestDate ?? '',
  expiryDate: p?.expiryDate ?? '',
  vendorCertificationIds: initialCertIds(p, approved),
  cultivationProcess: p?.cultivationProcess ?? '',
  freshnessNote: p?.freshnessNote ?? '',
  imageUrls: p?.imageUrls ?? [],
  videoUrl: p?.videoUrl ?? '',
});

const formatDate = (iso?: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('vi-VN');
};

const validate = (f: FormState): Errors => {
  const e: Errors = {};
  if (!f.name.trim()) e.name = 'Vui lòng nhập tên sản phẩm';
  else if (f.name.trim().length > 255) e.name = 'Tên sản phẩm tối đa 255 ký tự';
  if (!f.categoryId) e.categoryId = 'Vui lòng chọn danh mục';
  const price = Number(f.price);
  if (!f.price) e.price = 'Vui lòng nhập giá bán';
  else if (!Number.isFinite(price) || price <= 0) e.price = 'Giá bán phải lớn hơn 0';
  if (f.videoUrl.trim() && !/^https?:\/\//i.test(f.videoUrl.trim())) {
    e.videoUrl = 'Link video phải bắt đầu bằng http:// hoặc https://';
  }
  if (f.harvestDate && f.expiryDate && f.expiryDate < f.harvestDate) {
    e.expiryDate = 'Hạn sử dụng phải sau ngày thu hoạch';
  }
  return e;
};

const optional = (s: string) => (s.trim() ? s.trim() : undefined);

export const VendorProductForm: FC<VendorProductFormProps> = ({
  product,
  categories,
  certifications,
  onCancel,
  onSubmit,
}) => {
  const isEdit = Boolean(product);
  const approvedCerts = certifications.filter((c) => c.status === 'APPROVED');
  const pendingCount = certifications.filter((c) => c.status === 'PENDING').length;
  const [form, setForm] = useState<FormState>(() => toForm(product, approvedCerts));
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const toggleCert = (id: number) =>
    set(
      'vendorCertificationIds',
      form.vendorCertificationIds.includes(id)
        ? form.vendorCertificationIds.filter((x) => x !== id)
        : [...form.vendorCertificationIds, id],
    );

  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const room = MAX_IMAGES - form.imageUrls.length;
    const picked = Array.from(files).slice(0, room);
    setUploading(true);
    setFormError(null);
    const urls: string[] = [];
    for (const file of picked) {
      try {
        urls.push((await uploadService.upload(file, 'PRODUCT_IMAGE')).url);
      } catch (err) {
        // Chế độ xem thử: không có backend/Cloudinary thì hiển thị ảnh cục bộ
        if (VENDOR_PRODUCTS_MOCK) urls.push(URL.createObjectURL(file));
        else setFormError(err instanceof Error ? err.message : 'Tải ảnh thất bại');
      }
    }
    setForm((f) => ({ ...f, imageUrls: [...f.imageUrls, ...urls].slice(0, MAX_IMAGES) }));
    setUploading(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const removeImage = (url: string) => set('imageUrls', form.imageUrls.filter((u) => u !== url));

  const makePrimary = (url: string) => set('imageUrls', [url, ...form.imageUrls.filter((u) => u !== url)]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length) {
      setFormError('Vui lòng kiểm tra lại các trường được đánh dấu.');
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      await onSubmit({
        name: form.name.trim(),
        categoryId: Number(form.categoryId),
        description: optional(form.description),
        price: Number(form.price),
        unit: form.unit,
        status: form.status,
        region: optional(form.region),
        season: form.season || undefined,
        harvestDate: form.harvestDate || undefined,
        expiryDate: form.expiryDate || undefined,
        // Chỉ gửi chứng nhận còn ở trạng thái đã duyệt
        vendorCertificationIds: form.vendorCertificationIds.filter((id) => approvedCerts.some((c) => c.id === id)),
        cultivationProcess: optional(form.cultivationProcess),
        freshnessNote: optional(form.freshnessNote),
        imageUrls: form.imageUrls,
        videoUrl: optional(form.videoUrl),
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Lưu sản phẩm thất bại');
      setSubmitting(false);
    }
  };

  const fieldClass = (key: keyof FormState) => `vprod-input ${errors[key] ? 'vprod-input--error' : ''}`;
  const errorText = (key: keyof FormState) =>
    errors[key] ? <span className="vprod-field-error">{errors[key]}</span> : null;

  return (
    <form className="vprod-form" onSubmit={handleSubmit} noValidate>
      <header className="vprod-form__head">
        <button type="button" className="vprod-back" onClick={onCancel}>
          <ArrowLeft size={16} /> Danh sách sản phẩm
        </button>
        <h1 className="vendor-channel__page-title">{isEdit ? 'Sửa sản phẩm' : 'Thêm sản phẩm mới'}</h1>
      </header>

      {formError && (
        <div className="vprod-alert" role="alert">
          {formError}
        </div>
      )}

      <div className="vprod-form__grid">
        <div className="vprod-form__col">
          {/* Thông tin cơ bản */}
          <section className="vendor-channel__panel vprod-group">
            <h2 className="vprod-group__title">Thông tin cơ bản</h2>
            <label className="vprod-field">
              <span className="vprod-label">
                Tên sản phẩm <em>*</em>
              </span>
              <input
                className={fieldClass('name')}
                value={form.name}
                maxLength={255}
                placeholder="VD: Cải bó xôi hữu cơ Đà Lạt"
                onChange={(e) => set('name', e.target.value)}
              />
              {errorText('name')}
            </label>
            <label className="vprod-field">
              <span className="vprod-label">
                Danh mục <em>*</em>
              </span>
              <select
                className={fieldClass('categoryId')}
                value={form.categoryId}
                onChange={(e) => set('categoryId', e.target.value)}
              >
                <option value="">— Chọn danh mục —</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {errorText('categoryId')}
            </label>
            <label className="vprod-field">
              <span className="vprod-label">Mô tả sản phẩm</span>
              <textarea
                className="vprod-input"
                rows={5}
                value={form.description}
                placeholder="Đặc điểm, hương vị, cách dùng..."
                onChange={(e) => set('description', e.target.value)}
              />
            </label>
          </section>

          {/* Hình ảnh */}
          <section className="vendor-channel__panel vprod-group">
            <h2 className="vprod-group__title">
              Hình ảnh <span className="vprod-hint">({form.imageUrls.length}/{MAX_IMAGES}) · ảnh đầu tiên là ảnh bìa</span>
            </h2>
            <div className="vprod-images">
              {form.imageUrls.map((url, i) => (
                <div key={url} className="vprod-image">
                  <img src={url} alt={`Ảnh sản phẩm ${i + 1}`} />
                  {i === 0 ? (
                    <span className="vprod-image__cover">Ảnh bìa</span>
                  ) : (
                    <button
                      type="button"
                      className="vprod-image__btn vprod-image__btn--star"
                      title="Đặt làm ảnh bìa"
                      aria-label="Đặt làm ảnh bìa"
                      onClick={() => makePrimary(url)}
                    >
                      <Star size={13} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="vprod-image__btn"
                    title="Xóa ảnh"
                    aria-label="Xóa ảnh"
                    onClick={() => removeImage(url)}
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
              {form.imageUrls.length < MAX_IMAGES && (
                <button
                  type="button"
                  className="vprod-image-add"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                >
                  {uploading ? <LoaderCircle size={22} className="vendor-channel__spinner" /> : <ImagePlus size={22} />}
                  <span>{uploading ? 'Đang tải...' : 'Thêm ảnh'}</span>
                </button>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              multiple
              hidden
              onChange={(e) => void handleFiles(e.target.files)}
            />
            <label className="vprod-field">
              <span className="vprod-label">Link video (không bắt buộc)</span>
              <input
                type="url"
                className={fieldClass('videoUrl')}
                value={form.videoUrl}
                placeholder="https://www.youtube.com/watch?v=..."
                onChange={(e) => set('videoUrl', e.target.value)}
              />
              {errorText('videoUrl')}
            </label>
          </section>

          {/* Nguồn gốc */}
          <section className="vendor-channel__panel vprod-group">
            <h2 className="vprod-group__title">Nguồn gốc &amp; chất lượng</h2>
            <div className="vprod-row">
              <label className="vprod-field">
                <span className="vprod-label">Vùng trồng</span>
                <input
                  className="vprod-input"
                  value={form.region}
                  placeholder="VD: Lâm Đồng"
                  onChange={(e) => set('region', e.target.value)}
                />
              </label>
              <label className="vprod-field">
                <span className="vprod-label">Mùa vụ</span>
                <select
                  className="vprod-input"
                  value={form.season}
                  onChange={(e) => set('season', e.target.value as Season | '')}
                >
                  <option value="">— Không chọn —</option>
                  {(Object.keys(SEASON_LABEL) as Season[]).map((s) => (
                    <option key={s} value={s}>
                      {SEASON_LABEL[s]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="vprod-row">
              <label className="vprod-field">
                <span className="vprod-label">Ngày thu hoạch</span>
                <input
                  type="date"
                  className="vprod-input"
                  value={form.harvestDate}
                  onChange={(e) => set('harvestDate', e.target.value)}
                />
              </label>
              <label className="vprod-field">
                <span className="vprod-label">Hạn sử dụng</span>
                <input
                  type="date"
                  className={fieldClass('expiryDate')}
                  value={form.expiryDate}
                  min={form.harvestDate || undefined}
                  onChange={(e) => set('expiryDate', e.target.value)}
                />
                {errorText('expiryDate')}
              </label>
            </div>
            <div className="vprod-field">
              <span className="vprod-label">Chứng nhận áp dụng cho sản phẩm</span>
              {approvedCerts.length === 0 ? (
                <div className="vprod-cert-empty">
                  Gian hàng chưa có chứng nhận nào được duyệt.
                  {pendingCount > 0 && ` ${pendingCount} chứng nhận đang chờ quản trị viên xét duyệt.`}
                </div>
              ) : (
                <div className="vprod-certs">
                  {approvedCerts.map((c) => {
                    const on = form.vendorCertificationIds.includes(c.id);
                    const exp = formatDate(c.expiryDate);
                    return (
                      <label key={c.id} className={`vprod-cert ${on ? 'vprod-cert--on' : ''}`}>
                        <input type="checkbox" checked={on} onChange={() => toggleCert(c.id)} />
                        <BadgeCheck size={18} className="vprod-cert__icon" />
                        <span className="vprod-cert__body">
                          <strong>{CERTIFICATION_LABEL[c.type]}</strong>
                          <span className="vprod-meta">
                            {c.certificateCode}
                            {c.issuer ? ` · ${c.issuer}` : ''}
                            {exp ? ` · HSD ${exp}` : ''}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
              <span className="vprod-hint">
                Chỉ hiển thị chứng nhận đã được duyệt của gian hàng
                {approvedCerts.length > 0 && pendingCount > 0 ? ` (${pendingCount} chứng nhận đang chờ duyệt)` : ''}.
              </span>
            </div>
            <label className="vprod-field">
              <span className="vprod-label">Quy trình canh tác</span>
              <textarea
                className="vprod-input"
                rows={3}
                value={form.cultivationProcess}
                placeholder="Tóm tắt cách gieo trồng, chăm sóc, thu hoạch..."
                onChange={(e) => set('cultivationProcess', e.target.value)}
              />
            </label>
            <label className="vprod-field">
              <span className="vprod-label">Ghi chú bảo quản</span>
              <input
                className="vprod-input"
                value={form.freshnessNote}
                placeholder="VD: Bảo quản ngăn mát 2–5°C, dùng trong 5 ngày"
                onChange={(e) => set('freshnessNote', e.target.value)}
              />
            </label>
          </section>
        </div>

        {/* Cột phải: giá, kho, trạng thái */}
        <aside className="vprod-form__side">
          <section className="vendor-channel__panel vprod-group">
            <h2 className="vprod-group__title">Giá bán</h2>
            <label className="vprod-field">
              <span className="vprod-label">
                Giá bán (VNĐ) <em>*</em>
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                step={500}
                className={fieldClass('price')}
                value={form.price}
                placeholder="45000"
                onChange={(e) => set('price', e.target.value)}
              />
              {errorText('price')}
            </label>
            <label className="vprod-field">
              <span className="vprod-label">
                Đơn vị tính <em>*</em>
              </span>
              <select
                className="vprod-input"
                value={form.unit}
                onChange={(e) => set('unit', e.target.value as ProductUnit)}
              >
                {(Object.keys(UNIT_LABEL) as ProductUnit[]).map((u) => (
                  <option key={u} value={u}>
                    {UNIT_LABEL[u]}
                  </option>
                ))}
              </select>
            </label>
          </section>

          <section className="vendor-channel__panel vprod-group">
            <h2 className="vprod-group__title">Trạng thái</h2>
            <div className="vprod-radios">
              {(Object.keys(STATUS_LABEL) as ProductStatus[]).map((s) => (
                <label key={s} className={`vprod-radio ${form.status === s ? 'vprod-radio--on' : ''}`}>
                  <input
                    type="radio"
                    name="status"
                    value={s}
                    checked={form.status === s}
                    onChange={() => set('status', s)}
                  />
                  {STATUS_LABEL[s]}
                </label>
              ))}
            </div>
            <span className="vprod-hint">
              Chuyển sang “Hết hàng” khi không còn hàng để bán. Sản phẩm “Đã ẩn” không hiển thị với người mua.
            </span>
          </section>
        </aside>
      </div>

      <footer className="vprod-form__footer">
        <button type="button" className="vendor-channel__btn vendor-channel__btn--ghost" onClick={onCancel}>
          Hủy
        </button>
        <button
          type="submit"
          className="vendor-channel__btn vendor-channel__btn--primary"
          disabled={submitting || uploading}
        >
          {submitting && <LoaderCircle size={16} className="vendor-channel__spinner" />}
          {isEdit ? 'Lưu thay đổi' : 'Đăng bán'}
        </button>
      </footer>
    </form>
  );
};

export default VendorProductForm;
