import { useEffect, useMemo, useState, type FC, type FormEvent, type MouseEvent } from 'react';
import { LayoutGrid, List, X, Check, Search } from 'lucide-react';
import { HomeHeader } from '../components/home/HomeHeader';
import { HomeFooter } from '../components/home/HomeFooter';
import { AiChatWidget } from '../components/ai/AiChatWidget';
import { ProductHero } from '../components/product/ProductHero';
import { ProductSidebarFilter } from '../components/product/ProductSidebarFilter';
import { ProductCard } from '../components/product/ProductCard';
import { ProductPolicyBanner } from '../components/product/ProductPolicyBanner';
import { ProductPagination } from '../components/product/ProductPagination';
import type { SidebarOption } from '../components/product/ProductSidebarFilter';
import type { ProductItemData } from '../data/mockProductsData';
import { shoppingService, isLoggedIn, type ProductSummary } from '../services/shoppingService';
import { useStoreCategories } from '../hooks/useStoreCategories';
import { toProductCard } from '../utils/productCard';
import { getStoredCartCount, subscribeCartCount } from '../services/cartStorage';
import { addItem, resetCart, subscribeCartNotice } from '../services/cartSync';
import { userService } from '../services/userService';
import './ProductListPage.css';
import { authService } from '../services/authService';

interface ProductListPageProps {
  categoryId?: number;
  initialKeyword?: string;
  onSelectCategory?: (categoryId?: number) => void;
  onNavigateHome: () => void;
  onNavigateCart: () => void;
  onNavigateAuth: (tab?: 'login' | 'register') => void;
  onNavigateProfile?: (tab?: string) => void;
  onNavigateProductDetail?: (productId: number) => void;
  onNavigateProducts?: (categoryId?: number, keyword?: string) => void;
}

interface UserSession {
  fullName?: string;
  email?: string;
  role?: string;
  roles?: string[];
}

const normalizeSearchText = (str: string) => {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .trim();
};

/** Khóa danh mục đang chọn = id danh mục backend (chuỗi), 'all' = tất cả. Đọc thêm ?category= trên URL. */
const toCatKey = (catId?: number | string): string => {
  const target =
    catId ?? (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('category') : null);
  const num = Number(target);
  return target != null && target !== '' && Number.isInteger(num) && num > 0 ? String(num) : 'all';
};

/** Tải toàn bộ sản phẩm đang bán từ API công khai (lọc / tìm kiếm / phân trang làm ở client) */
const fetchAllProducts = async (): Promise<ProductSummary[]> => {
  const all: ProductSummary[] = [];
  for (let page = 0; page < 20; page++) {
    const res = await shoppingService.searchProducts({ page, size: 100, sort: 'newest' });
    all.push(...res.content);
    if (page >= res.totalPages - 1) break;
  }
  return all;
};

