import { useEffect, useMemo, useState, type FC } from 'react';
import {
  Eye,
  EyeOff,
  ImageOff,
  LoaderCircle,
  Package,
  PackageCheck,
  PackageX,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { shoppingService, type Category } from '../../services/shoppingService';
import { VENDOR_PRODUCTS_MOCK, vendorProductService } from '../../services/vendorProductService';
import {
  CERTIFICATION_LABEL,
  CERT_LINK_STATUS_LABEL,
  STATUS_LABEL,
  UNIT_LABEL,
  type ProductStatus,
  type VendorCertificationInfo,
  type VendorProduct,
  type VendorProductPayload,
} from '../../types/vendorProduct';
import { VendorProductForm } from './VendorProductForm';
import './VendorProducts.css';

type StatusFilter = 'ALL' | ProductStatus;
type View = { mode: 'list' } | { mode: 'create' } | { mode: 'edit'; product: VendorProduct };

const FILTERS: StatusFilter[] = ['ALL', 'AVAILABLE', 'OUT_OF_STOCK', 'SEASONAL', 'HIDDEN'];

const formatPrice = (v: number) => new Intl.NumberFormat('vi-VN').format(v) + 'đ';

const formatDate = (iso?: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('vi-VN');
};

const STATUS_TOAST: Record<ProductStatus, string> = {
  AVAILABLE: 'Sản phẩm đã mở bán lại',
  OUT_OF_STOCK: 'Đã chuyển sang hết hàng',
  SEASONAL: 'Đã chuyển sang bán theo mùa',
  HIDDEN: 'Đã ẩn sản phẩm',
};

const formatQty = (v: number) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(v);

const MAX_STOCK_LINES = 3;

/** Ô tồn kho: null = không giới hạn; có phân loại thì liệt kê từng phân loại (mỗi loại một quy cách nên không cộng dồn) */
const StockCell: FC<{ product: VendorProduct }> = ({ product: p }) => {
  const variants = p.variants ?? [];
  if (variants.length === 0) {
    if (p.stockQuantity == null) return <span className="vprod-meta">Không giới hạn</span>;
    return (
      <span className={p.stockQuantity <= 0 ? 'vprod-field-error' : undefined}>
        {p.stockQuantity <= 0 ? 'Hết hàng' : `${formatQty(p.stockQuantity)} ${UNIT_LABEL[p.unit]}`}
      </span>
    );
  }
  if (variants.every((v) => v.stockQuantity == null)) return <span className="vprod-meta">Không giới hạn</span>;
  return (
    <>
      {variants.slice(0, MAX_STOCK_LINES).map((v) => (
        <span
          key={v.id}
          className={v.stockQuantity != null && v.stockQuantity <= 0 ? 'vprod-field-error' : 'vprod-meta'}
          style={{ display: 'block' }}
        >
          {v.name}: {v.stockQuantity == null ? 'không giới hạn' : v.stockQuantity <= 0 ? 'hết' : formatQty(v.stockQuantity)}
        </span>
      ))}
      {variants.length > MAX_STOCK_LINES && (
        <span className="vprod-meta" style={{ display: 'block' }}>
          +{variants.length - MAX_STOCK_LINES} phân loại khác
        </span>
      )}
    </>
  );
};

const normalize = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');

interface VendorProductsSectionProps {
  /** Chuyển sang tab Chứng nhận (khi gian hàng chưa có chứng nhận được duyệt) */
  onOpenCertifications?: () => void;
}

export const VendorProductsSection: FC<VendorProductsSectionProps> = ({ onOpenCertifications }) => {
  const [products, setProducts] = useState<VendorProduct[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [certifications, setCertifications] = useState<VendorCertificationInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [view, setView] = useState<View>({ mode: 'list' });
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [keyword, setKeyword] = useState('');
  const [pendingDelete, setPendingDelete] = useState<VendorProduct | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      vendorProductService.list(),
      shoppingService.getCategories().catch(() => [] as Category[]),
      vendorProductService.myCertifications().catch(() => [] as VendorCertificationInfo[]),
    ])
      .then(([items, cats, certs]) => {
        if (!active) return;
        setProducts(items);
        setCategories(cats);
        setCertifications(certs);
      })
      .catch((err) => active && setLoadError(err instanceof Error ? err.message : 'Không tải được sản phẩm'))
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

  const counts = useMemo(() => {
    const c: Record<StatusFilter, number> = { ALL: products.length, AVAILABLE: 0, OUT_OF_STOCK: 0, SEASONAL: 0, HIDDEN: 0 };
    products.forEach((p) => (c[p.status] += 1));
    return c;
  }, [products]);

  const visible = useMemo(() => {
    const q = normalize(keyword.trim());
    return products.filter(
      (p) =>
        (statusFilter === 'ALL' || p.status === statusFilter) &&
        (!categoryFilter || String(p.categoryId) === categoryFilter) &&
        (!q || normalize(p.name).includes(q)),
    );
  }, [products, statusFilter, categoryFilter, keyword]);

  const categoryName = (id: number) => categories.find((c) => c.id === id)?.name;

  const handleSubmit = async (payload: VendorProductPayload) => {
    const name = categoryName(payload.categoryId);
    if (view.mode === 'edit') {
      const updated = await vendorProductService.update(view.product.id, payload, name);
      setProducts((list) => list.map((p) => (p.id === updated.id ? updated : p)));
      setToast('Đã lưu thay đổi');
    } else {
      const created = await vendorProductService.create(payload, name);
      setProducts((list) => [created, ...list]);
      setToast('Đã đăng bán sản phẩm');
    }
    setView({ mode: 'list' });
  };

  const changeStatus = async (p: VendorProduct, next: ProductStatus) => {
    setBusyId(p.id);
    try {
      const updated = await vendorProductService.updateStatus(p.id, next);
      setProducts((list) => list.map((x) => (x.id === updated.id ? updated : x)));
      setToast(STATUS_TOAST[next]);
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Cập nhật thất bại');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setBusyId(target.id);
    try {
      await vendorProductService.remove(target.id);
      setProducts((list) => list.filter((x) => x.id !== target.id));
      setToast('Đã xóa sản phẩm');
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Xóa thất bại');
    } finally {
      setBusyId(null);
      setPendingDelete(null);
    }
  };

  if (view.mode !== 'list') {
    return (
      <VendorProductForm
        key={view.mode === 'edit' ? view.product.id : 'new'}
        product={view.mode === 'edit' ? view.product : null}
        categories={categories}
        certifications={certifications}
        onOpenCertifications={onOpenCertifications}
        onCancel={() => setView({ mode: 'list' })}
        onSubmit={handleSubmit}
      />
    );
  }

  return (
    <>
      <header className="vendor-channel__page-head">
        <div>
          <h1 className="vendor-channel__page-title">Sản phẩm</h1>
          <p className="vendor-channel__page-desc">Quản lý nông sản đang đăng bán trong gian hàng của bạn.</p>
        </div>
        <button
          type="button"
          className="vendor-channel__btn vendor-channel__btn--primary"
          onClick={() => setView({ mode: 'create' })}
        >
          <Plus size={16} /> Thêm sản phẩm
        </button>
      </header>

      {VENDOR_PRODUCTS_MOCK && (
        <div className="vprod-mock-note">
          Đang dùng <strong>dữ liệu mẫu</strong> để xem giao diện — thay đổi sẽ mất khi tải lại trang.
        </div>
      )}

      <section className="vendor-channel__panel vprod-list">
        <div className="vprod-tabs" role="tablist" aria-label="Lọc theo trạng thái">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={statusFilter === f}
              className={`vprod-tab ${statusFilter === f ? 'vprod-tab--on' : ''}`}
              onClick={() => setStatusFilter(f)}
            >
              {f === 'ALL' ? 'Tất cả' : STATUS_LABEL[f]}
              <span className="vprod-tab__count">{counts[f]}</span>
            </button>
          ))}
        </div>

        <div className="vprod-toolbar">
          <div className="vprod-search">
            <Search size={16} />
            <input
              type="search"
              placeholder="Tìm theo tên sản phẩm"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              aria-label="Tìm theo tên sản phẩm"
            />
          </div>
          <select
            className="vprod-input vprod-toolbar__select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Lọc theo danh mục"
          >
            <option value="">Tất cả danh mục</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="vprod-state">
            <LoaderCircle size={26} className="vendor-channel__spinner" />
            <span>Đang tải sản phẩm...</span>
          </div>
        ) : loadError ? (
          <div className="vprod-state vprod-state--error">{loadError}</div>
        ) : products.length === 0 ? (
          <div className="vprod-state">
            <span className="vendor-channel__center-icon">
              <Package size={26} />
            </span>
            <strong>Gian hàng chưa có sản phẩm</strong>
            <span>Đăng sản phẩm đầu tiên để bắt đầu bán hàng.</span>
            <button
              type="button"
              className="vendor-channel__btn vendor-channel__btn--primary"
              onClick={() => setView({ mode: 'create' })}
            >
              <Plus size={16} /> Thêm sản phẩm
            </button>
          </div>
        ) : visible.length === 0 ? (
          <div className="vprod-state">Không có sản phẩm phù hợp bộ lọc.</div>
        ) : (
          <div className="vprod-table-wrap">
            <table className="vprod-table">
              <thead>
                <tr>
                  <th>Sản phẩm</th>
                  <th>Giá bán</th>
                  <th>Tồn kho</th>
                  <th>Trạng thái</th>
                  <th>Cập nhật</th>
                  <th aria-label="Thao tác" />
                </tr>
              </thead>
              <tbody>
                {visible.map((p) => {
                  const img = p.imageUrls?.[0];
                  const busy = busyId === p.id;
                  return (
                    <tr key={p.id} className={p.status === 'HIDDEN' ? 'vprod-row--hidden' : ''}>
                      <td>
                        <div className="vprod-cell-product">
                          {img ? (
                            <img className="vprod-thumb" src={img} alt="" />
                          ) : (
                            <span className="vprod-thumb vprod-thumb--empty" aria-hidden="true">
                              <ImageOff size={18} />
                            </span>
                          )}
                          <div className="vprod-cell-info">
                            <span className="vprod-name">{p.name}</span>
                            <span className="vprod-meta">
                              {p.categoryName || categoryName(p.categoryId) || 'Chưa phân loại'}
                            </span>
                            {(p.certificationLinks?.length ?? 0) > 0 && (
                              <span className="vprod-cert-tags">
                                {p.certificationLinks!.map((l) => (
                                  <span
                                    key={l.vendorCertificationId}
                                    className={`vprod-cert-tag vprod-cert-tag--${l.status.toLowerCase()}`}
                                    title={
                                      `${CERT_LINK_STATUS_LABEL[l.status]} · ${l.certificateCode} · ${l.scopeItem}` +
                                      (l.rejectionReason ? `\nLý do: ${l.rejectionReason}` : '')
                                    }
                                  >
                                    {CERTIFICATION_LABEL[l.certificationType]}
                                    {l.status === 'APPROVED' ? ' ✓' : l.status === 'PENDING' ? ' · chờ' : ' · từ chối'}
                                  </span>
                                ))}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td data-label="Giá bán">
                        <span className="vprod-price">
                          {p.variants && p.variants.length > 0 ? 'Từ ' : ''}
                          {formatPrice(p.price)}
                        </span>
                        <span className="vprod-meta"> / {UNIT_LABEL[p.unit]}</span>
                        {p.variants && p.variants.length > 0 && (
                          <span className="vprod-meta" style={{ display: 'block' }}>
                            {p.variants.length} phân loại
                          </span>
                        )}
                      </td>
                      <td data-label="Tồn kho">
                        <StockCell product={p} />
                      </td>
                      <td data-label="Trạng thái">
                        <span className={`vprod-status vprod-status--${p.status.toLowerCase()}`}>
                          {STATUS_LABEL[p.status]}
                        </span>
                      </td>
                      <td data-label="Cập nhật" className="vprod-meta">
                        {formatDate(p.updatedAt ?? p.createdAt)}
                      </td>
                      <td className="vprod-actions">
                        <button
                          type="button"
                          className="vprod-icon-btn"
                          title="Sửa"
                          aria-label={`Sửa ${p.name}`}
                          onClick={() => setView({ mode: 'edit', product: p })}
                        >
                          <Pencil size={16} />
                        </button>
                        {p.status !== 'HIDDEN' && (
                          <button
                            type="button"
                            className="vprod-icon-btn"
                            title={p.status === 'OUT_OF_STOCK' ? 'Mở bán lại' : 'Đánh dấu hết hàng'}
                            aria-label={`${p.status === 'OUT_OF_STOCK' ? 'Mở bán lại' : 'Đánh dấu hết hàng'} ${p.name}`}
                            disabled={busy}
                            onClick={() =>
                              void changeStatus(p, p.status === 'OUT_OF_STOCK' ? 'AVAILABLE' : 'OUT_OF_STOCK')
                            }
                          >
                            {p.status === 'OUT_OF_STOCK' ? <PackageCheck size={16} /> : <PackageX size={16} />}
                          </button>
                        )}
                        <button
                          type="button"
                          className="vprod-icon-btn"
                          title={p.status === 'HIDDEN' ? 'Hiện lại' : 'Ẩn'}
                          aria-label={`${p.status === 'HIDDEN' ? 'Hiện lại' : 'Ẩn'} ${p.name}`}
                          disabled={busy}
                          onClick={() => void changeStatus(p, p.status === 'HIDDEN' ? 'AVAILABLE' : 'HIDDEN')}
                        >
                          {p.status === 'HIDDEN' ? <Eye size={16} /> : <EyeOff size={16} />}
                        </button>
                        <button
                          type="button"
                          className="vprod-icon-btn vprod-icon-btn--danger"
                          title="Xóa"
                          aria-label={`Xóa ${p.name}`}
                          disabled={busy}
                          onClick={() => setPendingDelete(p)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {pendingDelete && (
        <div className="vprod-modal-backdrop" onClick={() => setPendingDelete(null)}>
          <div
            className="vprod-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="vprod-delete-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="vprod-delete-title" className="vprod-group__title">
              Xóa sản phẩm?
            </h2>
            <p className="vendor-channel__card-text">
              “{pendingDelete.name}” sẽ bị gỡ khỏi gian hàng. Đơn hàng cũ có sản phẩm này vẫn được giữ nguyên.
            </p>
            <div className="vprod-modal__actions">
              <button
                type="button"
                className="vendor-channel__btn vendor-channel__btn--ghost"
                onClick={() => setPendingDelete(null)}
              >
                Hủy
              </button>
              <button
                type="button"
                className="vendor-channel__btn vprod-btn-danger"
                disabled={busyId === pendingDelete.id}
                onClick={() => void confirmDelete()}
              >
                <Trash2 size={16} /> Xóa sản phẩm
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

export default VendorProductsSection;
