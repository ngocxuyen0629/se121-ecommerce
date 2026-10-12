import { useEffect, useMemo, useState, type FC, type FormEvent } from 'react';
import { ArrowLeft, CalendarDays, Leaf, MapPin, ShoppingBag, Store, X } from 'lucide-react';
import {
  shoppingService,
  isLoggedIn,
  formatVnd,
  UNIT_LABELS,
  SEASON_LABELS,
  CERT_LABELS,
  type Category,
  type ProductPage,
  type ProductSummary,
} from '../services/shoppingService';
import './ShoppingPages.css';
import './ProductListPage.css';

interface ProductListPageProps {
  categoryId?: number;
  onSelectCategory: (categoryId?: number) => void;
  onNavigateHome: () => void;
  onNavigateCart: () => void;
  onNavigateAuth: () => void;
}

interface Filters {
  keyword: string;
  region: string;
  season: string;
  certification: string;
  minPrice: string;
  maxPrice: string;
}

const EMPTY_FILTERS: Filters = { keyword: '', region: '', season: '', certification: '', minPrice: '', maxPrice: '' };

const SORTS = [
  { id: 'newest', label: 'Mới nhất' },
  { id: 'price_asc', label: 'Giá tăng dần' },
  { id: 'price_desc', label: 'Giá giảm dần' },
  { id: 'name', label: 'Tên A-Z' },
];