export const ProductListPage: FC<ProductListPageProps> = ({
  categoryId,
  initialKeyword,
  onSelectCategory,
  onNavigateHome,
  onNavigateCart,
  onNavigateAuth,
  onNavigateProfile,
  onNavigateProductDetail,
  onNavigateProducts,
}) => {
  // 1. User Session & Cart Count
  const [currentUser, setCurrentUser] = useState<UserSession | null>(() => {
    const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
    const savedUserStr = localStorage.getItem('user') || sessionStorage.getItem('user');
    if (!token || !savedUserStr) return null;
    try {
      return JSON.parse(savedUserStr);
    } catch {
      return null;
    }
  });
  const [cartCount, setCartCount] = useState<number>(() => getStoredCartCount());

  useEffect(() => {
    const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
    if (!token) return;
    userService.getMyProfile().then((profile) => {
      if (profile) {
        const profileName = profile.name || profile.email;
        setCurrentUser((prev) => ({
          ...prev,
          fullName: profileName,
          email: profile.email || prev?.email,
          role: profile.role || prev?.role,
          roles: profile.roles ?? prev?.roles,
        }));
        try {
          const raw = localStorage.getItem('user') || sessionStorage.getItem('user');
          const prevObj = raw ? JSON.parse(raw) : {};
          const merged = { ...prevObj, fullName: profileName, name: profileName, email: profile.email || prevObj.email, role: profile.role || prevObj.role, roles: profile.roles ?? prevObj.roles };
          if (localStorage.getItem('accessToken')) {
            localStorage.setItem('user', JSON.stringify(merged));
          } else {
            sessionStorage.setItem('user', JSON.stringify(merged));
          }
        } catch {
          // Bỏ qua: dữ liệu user trong storage hỏng thì giữ nguyên
        }
      }
    }).catch(() => { });
  }, []);

  useEffect(() => {
    return subscribeCartCount(setCartCount);
  }, []);

  const handleLogout = () => {
    authService.endSession();
    setCurrentUser(null);
    resetCart();
    showToast('Đã đăng xuất thành công!');
  };

  // 2. Pagination & Sorting & View Mode
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(16);
  const [sortOrder, setSortOrder] = useState<string>('popular');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Search keyword state (synced with initialKeyword / URL param)
  const [searchKeyword, setSearchKeyword] = useState<string>(() => {
    if (initialKeyword !== undefined) return initialKeyword;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('q') || params.get('keyword') || '';
    }
    return '';
  });

  // Đồng bộ khi initialKeyword từ bên ngoài thay đổi (điều chỉnh state ngay trong lúc render)
  const [prevInitialKeyword, setPrevInitialKeyword] = useState(initialKeyword);
  if (initialKeyword !== prevInitialKeyword) {
    setPrevInitialKeyword(initialKeyword);
    if (initialKeyword !== undefined) {
      setSearchKeyword(initialKeyword);
      setCurrentPage(1);
    }
  }

  // 3. Category selection (derived state with override support)
  const [prevCategoryId, setPrevCategoryId] = useState(categoryId);
  const [overrideCatId, setOverrideCatId] = useState<string | null>(null);

  if (categoryId !== prevCategoryId) {
    setPrevCategoryId(categoryId);
    setOverrideCatId(null);
  }

  const selectedCatId = overrideCatId ?? toCatKey(categoryId);

  // Dữ liệu thật từ backend
  const storeCategories = useStoreCategories();
  const [products, setProducts] = useState<ProductItemData[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAllProducts()
      .then((list) => active && setProducts(list.map(toProductCard)))
      .catch((err) => active && setLoadError(err instanceof Error ? err.message : 'Không tải được sản phẩm'))
      .finally(() => active && setLoadingProducts(false));
    return () => {
      active = false;
    };
  }, []);

  const categoryName = (key: string) => storeCategories.find((c) => String(c.id) === key)?.name;

  const sidebarCategories: SidebarOption[] = useMemo(
    () => [
      { id: 'all', name: 'Tất cả sản phẩm', count: products.length },
      ...storeCategories.map((c) => ({
        id: String(c.id),
        name: c.name,
        count: products.filter((p) => p.categoryId === c.id).length,
      })),
    ],
    [storeCategories, products],
  );

  const sidebarRegions: SidebarOption[] = useMemo(() => {
    const counts = new Map<string, number>();
    products.forEach((p) => {
      if (p.region) counts.set(p.region, (counts.get(p.region) ?? 0) + 1);
    });
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([region, count]) => ({ id: region, name: region, count }));
  }, [products]);

  const certCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    products.forEach((p) => p.certTypes?.forEach((c) => (counts[c] = (counts[c] ?? 0) + 1)));
    return counts;
  }, [products]);

  const handleSelectCategory = (id: string) => {
    setOverrideCatId(id);
    setCurrentPage(1);
    if (onSelectCategory) {
      onSelectCategory(id === 'all' ? undefined : Number(id));
    }
  };

  // 4. Filters State
  const [selectedCerts, setSelectedCerts] = useState<string[]>([]);
  const [selectedRegions, setSelectedRegions] = useState<string[]>([]);
  const [priceRadio, setPriceRadio] = useState<string>('all');
  const [minPriceInput, setMinPriceInput] = useState<string>('');
  const [maxPriceInput, setMaxPriceInput] = useState<string>('');
  const [selectedHarvests, setSelectedHarvests] = useState<string[]>([]);
  const [selectedPackagings, setSelectedPackagings] = useState<string[]>([]);

  // 5. Interactive states (Favorites, Quick View, Policy Modal, Toast)
  const [favorites, setFavorites] = useState<Record<number, boolean>>({});
  const [addedItems, setAddedItems] = useState<Record<number, boolean>>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showPolicyModal, setShowPolicyModal] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Đồng bộ giỏ nền gặp lỗi (vd sản phẩm ngừng bán): báo bằng toast
  useEffect(
    () =>
      subscribeCartNotice((msg) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(null), 3000);
      }),
    [],
  );

  const toggleFavorite = (e: MouseEvent, id: number) => {
    e.stopPropagation();
    setFavorites((prev) => {
      const nextState = !prev[id];
      showToast(nextState ? 'Đã thêm sản phẩm vào danh sách yêu thích!' : 'Đã bỏ sản phẩm khỏi yêu thích!');
      return { ...prev, [id]: nextState };
    });
  };

  const handleAddToCart = (e: MouseEvent, product: ProductItemData, quantity = 1) => {
    e.stopPropagation();
    if (!isLoggedIn()) {
      onNavigateAuth('login');
      return;
    }

    // Thêm ngay vào giỏ local, đồng bộ server chạy nền (lỗi được báo qua subscribeCartNotice)
    addItem(
      { productId: product.id, productName: product.name, imageUrl: product.imageUrl, unitPrice: product.price, unit: product.unit },
      quantity,
    );

    setAddedItems((prev) => ({ ...prev, [product.id]: true }));
    setTimeout(() => {
      setAddedItems((prev) => ({ ...prev, [product.id]: false }));
    }, 1500);
    showToast(`Đã thêm ${quantity} × "${product.name}" vào giỏ hàng!`);
  };

  const handleResetFilters = () => {
    setSearchKeyword('');
    setSelectedCerts([]);
    setSelectedRegions([]);
    setPriceRadio('all');
    setMinPriceInput('');
    setMaxPriceInput('');
    setSelectedHarvests([]);
    setSelectedPackagings([]);
    setOverrideCatId('all');
    setCurrentPage(1);
    if (onNavigateProducts) {
      onNavigateProducts(undefined, undefined);
    } else {
      const url = new URL(window.location.href);
      url.searchParams.delete('q');
      url.searchParams.delete('keyword');
      url.searchParams.delete('category');
      window.history.pushState({}, '', url.pathname);
    }
    showToast('Đã xóa tất cả bộ lọc');
  };

  const handlePriceApply = (e: FormEvent) => {
    e.preventDefault();
    setPriceRadio('custom');
    setCurrentPage(1);
    showToast('Đã áp dụng khoảng giá!');
  };

  // 6. Filter & Sort Products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      // Keyword search filter
      if (searchKeyword.trim()) {
        const queryNorm = normalizeSearchText(searchKeyword);
        const queryRaw = searchKeyword.toLowerCase().trim();

        const targets = [
          p.name,
          p.category,
          p.categorySlug,
          p.coopName,
          p.region,
          p.certBadge,
          p.metaText,
          p.description || '',
          p.season || '',
        ];

        const matchFound = targets.some((target) => {
          if (!target) return false;
          const targetRaw = target.toLowerCase();
          const targetNorm = normalizeSearchText(target);
          return targetRaw.includes(queryRaw) || targetNorm.includes(queryNorm);
        });

        if (!matchFound) return false;
      }

      // Category filter (id danh mục backend)
      if (selectedCatId !== 'all' && String(p.categoryId) !== selectedCatId) return false;

      // Certifications
      if (selectedCerts.length > 0 && !selectedCerts.some((c) => p.certTypes?.includes(c))) return false;

      // Regions
      if (selectedRegions.length > 0 && !selectedRegions.includes(p.region)) return false;

      // Price
      if (priceRadio === 'under50k' && p.price >= 50000) return false;
      if (priceRadio === '50k-150k' && (p.price < 50000 || p.price > 150000)) return false;
      if (priceRadio === '150k-300k' && (p.price < 150000 || p.price > 300000)) return false;
      if (priceRadio === 'over300k' && p.price <= 300000) return false;
      if (priceRadio === 'custom') {
        const min = minPriceInput ? Number(minPriceInput) : 0;
        const max = maxPriceInput ? Number(maxPriceInput) : Infinity;
        if (p.price < min || p.price > max) return false;
      }

      // Harvest status
      if (selectedHarvests.length > 0 && p.harvestStatus && !selectedHarvests.includes(p.harvestStatus)) return false;

      // Packaging
      if (selectedPackagings.length > 0 && p.packaging && !selectedPackagings.includes(p.packaging)) return false;

      return true;
    }).sort((a, b) => {
      if (sortOrder === 'popular') return (b.reviewCount ?? 100) - (a.reviewCount ?? 100);
      if (sortOrder === 'newest') return b.id - a.id;
      if (sortOrder === 'price_asc') return a.price - b.price;
      if (sortOrder === 'price_desc') return b.price - a.price;
      if (sortOrder === 'rating') return (b.rating ?? 4.5) - (a.rating ?? 4.5);
      return 0;
    });
  }, [
    products,
    searchKeyword,
    selectedCatId,
    selectedCerts,
    selectedRegions,
    priceRadio,
    minPriceInput,
    maxPriceInput,
    selectedHarvests,
    selectedPackagings,
    sortOrder,
  ]);

  // Phân trang ở client
  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * pageSize;
  const pageItems = filteredProducts.slice(pageStart, pageStart + pageSize);

  // 7. Active filter chips list
  const handleRemoveChip = (type: string, val?: string) => {
    if (type === 'keyword') {
      setSearchKeyword('');
      setCurrentPage(1);
      if (onNavigateProducts) {
        onNavigateProducts(categoryId, undefined);
      } else {
        const url = new URL(window.location.href);
        url.searchParams.delete('q');
        url.searchParams.delete('keyword');
        window.history.pushState({}, '', url.toString());
      }
    }
    if (type === 'category') handleSelectCategory('all');
    if (type === 'cert' && val) setSelectedCerts((prev) => prev.filter((i) => i !== val));
    if (type === 'region' && val) setSelectedRegions((prev) => prev.filter((i) => i !== val));
    if (type === 'price') {
      setPriceRadio('all');
      setMinPriceInput('');
      setMaxPriceInput('');
    }
  };

  const activeChips: { id: string; type: string; value?: string; label: string }[] = [];
  if (searchKeyword.trim()) {
    activeChips.push({
      id: 'search-keyword',
      type: 'keyword',
      value: searchKeyword,
      label: `Tìm kiếm: "${searchKeyword}"`,
    });
  }
  if (selectedCatId !== 'all') {
    const name = categoryName(selectedCatId);
    if (name) {
      activeChips.push({
        id: `cat-${selectedCatId}`,
        type: 'category',
        label: `Danh mục: ${name}`,
      });
    }
  }
  selectedCerts.forEach((c) => {
    const label = c === 'VIETGAP' ? 'Tiêu chuẩn: VietGAP' : c === 'OCOP' ? 'OCOP 4-5 Sao' : c;
    activeChips.push({ id: `cert-${c}`, type: 'cert', value: c, label });
  });
  selectedRegions.forEach((r) => {
    activeChips.push({ id: `reg-${r}`, type: 'region', value: r, label: `Vùng: ${r}` });
  });
  if (priceRadio === '50k-150k') {
    activeChips.push({ id: 'price-50-150', type: 'price', label: 'Giá: 50.000đ – 150.000đ' });
  } else if (priceRadio === 'under50k') {
    activeChips.push({ id: 'price-under50', type: 'price', label: 'Giá: Dưới 50.000đ' });
  } else if (priceRadio === '150k-300k') {
    activeChips.push({ id: 'price-150-300', type: 'price', label: 'Giá: 150.000đ – 300.000đ' });
  } else if (priceRadio === 'over300k') {
    activeChips.push({ id: 'price-over300', type: 'price', label: 'Giá: Trên 300.000đ' });
  } else if (priceRadio === 'custom' && (minPriceInput || maxPriceInput)) {
    activeChips.push({
      id: 'price-custom',
      type: 'price',
      label: `Giá: ${minPriceInput || '0'}đ – ${maxPriceInput || '∞'}đ`,
    });
  }

  return (
    <div className="plist-page">
      {/* 1. Header Area */}
      <HomeHeader
        onNavigateAuth={onNavigateAuth}
        onNavigateHome={onNavigateHome}
        onNavigateProfile={onNavigateProfile}
        currentUser={currentUser}
        onLogout={handleLogout}
        cartCount={cartCount}
        onNavigateCart={onNavigateCart}
        activeNavId="danh-muc"
        initialSearchQuery={searchKeyword}
        onNavigateProducts={(catId, keyword) => {
          if (keyword !== undefined) {
            setSearchKeyword(keyword);
            setCurrentPage(1);
            if (onNavigateProducts) {
              onNavigateProducts(catId, keyword);
            }
          } else {
            handleSelectCategory(catId ? String(catId) : 'all');
            if (onNavigateProducts) {
              onNavigateProducts(catId, undefined);
            }
          }
        }}
      />

      {/* Main Container */}
      <div className="plist-container">
        {/* 2. Breadcrumbs */}
        <nav className="plist-breadcrumb" aria-label="Breadcrumb">
          <button type="button" onClick={onNavigateHome}>Trang chủ</button>
          <span className="plist-breadcrumb__sep">›</span>
          <button type="button" onClick={() => handleSelectCategory('all')}>Danh mục</button>
          <span className="plist-breadcrumb__sep">›</span>
          <span className="plist-breadcrumb__current">
            {selectedCatId === 'all'
              ? 'Tất cả nông sản tuyển chọn'
              : categoryName(selectedCatId) || 'Danh mục'}
          </span>
        </nav>

        {/* 3. Hero Promotional Banner */}
        <ProductHero />

        {/* 4. Two-Column Layout (Sidebar + Main Grid) */}
        <div className="plist-layout">
          {/* Left Column: Filter Sidebar */}
          <ProductSidebarFilter
            categories={sidebarCategories}
            regions={sidebarRegions}
            certCounts={certCounts}
            selectedCatId={selectedCatId}
            onSelectCategory={handleSelectCategory}
            selectedCerts={selectedCerts}
            onToggleCert={(id) => {
              setSelectedCerts((prev) =>
                prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
              );
            }}
            selectedRegions={selectedRegions}
            onToggleRegion={(id) => {
              setSelectedRegions((prev) =>
                prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
              );
            }}
            priceRadio={priceRadio}
            onSelectPriceRadio={(id) => {
              setPriceRadio((prev) => (prev === id ? 'all' : id));
            }}
            minPriceInput={minPriceInput}
            maxPriceInput={maxPriceInput}
            onMinPriceChange={setMinPriceInput}
            onMaxPriceChange={setMaxPriceInput}
            onApplyCustomPrice={handlePriceApply}
            selectedHarvests={selectedHarvests}
            onToggleHarvest={(id) => {
              setSelectedHarvests((prev) =>
                prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
              );
            }}
            selectedPackagings={selectedPackagings}
            onTogglePackaging={(id) => {
              setSelectedPackagings((prev) =>
                prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
              );
            }}
            onResetFilters={handleResetFilters}
          />

          {/* Right Column: Main Products Area */}
          <main className="plist-main">
            {/* Top Toolbar */}
            <div className="plist-main__head">
              <div>
                <h2 className="plist-main__title">
                  {searchKeyword
                    ? `Kết quả tìm kiếm cho: "${searchKeyword}"`
                    : selectedCatId === 'all'
                    ? 'Rau củ quả sạch tuyển chọn'
                    : categoryName(selectedCatId) || 'Nông sản tuyển chọn'}
                </h2>
                <p className="plist-main__count">
                  Hiển thị {filteredProducts.length === 0 ? 0 : pageStart + 1} – {pageStart + pageItems.length} trong số {filteredProducts.length} sản phẩm {searchKeyword ? 'phù hợp' : selectedCatId === 'all' ? 'nông sản sạch' : 'thuộc danh mục'}
                </p>
              </div>

              <div className="plist-main__controls">
                <div className="plist-sort-wrap">
                  <span>Sắp xếp:</span>
                  <select
                    className="plist-sort-select"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                  >
                    <option value="popular">Phổ biến nhất</option>
                    <option value="newest">Mới nhất</option>
                    <option value="price_asc">Giá tăng dần</option>
                    <option value="price_desc">Giá giảm dần</option>
                    <option value="rating">Đánh giá cao</option>
                  </select>
                </div>

                <div className="plist-view-modes">
                  <button
                    type="button"
                    className={`plist-view-btn ${viewMode === 'grid' ? 'plist-view-btn--active' : ''}`}
                    onClick={() => setViewMode('grid')}
                    title="Lưới"
                  >
                    <LayoutGrid size={16} />
                  </button>
                  <button
                    type="button"
                    className={`plist-view-btn ${viewMode === 'list' ? 'plist-view-btn--active' : ''}`}
                    onClick={() => setViewMode('list')}
                    title="Danh sách"
                  >
                    <List size={16} />
                  </button>
                </div>
              </div>
            </div>

            {/* Active Filters Bar */}
            {activeChips.length > 0 && (
              <div className="plist-active-bar">
                <span className="plist-active-bar__label">Đang lọc theo:</span>
                {activeChips.map((chip) => (
                  <span key={chip.id} className="plist-active-chip">
                    {chip.label}
                    <button
                      type="button"
                      onClick={() => handleRemoveChip(chip.type, chip.value)}
                      title="Xóa"
                    >
                      <X size={13} />
                    </button>
                  </span>
                ))}
                <button
                  type="button"
                  className="plist-clear-all-link"
                  onClick={handleResetFilters}
                >
                  Xóa tất cả bộ lọc
                </button>
              </div>
            )}

            {/* Product Cards Grid with Middle Policy Banner */}
            {loadingProducts ? (
              <div className="plist-empty-search">
                <h3 className="plist-empty-title">Đang tải sản phẩm...</h3>
              </div>
            ) : loadError ? (
              <div className="plist-empty-search">
                <h3 className="plist-empty-title">Không tải được danh sách sản phẩm</h3>
                <p className="plist-empty-desc">{loadError}</p>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="plist-empty-search">
                <div className="plist-empty-icon">
                  <Search size={36} />
                </div>
                <h3 className="plist-empty-title">Không tìm thấy sản phẩm phù hợp</h3>
                <p className="plist-empty-desc">
                  {searchKeyword
                    ? `Rất tiếc, chúng tôi không tìm thấy sản phẩm nào khớp với từ khóa "${searchKeyword}". Hãy thử từ khóa khác hoặc xóa bộ lọc.`
                    : 'Không tìm thấy sản phẩm nào thỏa mãn các tiêu chí lọc hiện tại.'}
                </p>
                <button
                  type="button"
                  className="plist-empty-btn"
                  onClick={handleResetFilters}
                >
                  Xóa bộ lọc &amp; Xem tất cả sản phẩm
                </button>
              </div>
            ) : (
              <div className={`plist-grid ${viewMode === 'list' ? 'plist-grid--list' : ''}`}>
                {/* First 8 Products */}
                {pageItems.slice(0, 8).map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isFavorite={!!favorites[product.id]}
                    isAdded={!!addedItems[product.id]}
                    onToggleFavorite={toggleFavorite}
                    onAddToCart={(e, p) => handleAddToCart(e, p, 1)}
                    onSelectProduct={(p) => {
                      if (onNavigateProductDetail) {
                        onNavigateProductDetail(p.id);
                      }
                    }}
                  />
                ))}

                {/* Middle Guarantee Policy Banner */}
                <ProductPolicyBanner
                  showModal={showPolicyModal}
                  onOpenModal={() => setShowPolicyModal(true)}
                  onCloseModal={() => setShowPolicyModal(false)}
                />

                {/* Remaining Products (8+) */}
                {pageItems.slice(8).map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isFavorite={!!favorites[product.id]}
                    isAdded={!!addedItems[product.id]}
                    onToggleFavorite={toggleFavorite}
                    onAddToCart={(e, p) => handleAddToCart(e, p, 1)}
                    onSelectProduct={(p) => {
                      if (onNavigateProductDetail) {
                        onNavigateProductDetail(p.id);
                      }
                    }}
                  />
                ))}
              </div>
            )}

            {/* Pagination Controls */}
            {filteredProducts.length > 0 && (
              <ProductPagination
                currentPage={safePage}
                totalPages={totalPages}
                pageSize={pageSize}
                onPageChange={setCurrentPage}
                onPageSizeChange={setPageSize}
              />
            )}
          </main>
        </div>
      </div>

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="plist-toast" role="status">
          <Check size={18} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Footer & AI Chat Widget */}
      <HomeFooter />
      <AiChatWidget onSelectProduct={onNavigateProductDetail} />
    </div>
  );
};

export default ProductListPage;
