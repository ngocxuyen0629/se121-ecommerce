import { useRef, useState, type FC, type FormEvent } from 'react';
import { ArrowLeft, BadgeCheck, ImagePlus, LoaderCircle, Plus, Star, Trash2, X } from 'lucide-react';
import { formatVnd, type Category } from '../../services/shoppingService';
import { uploadService } from '../../services/uploadService';
import {
  CERTIFICATION_LABEL,
  CERT_LINK_STATUS_LABEL,
  SEASON_LABEL,
  STATUS_LABEL,
  UNIT_LABEL,
  type ProductCertificationLink,
  type ProductStatus,
  type ProductUnit,
  type Season,
  type VendorCertificationInfo,
  type VendorProduct,
  type VendorProductPayload,
} from '../../types/vendorProduct';

import './VendorCertifications.css';

const MAX_IMAGES = 6;
const MAX_VARIANTS = 20;

interface VendorProductFormProps {
  product?: VendorProduct | null;
  categories: Category[];
  /** Chứng nhận của gian hàng (mọi trạng thái); chỉ chứng nhận APPROVED được chọn */
  certifications: VendorCertificationInfo[];
  onOpenCertifications?: () => void;
  onCancel: () => void;
  onSubmit: (payload: VendorProductPayload) => Promise<void>;
}

/** Một dòng phân loại trên form (giá để dạng chuỗi cho input) */
interface VariantRow {
  /** Khóa React ổn định cho dòng (kể cả dòng mới chưa có id) */
  key: string;
  /** id phân loại đã lưu; undefined = phân loại mới */
  id?: number;
  name: string;
  price: string;
  originalPrice: string;
  /** Tồn kho; '' = không giới hạn */
  stockQuantity: string;
}

type VariantRowError = { name?: string; price?: string; originalPrice?: string; stockQuantity?: string };

let rowSeq = 0;
const newRowKey = () => `row-${++rowSeq}`;

const emptyVariant = (): VariantRow => ({
  key: newRowKey(),
  name: '',
  price: '',
  originalPrice: '',
  stockQuantity: '',
});

/** Tồn kho: bỏ trống = không giới hạn; có nhập thì phải là số >= 0, tối đa 2 chữ số thập phân */
const stockError = (value: string): string | undefined => {
  if (!value.trim()) return undefined;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 'Tồn kho phải là số không âm';
  if (!/^\d+(\.\d{1,2})?$/.test(value.trim())) return 'Tối đa 2 chữ số thập phân';
  return undefined;
};

const stockToForm = (n?: number | null) => (n != null ? String(n) : '');
const stockToPayload = (s: string) => (s.trim() ? Number(s) : undefined);

/** Khi sửa: cho backend biết có đổi tồn kho không và số lúc mở form, tránh ghi đè số khách vừa mua */
const stockBase = (loaded: number | null | undefined, submitted: number | undefined) => ({
  stockChanged: submitted !== (loaded ?? undefined),
  baseStockQuantity: loaded ?? null,
});

const normalizeName = (s: string) => s.trim().replace(/\s+/g, ' ');

interface FormState {
  name: string;
  categoryId: string;
  description: string;
  price: string;
  /** Tồn kho khi không có phân loại; '' = không giới hạn */
  stockQuantity: string;
  /** Phân loại (mỗi loại 1 giá). Rỗng = bán theo giá chung */
  variants: VariantRow[];
  unit: ProductUnit;
  status: ProductStatus;
  region: string;
  season: Season | '';
  harvestDate: string;
  expiryDate: string;
  /** id chứng nhận đã tick → dòng sản phẩm tương ứng trong giấy ('' = chưa chọn) */
  certLinks: Record<number, string>;
  cultivationProcess: string;
  freshnessNote: string;
  imageUrls: string[];
  videoUrl: string;
}

type Errors = Partial<Record<keyof FormState, string>>;

/** Hôm nay theo giờ máy (yyyy-mm-dd); toISOString() là giờ UTC nên trước 7h sáng sẽ ra ngày hôm qua */
const today = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** Chứng nhận gắn được: đã duyệt và chưa hết hạn */
const isUsableCert = (c: VendorCertificationInfo) =>
  c.status === 'APPROVED' && (!c.expiryDate || c.expiryDate >= today());

