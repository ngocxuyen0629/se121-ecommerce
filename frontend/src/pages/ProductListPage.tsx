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
import {
  APP_CATEGORIES,
  MOCK_CATEGORIES,
  MOCK_PRODUCTS,
  type ProductItemData,
} from '../data/mockProductsData';
import { shoppingService, isLoggedIn } from '../services/shoppingService';
import {
  getStoredCartCount,
  subscribeCartCount,
  addStoredCartItem,
  clearStoredCartItems,
} from '../services/cartStorage';
import { userService } from '../services/userService';
import './ProductListPage.css';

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

const mapCategoryIdToCatId = (catId?: number | string): string => {
  const target = catId ?? (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('category') : null);
  if (target == null || target === '' || target === '0' || target === 0 || target === 'all') return 'all';
  const num = Number(target);
  if (!isNaN(num)) {
    const foundByNum = APP_CATEGORIES.find((c) => c.numId === num);
    if (foundByNum) return foundByNum.id;
    if (num > 0 && num < MOCK_CATEGORIES.length) return MOCK_CATEGORIES[num].id;
  }
  const str = String(target).toLowerCase();
  const found = MOCK_CATEGORIES.find((c) => c.id === str || c.slug === str);
  if (found) return found.id;
  if (str.includes('rau')) return 'rau-la';
  if (str.includes('cu-qua') || str.includes('cu') || str.includes('qua')) return 'cu-qua';
  if (str.includes('trai-cay') || str.includes('trai')) return 'trai-cay';
  if (str.includes('nam')) return 'nam-thao-moc';
  if (str.includes('gao')) return 'gao-nep';
  if (str.includes('ocop')) return 'dac-san-ocop';
  return 'all';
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
        } catch {}
      }
    }).catch(() => { });
  }, []);

  useEffect(() => {
    return subscribeCartCount(setCartCount);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    sessionStorage.removeItem('accessToken');
    sessionStorage.removeItem('refreshToken');
    sessionStorage.removeItem('user');
    setCurrentUser(null);
    clearStoredCartItems();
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

  useEffect(() => {
    if (initialKeyword !== undefined) {
      setSearchKeyword(initialKeyword);
      setCurrentPage(1);
    }
  }, [initialKeyword]);

  // 3. Category selection (derived state with override support)
  const [prevCategoryId, setPrevCategoryId] = useState(categoryId);
  const [overrideCatId, setOverrideCatId] = useState<string | null>(null);

  if (categoryId !== prevCategoryId) {
    setPrevCategoryId(categoryId);
    setOverrideCatId(null);
  }

  const selectedCatId = overrideCatId ?? mapCategoryIdToCatId(categoryId);

  const handleSelectCategory = (id: string) => {
    setOverrideCatId(id);
    setCurrentPage(1);
    if (onSelectCategory) {
      if (id === 'all') {
        onSelectCategory(undefined);
      } else {
        const found = APP_CATEGORIES.find((c) => c.id === id);
        onSelectCategory(found ? found.numId : undefined);
      }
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

  const toggleFavorite = (e: MouseEvent, id: number) => {
    e.stopPropagation();
    setFavorites((prev) => {
      const nextState = !prev[id];
      showToast(nextState ? 'Đã thêm sản phẩm vào danh sách yêu thích!' : 'Đã bỏ sản phẩm khỏi yêu thích!');
      return { ...prev, [id]: nextState };
    });
  };

  const handleAddToCart = async (e: MouseEvent, product: ProductItemData, quantity = 1) => {
    e.stopPropagation();
    if (!isLoggedIn()) {
      onNavigateAuth('login');
      return;
    }

    setAddedItems((prev) => ({ ...prev, [product.id]: true }));
    setTimeout(() => {
      setAddedItems((prev) => ({ ...prev, [product.id]: false }));
    }, 1500);

    addStoredCartItem(
      {
        id: product.id,
        name: product.name,
        price: product.price,
        imageUrl: product.imageUrl,
        unit: product.unit,
      },
      quantity,
    );

    shoppingService.addToCart(product.id, quantity).catch(() => { });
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
    return MOCK_PRODUCTS.filter((p) => {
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
          p.certType,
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

      // Category filter
      if (selectedCatId !== 'all') {
        const cat = MOCK_CATEGORIES.find((c) => c.id === selectedCatId);
        if (cat) {
          const match =
            p.category === cat.name ||
            p.categorySlug === cat.slug ||
            (selectedCatId === 'rau-la' && (p.categorySlug === 'rau-la' || p.category.includes('Rau'))) ||
            (selectedCatId === 'cu-qua' && (p.categorySlug === 'cu-qua' || p.category.includes('Củ') || p.categorySlug === 'cu-qua-dalat')) ||
            (selectedCatId === 'trai-cay' && (p.categorySlug === 'trai-cay' || p.categorySlug === 'trai-cay-nhiet-doi' || p.category.includes('Trái cây'))) ||
            (selectedCatId === 'nam-thao-moc' && (p.categorySlug === 'nam-thao-moc' || p.category.includes('Nấm'))) ||
            (selectedCatId === 'gao-nep' && (p.categorySlug === 'gao-nep' || p.categorySlug === 'gao-ngu-coc-sach' || p.category.includes('Gạo'))) ||
            (selectedCatId === 'dac-san-ocop' && (p.categorySlug === 'dac-san-ocop' || p.category.includes('OCOP') || p.certType === 'OCOP'));
          if (!match) return false;
        }
      }

      // Certifications
      if (selectedCerts.length > 0 && !selectedCerts.includes(p.certType)) return false;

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
    const cat = MOCK_CATEGORIES.find((c) => c.id === selectedCatId);
    if (cat) {
      activeChips.push({
        id: `cat-${selectedCatId}`,
        type: 'category',
        label: `Danh mục: ${cat.name}`,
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
            if (!catId || catId === 0) {
              handleSelectCategory('all');
            } else {
              const found = APP_CATEGORIES.find((c) => c.numId === catId);
              handleSelectCategory(found ? found.id : 'all');
            }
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
              : MOCK_CATEGORIES.find((c) => c.id === selectedCatId)?.name}
          </span>
        </nav>

        {/* 3. Hero Promotional Banner */}
        <ProductHero />

        {/* 4. Two-Column Layout (Sidebar + Main Grid) */}
        <div className="plist-layout">
          {/* Left Column: Filter Sidebar */}
          <ProductSidebarFilter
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
                    : MOCK_CATEGORIES.find((c) => c.id === selectedCatId)?.name || 'Nông sản tuyển chọn'}
                </h2>
                <p className="plist-main__count">
                  Hiển thị 1 – {filteredProducts.length} trong số {filteredProducts.length} sản phẩm {searchKeyword ? 'phù hợp' : selectedCatId === 'all' ? 'nông sản sạch' : 'thuộc danh mục'}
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
            {filteredProducts.length === 0 ? (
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
                {filteredProducts.slice(0, 8).map((product) => (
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
                {filteredProducts.slice(8).map((product) => (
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
                currentPage={currentPage}
                totalPages={Math.max(1, Math.ceil(filteredProducts.length / pageSize))}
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