const fmtDate = (iso?: string | null) => {
  if (!iso) return null;
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

const statusLabel = (status: string) =>
  status === 'SEASONAL' ? 'Theo mùa' : status === 'OUT_OF_STOCK' ? 'Hết hàng' : null;

export const ProductListPage: FC<ProductListPageProps> = ({
  categoryId,
  onSelectCategory,
  onNavigateHome,
  onNavigateCart,
  onNavigateAuth,
}) => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [regions, setRegions] = useState<string[]>([]);
  const [draft, setDraft] = useState<Filters>(EMPTY_FILTERS);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [sort, setSort] = useState('newest');
  const [pageState, setPageState] = useState({ page: 0, categoryId });
  // Đổi danh mục thì tự về trang 1 mà không cần dựng lại cả trang (giữ nguyên bộ lọc)
  const page = pageState.categoryId === categoryId ? pageState.page : 0;
  const setPage = (p: number) => setPageState({ page: p, categoryId });
  const [toast, setToast] = useState<string | null>(null);
  const [selected, setSelected] = useState<ProductSummary | null>(null);
  const [qty, setQty] = useState(1);
  const [imgIdx, setImgIdx] = useState(0);
  // Kết quả gắn với khóa truy vấn đã gửi => "đang tải" khi khóa hiện tại chưa có kết quả
  const [result, setResult] = useState<{
    key: string;
    data: ProductPage | null;
    error: string | null;
  } | null>(null);

  const queryKey = JSON.stringify([categoryId ?? null, filters, sort, page]);
  const data = result?.data ?? null;
  const error = result?.error ?? null;
  const loading = result?.key !== queryKey;

  useEffect(() => {
    shoppingService.getCategories().then(setCategories).catch(() => setCategories([]));
    shoppingService.getRegions().then(setRegions).catch(() => setRegions([]));
  }, []);

  useEffect(() => {
    let cancelled = false;
    const num = (v: string) => (v.trim() === '' || Number.isNaN(Number(v)) ? undefined : Number(v));
    shoppingService
      .searchProducts({
        categoryId,
        keyword: filters.keyword.trim() || undefined,
        region: filters.region || undefined,
        season: filters.season || undefined,
        certification: filters.certification || undefined,
        minPrice: num(filters.minPrice),
        maxPrice: num(filters.maxPrice),
        sort,
        page,
        size: 12,
      })
      .then((d) => !cancelled && setResult({ key: queryKey, data: d, error: null }))
      .catch((e) =>
        !cancelled &&
        setResult({
          key: queryKey,
          data: null,
          error: e instanceof Error ? e.message : 'Không tải được danh sách sản phẩm',
        }),
      );
    return () => {
      cancelled = true;
    };
  }, [categoryId, filters, sort, page, queryKey]);

  const activeChips = useMemo(() => {
    const chips: { key: keyof Filters; label: string }[] = [];
    if (filters.keyword) chips.push({ key: 'keyword', label: `"${filters.keyword}"` });
    if (filters.region) chips.push({ key: 'region', label: filters.region });
    if (filters.season) chips.push({ key: 'season', label: SEASON_LABELS[filters.season] ?? filters.season });
    if (filters.certification) chips.push({ key: 'certification', label: CERT_LABELS[filters.certification] ?? filters.certification });
    if (filters.minPrice || filters.maxPrice) {
      chips.push({ key: 'minPrice', label: `Giá ${filters.minPrice || 0}đ – ${filters.maxPrice ? filters.maxPrice + 'đ' : '∞'}` });
    }
    return chips;
  }, [filters]);

  const applyFilters = (next: Filters) => {
    setDraft(next);
    setFilters(next);
    setPage(0);
  };

  const submitFilters = (e: FormEvent) => {
    e.preventDefault();
    setFilters(draft);
    setPage(0);
  };

  const removeChip = (key: keyof Filters) => {
    const next = { ...filters, [key]: '' };
    if (key === 'minPrice') next.maxPrice = '';
    applyFilters(next);
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const addToCart = async (p: ProductSummary, quantity = 1) => {
    if (!isLoggedIn()) {
      onNavigateAuth();
      return;
    }
    try {
      await shoppingService.addToCart(p.id, quantity);
      showToast(`Đã thêm ${quantity} × "${p.name}" vào giỏ hàng!`);
    } catch (e) {
      if (!isLoggedIn()) {
        onNavigateAuth();
        return;
      }
      showToast(e instanceof Error ? e.message : 'Không thể thêm vào giỏ hàng');
    }
  };

  const openDetail = (p: ProductSummary) => {
    setSelected(p);
    setQty(1);
    setImgIdx(0);
  };

  const current = categories.find((c) => c.id === categoryId);
  const unit = (u: string) => UNIT_LABELS[u] ?? u;

  return (
    <div className="shop-page">
      {toast && <div className="plist__toast" role="status">{toast}</div>}

      <div className="shop-page__bar">
        <button type="button" onClick={onNavigateHome}>
          <ArrowLeft size={18} /> Trang chủ
        </button>
        <h1 className="shop-page__title">Nông sản</h1>
        <button type="button" style={{ marginLeft: 'auto' }} onClick={onNavigateCart}>
          <ShoppingBag size={18} /> Giỏ hàng
        </button>
      </div>

      {/* Banner danh mục */}
      <section className="plist-banner" style={current?.imageUrl ? { backgroundImage: `url(${current.imageUrl})` } : undefined}>
        <div className="plist-banner__overlay">
          <h2>{current ? current.name : 'Tất cả nông sản'}</h2>
          <p>{current?.description ?? 'Nông sản tươi, nguồn gốc minh bạch từ các nhà vườn và hợp tác xã uy tín.'}</p>
          {data && <span className="plist-banner__count">{data.totalElements} sản phẩm</span>}
        </div>
      </section>

      <div className="plist plist--with-side">
        {/* Bộ lọc */}
        <aside className="plist-side">
          <form onSubmit={submitFilters} className="shop-card plist-filter">
            <h3>Bộ lọc</h3>

            <label>
              Từ khóa
              <input
                value={draft.keyword}
                onChange={(e) => setDraft({ ...draft, keyword: e.target.value })}
                placeholder="Tên sản phẩm, vùng miền..."
              />
            </label>

            <label>
              Vùng miền
              <select value={draft.region} onChange={(e) => applyFilters({ ...draft, region: e.target.value })}>
                <option value="">Tất cả</option>
                {regions.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </label>

            <label>
              Mùa vụ
              <select value={draft.season} onChange={(e) => applyFilters({ ...draft, season: e.target.value })}>
                <option value="">Tất cả</option>
                {Object.entries(SEASON_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>{label}</option>
                ))}
              </select>
            </label>

            <label>
              Chứng nhận
              <select value={draft.certification} onChange={(e) => applyFilters({ ...draft, certification: e.target.value })}>
                <option value="">Tất cả</option>
                {Object.entries(CERT_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>{label}</option>
                ))}
              </select>
            </label>

            <div className="plist-filter__price">
              <label>
                Giá từ (đ)
                <input
                  inputMode="numeric"
                  value={draft.minPrice}
                  onChange={(e) => setDraft({ ...draft, minPrice: e.target.value.replace(/\D/g, '') })}
                />
              </label>
              <label>
                Đến (đ)
                <input
                  inputMode="numeric"
                  value={draft.maxPrice}
                  onChange={(e) => setDraft({ ...draft, maxPrice: e.target.value.replace(/\D/g, '') })}
                />
              </label>
            </div>

            <button type="submit" className="shop-btn">Áp dụng</button>
            <button type="button" className="shop-btn shop-btn--ghost" onClick={() => applyFilters(EMPTY_FILTERS)}>
              Xóa bộ lọc
            </button>
          </form>
        </aside>

        <div className="plist-main">
          <div className="plist__chips">
            <button
              type="button"
              className={`plist__chip ${!categoryId ? 'plist__chip--active' : ''}`}
              onClick={() => onSelectCategory(undefined)}
            >
              Tất cả
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`plist__chip ${c.id === categoryId ? 'plist__chip--active' : ''}`}
                onClick={() => onSelectCategory(c.id)}
              >
                {c.name}
              </button>
            ))}
          </div>

          <div className="plist__head">
            <div className="plist-active">
              {activeChips.map((c) => (
                <button key={c.key} type="button" className="plist-active__chip" onClick={() => removeChip(c.key)}>
                  {c.label} <X size={12} />
                </button>
              ))}
            </div>
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(0);
              }}
              aria-label="Sắp xếp"
            >
              {SORTS.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </div>

          {error && <div className="shop-error">{error}</div>}
          {loading && !data ? (
            <div className="shop-empty">Đang tải sản phẩm...</div>
          ) : data && data.content.length === 0 ? (
            <div className="shop-empty">Không có sản phẩm phù hợp với bộ lọc.</div>
          ) : (
            <div className={`plist__grid plist__grid--3 ${loading ? 'plist__grid--loading' : ''}`}>
              {data?.content.map((p) => {
                const tag = statusLabel(p.status);
                const soldOut = p.status === 'OUT_OF_STOCK';
                return (
                  <div className="pcard" key={p.id}>
                    <button type="button" className="pcard__img" onClick={() => openDetail(p)} aria-label={`Xem ${p.name}`}>
                      <img src={p.imageUrls?.[0] ?? ''} alt={p.name} />
                      {tag && <span className={`pcard__status ${soldOut ? 'pcard__status--out' : ''}`}>{tag}</span>}
                    </button>
                    <div className="pcard__body">
                      <div className="pcard__certs">
                        {(p.certifications ?? []).map((c) => (
                          <span key={c} className="badge-cert"><Leaf size={11} />{CERT_LABELS[c] ?? c}</span>
                        ))}
                      </div>
                      <button type="button" className="pcard__name pcard__name--link" onClick={() => openDetail(p)}>
                        {p.name}
                      </button>
                      <div className="pcard__meta"><MapPin size={12} /> {p.region ?? 'Việt Nam'}
                        {p.season && <> · {SEASON_LABELS[p.season] ?? p.season}</>}
                      </div>
                      {p.vendorName && <div className="pcard__meta"><Store size={12} /> {p.vendorName}</div>}
                      {p.harvestDate && (
                        <div className="pcard__meta"><CalendarDays size={12} /> Thu hoạch {fmtDate(p.harvestDate)}
                          {p.expiryDate && <> · HSD {fmtDate(p.expiryDate)}</>}
                        </div>
                      )}
                      <div className="pcard__price">
                        {formatVnd(p.price)} <span>/ {unit(p.unit)}</span>
                      </div>
                      <div className="pcard__actions">
                        <button type="button" className="shop-btn shop-btn--ghost" onClick={() => openDetail(p)}>Chi tiết</button>
                        <button type="button" className="shop-btn" disabled={soldOut} onClick={() => addToCart(p)}>
                          {soldOut ? 'Hết hàng' : 'Thêm'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {data && data.totalPages > 1 && (
            <div className="plist__pager">
              <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>‹</button>
              {Array.from({ length: data.totalPages }, (_, i) => (
                <button key={i} type="button" className={i === page ? 'plist__chip--active' : ''} onClick={() => setPage(i)}>
                  {i + 1}
                </button>
              ))}
              <button type="button" disabled={page >= data.totalPages - 1} onClick={() => setPage(page + 1)}>›</button>
            </div>
          )}
        </div>
      </div>

      {/* Chi tiết sản phẩm */}
      {selected && (
        <div className="pmodal" role="dialog" aria-modal="true" onClick={() => setSelected(null)}>
          <div className="pmodal__box" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="pmodal__close" onClick={() => setSelected(null)} aria-label="Đóng">
              <X size={18} />
            </button>
            <div className="pmodal__gallery">
              <img className="pmodal__main" src={selected.imageUrls?.[imgIdx] ?? ''} alt={selected.name} />
              {(selected.imageUrls?.length ?? 0) > 1 && (
                <div className="pmodal__thumbs">
                  {selected.imageUrls!.map((u, i) => (
                    <button key={u + i} type="button" className={i === imgIdx ? 'is-active' : ''} onClick={() => setImgIdx(i)}>
                      <img src={u} alt="" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="pmodal__info">
              <div className="pcard__certs">
                {(selected.certifications ?? []).map((c) => (
                  <span key={c} className="badge-cert"><Leaf size={11} />{CERT_LABELS[c] ?? c}</span>
                ))}
                {statusLabel(selected.status) && <span className="badge-cert badge-cert--status">{statusLabel(selected.status)}</span>}
              </div>
              <h2>{selected.name}</h2>
              <div className="pmodal__price">{formatVnd(selected.price)} <span>/ {unit(selected.unit)}</span></div>
              {selected.description && <p>{selected.description}</p>}

              <dl className="pmodal__facts">
                <dt>Danh mục</dt><dd>{selected.categoryName}</dd>
                {selected.region && (<><dt>Vùng miền</dt><dd>{selected.region}</dd></>)}
                {selected.season && (<><dt>Mùa vụ</dt><dd>{SEASON_LABELS[selected.season] ?? selected.season}</dd></>)}
                {selected.vendorName && (<><dt>Nhà vườn</dt><dd>{selected.vendorName}</dd></>)}
                {selected.harvestDate && (<><dt>Ngày thu hoạch</dt><dd>{fmtDate(selected.harvestDate)}</dd></>)}
                {selected.expiryDate && (<><dt>Hạn sử dụng</dt><dd>{fmtDate(selected.expiryDate)}</dd></>)}
              </dl>

              {selected.cultivationProcess && (
                <div className="pmodal__block"><strong>Quy trình canh tác</strong><p>{selected.cultivationProcess}</p></div>
              )}
              {selected.freshnessNote && (
                <div className="pmodal__block"><strong>Độ tươi &amp; bảo quản</strong><p>{selected.freshnessNote}</p></div>
              )}

              <div className="pmodal__buy">
                <div className="qty">
                  <button type="button" disabled={qty <= 1} onClick={() => setQty(qty - 1)}>−</button>
                  <span>{qty}</span>
                  <button type="button" onClick={() => setQty(qty + 1)}>+</button>
                </div>
                <button
                  type="button"
                  className="shop-btn"
                  disabled={selected.status === 'OUT_OF_STOCK'}
                  onClick={async () => {
                    await addToCart(selected, qty);
                    setSelected(null);
                  }}
                >
                  Thêm vào giỏ · {formatVnd(selected.price * qty)}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default ProductListPage;