const initialCertLinks = (p: VendorProduct | null | undefined, usable: VendorCertificationInfo[]) => {
  const links: Record<number, string> = {};
  (p?.certificationLinks ?? []).forEach((l) => {
    if (usable.some((c) => c.id === l.vendorCertificationId)) links[l.vendorCertificationId] = l.scopeItem;
  });
  return links;
};

const toForm = (p: VendorProduct | null | undefined, approved: VendorCertificationInfo[]): FormState => ({
  name: p?.name ?? '',
  categoryId: p?.categoryId ? String(p.categoryId) : '',
  description: p?.description ?? '',
  price: p?.price != null ? String(p.price) : '',
  stockQuantity: stockToForm(p?.stockQuantity),
  variants: (p?.variants ?? []).map((v) => ({
    key: newRowKey(),
    id: v.id,
    name: v.name,
    price: String(v.price),
    originalPrice: v.originalPrice != null ? String(v.originalPrice) : '',
    stockQuantity: stockToForm(v.stockQuantity),
  })),
  unit: p?.unit ?? 'KG',
  status: p?.status ?? 'AVAILABLE',
  region: p?.region ?? '',
  season: p?.season ?? '',
  harvestDate: p?.harvestDate ?? '',
  expiryDate: p?.expiryDate ?? '',
  certLinks: initialCertLinks(p, approved),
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

/** Lỗi của từng dòng phân loại (theo key); dòng hợp lệ không có trong kết quả */
const variantRowErrors = (rows: VariantRow[]): Record<string, VariantRowError> => {
  const out: Record<string, VariantRowError> = {};
  const seen = new Set<string>();
  rows.forEach((r) => {
    const err: VariantRowError = {};
    const name = normalizeName(r.name);
    if (!name) err.name = 'Nhập tên phân loại';
    else if (name.length > 100) err.name = 'Tối đa 100 ký tự';
    else if (seen.has(name.toLowerCase())) err.name = 'Trùng tên phân loại';
    seen.add(name.toLowerCase());
    const price = Number(r.price);
    if (!r.price) err.price = 'Nhập giá bán';
    else if (!Number.isFinite(price) || price <= 0) err.price = 'Giá phải lớn hơn 0';
    if (r.originalPrice) {
      const orig = Number(r.originalPrice);
      if (!Number.isFinite(orig) || orig <= 0) err.originalPrice = 'Giá gốc không hợp lệ';
      else if (Number.isFinite(price) && orig <= price) err.originalPrice = 'Phải lớn hơn giá bán';
    }
    const stockErr = stockError(r.stockQuantity);
    if (stockErr) err.stockQuantity = stockErr;
    if (Object.keys(err).length) out[r.key] = err;
  });
  return out;
};

/** Giá thấp nhất trong các phân loại (giá hiển thị trên sàn), null nếu chưa nhập giá nào */
const minVariantPrice = (rows: VariantRow[]): number | null => {
  const prices = rows.map((r) => Number(r.price)).filter((n) => Number.isFinite(n) && n > 0);
  return prices.length ? Math.min(...prices) : null;
};

const validate = (f: FormState): Errors => {
  const e: Errors = {};
  if (!f.name.trim()) e.name = 'Vui lòng nhập tên sản phẩm';
  else if (f.name.trim().length > 255) e.name = 'Tên sản phẩm tối đa 255 ký tự';
  if (!f.categoryId) e.categoryId = 'Vui lòng chọn danh mục';
  if (f.variants.length > 0) {
    if (Object.keys(variantRowErrors(f.variants)).length) e.variants = 'Vui lòng kiểm tra lại các phân loại';
  } else {
    const price = Number(f.price);
    if (!f.price) e.price = 'Vui lòng nhập giá bán';
    else if (!Number.isFinite(price) || price <= 0) e.price = 'Giá bán phải lớn hơn 0';
    const stockErr = stockError(f.stockQuantity);
    if (stockErr) e.stockQuantity = stockErr;
  }
  if (f.videoUrl.trim() && !/^https?:\/\//i.test(f.videoUrl.trim())) {
    e.videoUrl = 'Link video phải bắt đầu bằng http:// hoặc https://';
  }
  if (f.harvestDate && f.expiryDate && f.expiryDate < f.harvestDate) {
    e.expiryDate = 'Hạn sử dụng phải sau ngày thu hoạch';
  }
  if (Object.values(f.certLinks).some((item) => !item)) {
    e.certLinks = 'Chọn sản phẩm tương ứng trong giấy cho mỗi chứng nhận đã tick';
  }
  return e;
};

/** Trạng thái xác minh hiển thị cho 1 chứng nhận đang tick */
const linkState = (
  previous: ProductCertificationLink[] | null | undefined,
  certId: number,
  scopeItem: string,
): { label: string; tone: 'approved' | 'pending' | 'rejected' | 'new'; reason?: string | null } => {
  const old = previous?.find((l) => l.vendorCertificationId === certId);
  if (old && old.scopeItem === scopeItem) {
    const tone = old.status === 'APPROVED' ? 'approved' : old.status === 'PENDING' ? 'pending' : 'rejected';
    return { label: CERT_LINK_STATUS_LABEL[old.status], tone, reason: old.rejectionReason };
  }
  return { label: 'Sẽ gửi quản trị viên xác minh', tone: 'new' };
};

const optional = (s: string) => (s.trim() ? s.trim() : undefined);

export const VendorProductForm: FC<VendorProductFormProps> = ({
  product,
  categories,
  certifications,
  onOpenCertifications,
  onCancel,
  onSubmit,
}) => {
  const isEdit = Boolean(product);
  const approvedCerts = certifications.filter(isUsableCert);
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

  const toggleCert = (cert: VendorCertificationInfo) => {
    const next = { ...form.certLinks };
    if (cert.id in next) delete next[cert.id];
    // Giấy chỉ ghi 1 sản phẩm thì chọn sẵn
    else next[cert.id] = cert.scopeItems.length === 1 ? cert.scopeItems[0] : '';
    set('certLinks', next);
  };

  const setScopeItem = (certId: number, item: string) => set('certLinks', { ...form.certLinks, [certId]: item });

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
        setFormError(err instanceof Error ? err.message : 'Tải ảnh thất bại');
      }
    }
    setForm((f) => ({ ...f, imageUrls: [...f.imageUrls, ...urls].slice(0, MAX_IMAGES) }));
    setUploading(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const addVariant = () => {
    if (form.variants.length >= MAX_VARIANTS) return;
    // Phân loại đầu tiên: điền sẵn giá chung đang nhập để khỏi gõ lại
    const row = form.variants.length === 0 ? { ...emptyVariant(), price: form.price } : emptyVariant();
    set('variants', [...form.variants, row]);
    if (errors.price) setErrors((e) => ({ ...e, price: undefined }));
  };

  const updateVariant = (key: string, patch: Partial<VariantRow>) =>
    set(
      'variants',
      form.variants.map((v) => (v.key === key ? { ...v, ...patch } : v)),
    );

  const removeVariant = (key: string) => {
    const rest = form.variants.filter((v) => v.key !== key);
    if (rest.length === 0) {
      // Bỏ hết phân loại: lấy giá thấp nhất làm giá chung để không mất giá đã nhập
      const min = minVariantPrice(form.variants);
      setForm((f) => ({ ...f, variants: [], price: min != null ? String(min) : f.price }));
      setErrors((e) => ({ ...e, variants: undefined }));
      return;
    }
    set('variants', rest);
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
    // Có phân loại thì tồn kho khai ở từng phân loại; bỏ trống = không giới hạn
    const stockQuantity = form.variants.length > 0 ? undefined : stockToPayload(form.stockQuantity);
    try {
      await onSubmit({
        name: form.name.trim(),
        categoryId: Number(form.categoryId),
        description: optional(form.description),
        // Có phân loại: giá chung = giá thấp nhất (backend cũng tự tính lại)
        price: form.variants.length > 0 ? (minVariantPrice(form.variants) ?? 0) : Number(form.price),
        stockQuantity,
        ...(product && stockBase(product.stockQuantity, stockQuantity)),
        variants: form.variants.map((v) => {
          const saved = product?.variants?.find((x) => x.id === v.id);
          const variantStock = stockToPayload(v.stockQuantity);
          return {
            id: v.id,
            name: normalizeName(v.name),
            price: Number(v.price),
            originalPrice: v.originalPrice ? Number(v.originalPrice) : undefined,
            stockQuantity: variantStock,
            ...(saved && stockBase(saved.stockQuantity, variantStock)),
          };
        }),
        unit: form.unit,
        status: form.status,
        region: optional(form.region),
        season: form.season || undefined,
        harvestDate: form.harvestDate || undefined,
        expiryDate: form.expiryDate || undefined,
        // Chỉ gửi chứng nhận còn dùng được; admin xác minh các liên kết mới / đã đổi
        certificationLinks: Object.entries(form.certLinks)
          .map(([id, scopeItem]) => ({ vendorCertificationId: Number(id), scopeItem }))
          .filter((l) => approvedCerts.some((c) => c.id === l.vendorCertificationId)),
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

  // Chỉ tô đỏ từng ô phân loại sau khi vendor đã bấm lưu
  const variantErrs = errors.variants ? variantRowErrors(form.variants) : {};
  const lowestPrice = minVariantPrice(form.variants);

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

          {/* Giá bán & phân loại */}
          <section className="vendor-channel__panel vprod-group">
            <h2 className="vprod-group__title">Giá bán &amp; phân loại</h2>
            <div className="vprod-row">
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
              {form.variants.length === 0 ? (
                <label className="vprod-field">
                  <span className="vprod-label">
                    Giá bán (VNĐ / {UNIT_LABEL[form.unit]}) <em>*</em>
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
              ) : (
                <div className="vprod-field">
                  <span className="vprod-label">Giá hiển thị trên sàn</span>
                  <div className="vprod-price-preview">
                    {lowestPrice != null ? `Từ ${formatVnd(lowestPrice)}` : '—'}
                  </div>
                  <span className="vprod-hint">Tự lấy theo phân loại có giá thấp nhất</span>
                </div>
              )}
            </div>

            {form.variants.length === 0 && (
              <div className="vprod-row">
                <label className="vprod-field">
                  <span className="vprod-label">Tồn kho ({UNIT_LABEL[form.unit]})</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    className={fieldClass('stockQuantity')}
                    value={form.stockQuantity}
                    placeholder="Không giới hạn"
                    onChange={(e) => set('stockQuantity', e.target.value)}
                  />
                  {errorText('stockQuantity')}
                  <span className="vprod-hint">
                    Bỏ trống = không giới hạn. Bán hết sẽ tự chuyển sang &quot;Hết hàng&quot;.
                  </span>
                </label>
              </div>
            )}

            <div className="vprod-field">
              <span className="vprod-label">
                Phân loại{' '}
                <span className="vprod-hint">
                  ({form.variants.length}/{MAX_VARIANTS}) · VD: Hộp 500g, Túi 1kg, Thùng 5kg — mỗi loại một giá
                </span>
              </span>

              {form.variants.length > 0 && (
                <div className="vprod-variants">
                  <div className="vprod-variant vprod-variant--head" aria-hidden="true">
                    <span>
                      Tên phân loại <em>*</em>
                    </span>
                    <span>
                      Giá bán (VNĐ) <em>*</em>
                    </span>
                    <span>Giá gốc (không bắt buộc)</span>
                    <span>Tồn kho ({UNIT_LABEL[form.unit]})</span>
                    <span />
                  </div>
                  {form.variants.map((v, i) => {
                    const err = variantErrs[v.key] ?? {};
                    return (
                      <div key={v.key} className="vprod-variant">
                        <div className="vprod-variant__cell">
                          <input
                            className={`vprod-input ${err.name ? 'vprod-input--error' : ''}`}
                            value={v.name}
                            maxLength={100}
                            placeholder={i === 0 ? 'VD: Hộp 500g' : 'VD: Thùng 5kg'}
                            aria-label={`Tên phân loại ${i + 1}`}
                            onChange={(e) => updateVariant(v.key, { name: e.target.value })}
                          />
                          {err.name && <span className="vprod-field-error">{err.name}</span>}
                        </div>
                        <div className="vprod-variant__cell">
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            step={500}
                            className={`vprod-input ${err.price ? 'vprod-input--error' : ''}`}
                            value={v.price}
                            placeholder="Giá bán"
                            aria-label={`Giá bán phân loại ${i + 1}`}
                            onChange={(e) => updateVariant(v.key, { price: e.target.value })}
                          />
                          {err.price && <span className="vprod-field-error">{err.price}</span>}
                        </div>
                        <div className="vprod-variant__cell">
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            step={500}
                            className={`vprod-input ${err.originalPrice ? 'vprod-input--error' : ''}`}
                            value={v.originalPrice}
                            placeholder="Giá gốc"
                            aria-label={`Giá gốc phân loại ${i + 1}`}
                            onChange={(e) => updateVariant(v.key, { originalPrice: e.target.value })}
                          />
                          {err.originalPrice && <span className="vprod-field-error">{err.originalPrice}</span>}
                        </div>
                        <div className="vprod-variant__cell">
                          <input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            step="any"
                            className={`vprod-input ${err.stockQuantity ? 'vprod-input--error' : ''}`}
                            value={v.stockQuantity}
                            placeholder="Không giới hạn"
                            title="Bỏ trống = không giới hạn"
                            aria-label={`Tồn kho phân loại ${i + 1}`}
                            onChange={(e) => updateVariant(v.key, { stockQuantity: e.target.value })}
                          />
                          {err.stockQuantity && <span className="vprod-field-error">{err.stockQuantity}</span>}
                        </div>
                        <button
                          type="button"
                          className="vprod-variant__remove"
                          title="Xóa phân loại"
                          aria-label={`Xóa phân loại ${i + 1}`}
                          onClick={() => removeVariant(v.key)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {form.variants.length < MAX_VARIANTS && (
                <button type="button" className="vprod-variant-add" onClick={addVariant}>
                  <Plus size={15} /> {form.variants.length === 0 ? 'Thêm phân loại' : 'Thêm phân loại khác'}
                </button>
              )}
              {errorText('variants')}
              <span className="vprod-hint">
                {form.variants.length === 0
                  ? 'Không có phân loại: người mua mua theo giá bán ở trên.'
                  : 'Người mua phải chọn 1 phân loại khi mua. Giá gốc (nếu có) hiển thị gạch ngang cạnh giá bán. Tồn kho bỏ trống = không giới hạn. Xóa một phân loại thì giỏ hàng đang chứa phân loại đó sẽ báo không còn bán.'}
              </span>
            </div>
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
                  {onOpenCertifications && (
                    <>
                      {' '}
                      <button type="button" className="vcert-link" onClick={onOpenCertifications}>
                        Nộp chứng nhận
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <div className="vprod-certs">
                  {approvedCerts.map((c) => {
                    const on = c.id in form.certLinks;
                    const scopeItem = form.certLinks[c.id] ?? '';
                    const exp = formatDate(c.expiryDate);
                    const state = on && scopeItem ? linkState(product?.certificationLinks, c.id, scopeItem) : null;
                    return (
                      <div key={c.id} className={`vprod-cert ${on ? 'vprod-cert--on' : ''}`}>
                        <label className="vprod-cert__head">
                          <input type="checkbox" checked={on} onChange={() => toggleCert(c)} />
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

                        {on && (
                          <div className="vprod-cert__scope">
                            <label className="vprod-label" htmlFor={`cert-scope-${c.id}`}>
                              Sản phẩm này tương ứng với dòng nào trong giấy?
                            </label>
                            <select
                              id={`cert-scope-${c.id}`}
                              className={`vprod-input ${errors.certLinks && !scopeItem ? 'vprod-input--error' : ''}`}
                              value={scopeItem}
                              onChange={(e) => setScopeItem(c.id, e.target.value)}
                            >
                              <option value="">— Chọn sản phẩm trong giấy chứng nhận —</option>
                              {c.scopeItems.map((item) => (
                                <option key={item} value={item}>
                                  {item}
                                </option>
                              ))}
                            </select>
                            {state && (
                              <span className={`vprod-link-state vprod-link-state--${state.tone}`}>
                                {state.label}
                                {state.tone === 'rejected' && state.reason ? ` — ${state.reason}` : ''}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {errorText('certLinks')}
              <span className="vprod-hint">
                Chỉ hiện chứng nhận đã được duyệt và còn hạn
                {approvedCerts.length > 0 && pendingCount > 0 ? ` (${pendingCount} chứng nhận đang chờ duyệt)` : ''}.
                Mỗi chứng nhận gắn mới sẽ được quản trị viên đối chiếu với giấy chứng nhận; nhãn chỉ hiện cho người
                mua sau khi được xác minh. Sản phẩm không có trong giấy?{' '}
                {onOpenCertifications ? (
                  <button type="button" className="vcert-link" onClick={onOpenCertifications}>
                    Cập nhật chứng nhận
                  </button>
                ) : (
                  'Hãy nộp chứng nhận mới.'
                )}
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

        {/* Cột phải: trạng thái */}
        <aside className="vprod-form__side">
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
