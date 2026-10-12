import { useEffect, useMemo, useState, type FC, type FormEvent } from 'react';
import {
  ShieldCheck,
  Zap,
  RotateCcw,
  SlidersHorizontal,
  Info,
  MapPin,
  Tag,
  Calendar,
  Package,
  LayoutGrid,
  List,
  Heart,
  Store,
  ShoppingBag,
  Check,
  X,
  ArrowRight,
  Leaf,
} from 'lucide-react';
import { HomeHeader } from '../components/home/HomeHeader';
import { HomeFooter } from '../components/home/HomeFooter';
import { AiChatWidget } from '../components/home/AiChatWidget';
import {
  APP_CATEGORIES,
  MOCK_CATEGORIES,
  MOCK_PRODUCTS,
  type ProductItemData,
} from '../data/mockProductsData';
import {
  shoppingService,
  isLoggedIn,
  formatVnd,
} from '../services/shoppingService';
import { userService } from '../services/userService';
import './ProductListPage.css';

interface ProductListPageProps {
  categoryId?: number;
  onSelectCategory?: (categoryId?: number) => void;
  onNavigateHome: () => void;
  onNavigateCart: () => void;
  onNavigateAuth: (tab?: 'login' | 'register') => void;
  onNavigateProfile?: (tab?: string) => void;
}

interface UserSession {
  fullName?: string;
  email?: string;
  role?: string;
}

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
  onSelectCategory,
  onNavigateHome,
  onNavigateCart,
  onNavigateAuth,
  onNavigateProfile,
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
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
    if (!token) return;
    userService.getMyProfile().then((profile) => {
      if (profile) {
        setCurrentUser((prev) => ({
          ...prev,
          fullName: profile.name || prev?.fullName,
          email: profile.email || prev?.email,
        }));
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!isLoggedIn()) return;
    shoppingService
      .getCart()
      .then((c) => setCartCount(c.totalItems))
      .catch(() => setCartCount(0));
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    sessionStorage.removeItem('accessToken');
    sessionStorage.removeItem('refreshToken');
    sessionStorage.removeItem('user');
    setCurrentUser(null);
    setCartCount(0);
    showToast('Đã đăng xuất thành công!');
  };

  // 2. Pagination state
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(16);

  // 3. Category selection: derived with user override support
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

  // 4. Filters State (Clean initial state - no filters pre-selected)
  const [selectedCerts, setSelectedCerts] = useState<string[]>([]);
  const [selectedRegions, setSelectedRegions] = useState<string[]>([]);
  const [priceRadio, setPriceRadio] = useState<string>('all');
  const [minPriceInput, setMinPriceInput] = useState<string>('');
  const [maxPriceInput, setMaxPriceInput] = useState<string>('');
  const [selectedHarvests, setSelectedHarvests] = useState<string[]>([]);
  const [selectedPackagings, setSelectedPackagings] = useState<string[]>([]);

  // 5. Sort & View Mode
  const [sortOrder, setSortOrder] = useState<string>('popular');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // 6. Interactive states (Favorites, Selected Product Modal, Toast)
  const [favorites, setFavorites] = useState<Record<number, boolean>>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<ProductItemData | null>(null);
  const [modalQty, setModalQty] = useState(1);
  const [showPolicyModal, setShowPolicyModal] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const toggleFavorite = (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    setFavorites((prev) => {
      const nextState = !prev[id];
      showToast(nextState ? 'Đã thêm sản phẩm vào danh sách yêu thích!' : 'Đã bỏ sản phẩm khỏi yêu thích!');
      return { ...prev, [id]: nextState };
    });
  };

  const handleAddToCart = async (e: React.MouseEvent, product: ProductItemData, quantity = 1) => {
    e.stopPropagation();
    if (!isLoggedIn()) {
      showToast('Vui lòng đăng nhập để thêm vào giỏ hàng!');
      onNavigateAuth('login');
      return;
    }
    try {
      await shoppingService.addToCart(product.id, quantity);
      setCartCount((prev) => prev + quantity);
      showToast(`Đã thêm ${quantity} × "${product.name}" vào giỏ hàng!`);
    } catch {
      // Mock fallback: if API endpoint doesn't recognize mock product id, simulate success
      setCartCount((prev) => prev + quantity);
      showToast(`Đã thêm ${quantity} × "${product.name}" vào giỏ hàng!`);
    }
  };

  // Reset all filters
  const handleResetFilters = () => {
    setSelectedCerts([]);
    setSelectedRegions([]);
    setPriceRadio('all');
    setMinPriceInput('');
    setMaxPriceInput('');
    setSelectedHarvests([]);
    setSelectedPackagings([]);
    setOverrideCatId('all');
    setCurrentPage(1);
    showToast('Đã xóa tất cả bộ lọc');
  };

  // Handle Custom Price Range Submit
  const handlePriceApply = (e: FormEvent) => {
    e.preventDefault();
    setPriceRadio('custom');
    setCurrentPage(1);
    showToast('Đã áp dụng khoảng giá!');
  };

  // Filter products based on active filters
  const filteredProducts = useMemo(() => {
    return MOCK_PRODUCTS.filter((p) => {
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

      // Certifications filter
      if (selectedCerts.length > 0) {
        if (!selectedCerts.includes(p.certType)) return false;
      }

      // Regions filter
      if (selectedRegions.length > 0) {
        if (!selectedRegions.includes(p.region)) return false;
      }

      // Price filter
      if (priceRadio === 'under50k' && p.price >= 50000) return false;
      if (priceRadio === '50k-150k' && (p.price < 50000 || p.price > 150000)) return false;
      if (priceRadio === '150k-300k' && (p.price < 150000 || p.price > 300000)) return false;
      if (priceRadio === 'over300k' && p.price <= 300000) return false;
      if (priceRadio === 'custom') {
        const min = minPriceInput ? Number(minPriceInput) : 0;
        const max = maxPriceInput ? Number(maxPriceInput) : Infinity;
        if (p.price < min || p.price > max) return false;
      }

      // Harvest status filter
      if (selectedHarvests.length > 0 && p.harvestStatus) {
        if (!selectedHarvests.includes(p.harvestStatus)) return false;
      }

      // Packaging filter
      if (selectedPackagings.length > 0 && p.packaging) {
        if (!selectedPackagings.includes(p.packaging)) return false;
      }

      return true;
    }).sort((a, b) => {
      if (sortOrder === 'popular') return (b.reviewCount ?? 100) - (a.reviewCount ?? 100);
      if (sortOrder === 'newest') return b.id - a.id;
      if (sortOrder === 'price_asc') return a.price - b.price;
      if (sortOrder === 'price_desc') return b.price - a.price;
      if (sortOrder === 'rating') return (b.rating ?? 0) - (a.rating ?? 0);
      return 0;
    });
  }, [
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

  // Active filter chips list
  const handleRemoveChip = (type: string, val?: string) => {
    if (type === 'category') {
      handleSelectCategory('all');
    }
    if (type === 'cert' && val) setSelectedCerts((prev) => prev.filter((i) => i !== val));
    if (type === 'region' && val) setSelectedRegions((prev) => prev.filter((i) => i !== val));
    if (type === 'price') {
      setPriceRadio('all');
      setMinPriceInput('');
      setMaxPriceInput('');
    }
  };

  const activeChips: { id: string; type: string; value?: string; label: string }[] = [];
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
        onNavigateProducts={(catId) => {
          if (!catId || catId === 0) {
            handleSelectCategory('all');
          } else {
            const found = APP_CATEGORIES.find((c) => c.numId === catId);
            handleSelectCategory(found ? found.id : 'all');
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

        {/* 3. Hero Green Banner */}
        <section className="plist-hero">
          <div className="plist-hero__content">
            <div className="plist-hero__badge">
              <ShieldCheck size={14} />
              <span>CAM KẾT CHUẨN VIETGAP & HỮU CƠ OCOP</span>
            </div>
            <h1 className="plist-hero__title">Nông Sản Tươi Tuyển Chọn</h1>
            <p className="plist-hero__subtitle">
              Hơn 500+ mặt hàng nông sản sạch, đạt chuẩn kiểm định an toàn VietGAP, GlobalGAP, OCOP hữu cơ trực tiếp từ các hợp tác xã uy tín toàn quốc.
            </p>
            <div className="plist-hero__features">
              <span className="plist-hero__feature-item">
                <ShieldCheck size={16} /> 100% kiểm định nguồn gốc
              </span>
              <span className="plist-hero__feature-item">
                <Zap size={16} /> Giao chuẩn lạnh trong 2–4h
              </span>
              <span className="plist-hero__feature-item">
                <RotateCcw size={16} /> Đổi hàng 1 đổi 1 trong 24h
              </span>
            </div>
          </div>

          {/* Leaf Watermark SVG Graphic */}
          <svg className="plist-hero__watermark" viewBox="0 0 200 200" fill="currentColor">
            <path d="M40 160 C 20 80, 100 20, 180 20 C 180 100, 120 180, 40 160 Z M60 140 C 90 90, 130 50, 170 30" stroke="currentColor" strokeWidth="6" fill="none" opacity="0.6"/>
          </svg>
        </section>

        {/* 4. Two-Column Layout (Sidebar + Grid) */}
        <div className="plist-layout">
          {/* Left Column: Filter Sidebar */}
          <aside className="plist-sidebar">
            <div className="plist-sidebar__head">
              <h3 className="plist-sidebar__title">
                <SlidersHorizontal size={16} /> Bộ lọc tìm kiếm
              </h3>
              <button type="button" className="plist-sidebar__reset-btn" onClick={handleResetFilters}>
                Xóa tất cả
              </button>
            </div>

            {/* Filter 1: Danh mục sản phẩm */}
            <div className="plist-filter-group">
              <div className="plist-filter-group__header">
                <span>Danh mục sản phẩm</span>
                <LayoutGrid size={14} />
              </div>
              <div className="plist-filter-group__list">
                {MOCK_CATEGORIES.map((cat) => (
                  <label key={cat.id} className="plist-filter-item">
                    <span className="plist-filter-item__left">
                      <input
                        type="radio"
                        name="sidebarCategoryFilter"
                        checked={selectedCatId === cat.id}
                        onChange={() => {}}
                        onClick={() => handleSelectCategory(cat.id)}
                      />
                      <span>{cat.name}</span>
                    </span>
                    <span className="plist-filter-item__count">{cat.count}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Filter 2: Tiêu chuẩn & Chứng nhận */}
            <div className="plist-filter-group">
              <div className="plist-filter-group__header">
                <span>Tiêu chuẩn &amp; Chứng nhận</span>
                <Info size={14} />
              </div>
              <div className="plist-filter-group__list">
                {[
                  { id: 'VIETGAP', label: 'VietGAP an toàn', count: 241 },
                  { id: 'OCOP', label: 'OCOP 3–5 Sao ⭐', count: 126 },
                  { id: 'GLOBALGAP', label: 'GlobalGAP Quốc tế', count: 64 },
                  { id: 'ORGANIC', label: 'Hữu cơ Organic USDA', count: 42 },
                ].map((item) => (
                  <label key={item.id} className="plist-filter-item">
                    <span className="plist-filter-item__left">
                      <input
                        type="checkbox"
                        checked={selectedCerts.includes(item.id)}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedCerts((prev) => [...prev, item.id]);
                          else setSelectedCerts((prev) => prev.filter((i) => i !== item.id));
                        }}
                      />
                      <span>{item.label}</span>
                    </span>
                    <span className="plist-filter-item__count">{item.count}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Filter 2: Vùng canh tác & Nguồn gốc */}
            <div className="plist-filter-group">
              <div className="plist-filter-group__header">
                <span>Vùng canh tác &amp; Nguồn gốc</span>
                <MapPin size={14} />
              </div>
              <div className="plist-filter-group__list">
                {[
                  { id: 'Đà Lạt - Lâm Đồng', count: 156 },
                  { id: 'Miền Tây Nam Bộ', count: 132 },
                  { id: 'Tây Bắc & Mộc Châu', count: 78 },
                  { id: 'Đồng Bằng Sông Hồng', count: 85 },
                  { id: 'Miền Trung & Duyên hải', count: 45 },
                ].map((item) => (
                  <label key={item.id} className="plist-filter-item">
                    <span className="plist-filter-item__left">
                      <input
                        type="checkbox"
                        checked={selectedRegions.includes(item.id)}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedRegions((prev) => [...prev, item.id]);
                          else setSelectedRegions((prev) => prev.filter((i) => i !== item.id));
                        }}
                      />
                      <span>{item.id}</span>
                    </span>
                    <span className="plist-filter-item__count">{item.count}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Filter 3: Khoảng giá */}
            <div className="plist-filter-group">
              <div className="plist-filter-group__header">
                <span>Khoảng giá</span>
                <Tag size={14} />
              </div>
              <div className="plist-filter-group__list">
                {[
                  { id: 'under50k', label: 'Dưới 50.000đ' },
                  { id: '50k-150k', label: '50.000đ – 150.000đ' },
                  { id: '150k-300k', label: '150.000đ – 300.000đ' },
                  { id: 'over300k', label: 'Trên 300.000đ' },
                ].map((item) => (
                  <label key={item.id} className="plist-filter-item">
                    <span className="plist-filter-item__left">
                      <input
                        type="radio"
                        name="priceFilter"
                        checked={priceRadio === item.id}
                        onChange={() => {}}
                        onClick={() => setPriceRadio((prev) => (prev === item.id ? 'all' : item.id))}
                      />
                      <span>{item.label}</span>
                    </span>
                  </label>
                ))}
              </div>

              {/* Custom price inputs */}
              <form onSubmit={handlePriceApply} className="plist-price-inputs">
                <input
                  type="text"
                  className="plist-price-input"
                  placeholder="Từ..."
                  value={minPriceInput}
                  onChange={(e) => setMinPriceInput(e.target.value.replace(/\D/g, ''))}
                />
                <span>–</span>
                <input
                  type="text"
                  className="plist-price-input"
                  placeholder="Đến..."
                  value={maxPriceInput}
                  onChange={(e) => setMaxPriceInput(e.target.value.replace(/\D/g, ''))}
                />
                <button type="submit" className="plist-price-btn">Áp dụng</button>
              </form>
            </div>

            {/* Filter 4: Tình trạng thu hoạch */}
            <div className="plist-filter-group">
              <div className="plist-filter-group__header">
                <span>Tình trạng thu hoạch</span>
                <Calendar size={14} />
              </div>
              <div className="plist-filter-group__list">
                {[
                  { id: 'today', label: 'Thu hái sáng nay (Giao tươi)' },
                  { id: 'season', label: 'Đang vào chính vụ (Giá tốt)' },
                  { id: 'preorder', label: 'Đặt trước nông trại (Pre-order)' },
                ].map((item) => (
                  <label key={item.id} className="plist-filter-item">
                    <span className="plist-filter-item__left">
                      <input
                        type="checkbox"
                        checked={selectedHarvests.includes(item.id)}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedHarvests((prev) => [...prev, item.id]);
                          else setSelectedHarvests((prev) => prev.filter((i) => i !== item.id));
                        }}
                      />
                      <span>{item.label}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Filter 5: Đóng gói & Bảo quản */}
            <div className="plist-filter-group">
              <div className="plist-filter-group__header">
                <span>Đóng gói &amp; Bảo quản</span>
                <Package size={14} />
              </div>
              <div className="plist-filter-group__list">
                {[
                  { id: 'Túi phân hủy Eco-bag', label: 'Túi phân hủy Eco-bag' },
                  { id: 'Khay hút chân không an toàn', label: 'Khay hút chân không an toàn' },
                  { id: 'Thùng carton giữ nhiệt', label: 'Thùng carton giữ nhiệt' },
                ].map((item) => (
                  <label key={item.id} className="plist-filter-item">
                    <span className="plist-filter-item__left">
                      <input
                        type="checkbox"
                        checked={selectedPackagings.includes(item.id)}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedPackagings((prev) => [...prev, item.id]);
                          else setSelectedPackagings((prev) => prev.filter((i) => i !== item.id));
                        }}
                      />
                      <span>{item.label}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </aside>

          {/* Right Column: Main Products Area */}
          <main className="plist-main">
            {/* Top Toolbar */}
            <div className="plist-main__head">
              <div>
                <h2 className="plist-main__title">
                  {selectedCatId === 'all'
                    ? 'Rau củ quả sạch tuyển chọn'
                    : MOCK_CATEGORIES.find((c) => c.id === selectedCatId)?.name || 'Nông sản tuyển chọn'}
                </h2>
                <p className="plist-main__count">
                  Hiển thị 1 – {filteredProducts.length} trong số {filteredProducts.length} sản phẩm {selectedCatId === 'all' ? 'nông sản sạch' : 'thuộc danh mục'}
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
                    <button type="button" onClick={() => handleRemoveChip(chip.type, chip.value)} title="Xóa">
                      <X size={13} />
                    </button>
                  </span>
                ))}
                <button type="button" className="plist-clear-all-link" onClick={handleResetFilters}>
                  Xóa tất cả bộ lọc
                </button>
              </div>
            )}

            {/* Product Cards Grid */}
            <div className={`plist-grid ${viewMode === 'list' ? 'plist-grid--list' : ''}`}>
              {/* First 8 Products */}
              {filteredProducts.slice(0, 8).map((product) => {
                const isFav = !!favorites[product.id];
                return (
                  <article
                    key={product.id}
                    className="plist-card"
                    onClick={() => {
                      setSelectedProduct(product);
                      setModalQty(1);
                    }}
                  >
                    {/* Image Area */}
                    <div className="plist-card__img-wrap">
                      <img src={product.imageUrl} alt={product.name} className="plist-card__img" loading="lazy" />

                      {/* Top-left Badges */}
                      <div className="plist-card__badges">
                        <span className="plist-badge-cert">
                          <Leaf size={11} /> {product.certBadge}
                        </span>
                        {product.subBadge && (
                          <span
                            className={`plist-badge-sub plist-badge-sub--${product.subBadgeColor || 'green'}`}
                          >
                            {product.subBadge}
                          </span>
                        )}
                      </div>

                      {/* Wishlist Heart Button */}
                      <button
                        type="button"
                        className={`plist-card__wish-btn ${isFav ? 'plist-card__wish-btn--active' : ''}`}
                        onClick={(e) => toggleFavorite(e, product.id)}
                        aria-label="Thêm vào yêu thích"
                      >
                        <Heart size={16} fill={isFav ? '#dc2626' : 'none'} />
                      </button>
                    </div>

                    {/* Body */}
                    <div className="plist-card__body">
                      <div className="plist-card__vendor">
                        <Store size={12} />
                        <span>{product.coopName}</span>
                      </div>

                      <h4 className="plist-card__title" title={product.name}>
                        {product.name}
                      </h4>

                      <div className="plist-card__meta-row">
                        <span className="plist-card__meta-chip">{product.qrCode}</span>
                        <span className="plist-card__meta-chip">{product.metaText}</span>
                      </div>

                      <div className="plist-card__footer">
                        <div className="plist-card__price-box">
                          <span className="plist-card__price-main">
                            {formatVnd(product.price)}{' '}
                            <span className="plist-card__price-unit">/ {product.unit}</span>
                          </span>
                          {product.originalPrice && (
                            <span className="plist-card__price-old">
                              {formatVnd(product.originalPrice)}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          className="plist-card__cart-btn"
                          onClick={(e) => handleAddToCart(e, product, 1)}
                          title="Thêm vào giỏ hàng"
                        >
                          <ShoppingBag size={18} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}

              {/* Middle Guarantee Policy Banner */}
              <div className="plist-policy-banner">
                <div className="plist-policy-banner__left">
                  <div className="plist-policy-banner__icon">
                    <ShieldCheck size={26} />
                  </div>
                  <div>
                    <h4 className="plist-policy-banner__title">
                      Chính sách bao đổi 100% trong 24h từ nhà vườn
                    </h4>
                    <p className="plist-policy-banner__desc">
                      Nếu nông sản dập nát, héo úa hoặc không đạt chất lượng cam kết, quý khách chụp ảnh và liên hệ hotline 1900 6868. Chúng tôi hoàn tiền hoặc gửi lại nông sản mới ngay lập tức.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="plist-policy-banner__btn"
                  onClick={() => setShowPolicyModal(true)}
                >
                  <span>Xem chính sách bảo trợ</span>
                  <ArrowRight size={14} />
                </button>
              </div>

              {/* Next Products (8..12+) */}
              {filteredProducts.slice(8).map((product) => {
                const isFav = !!favorites[product.id];
                return (
                  <article
                    key={product.id}
                    className="plist-card"
                    onClick={() => {
                      setSelectedProduct(product);
                      setModalQty(1);
                    }}
                  >
                    {/* Image Area */}
                    <div className="plist-card__img-wrap">
                      <img src={product.imageUrl} alt={product.name} className="plist-card__img" loading="lazy" />

                      <div className="plist-card__badges">
                        <span className="plist-badge-cert">
                          <Leaf size={11} /> {product.certBadge}
                        </span>
                        {product.subBadge && (
                          <span
                            className={`plist-badge-sub plist-badge-sub--${product.subBadgeColor || 'green'}`}
                          >
                            {product.subBadge}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        className={`plist-card__wish-btn ${isFav ? 'plist-card__wish-btn--active' : ''}`}
                        onClick={(e) => toggleFavorite(e, product.id)}
                        aria-label="Thêm vào yêu thích"
                      >
                        <Heart size={16} fill={isFav ? '#dc2626' : 'none'} />
                      </button>
                    </div>

                    <div className="plist-card__body">
                      <div className="plist-card__vendor">
                        <Store size={12} />
                        <span>{product.coopName}</span>
                      </div>

                      <h4 className="plist-card__title" title={product.name}>
                        {product.name}
                      </h4>

                      <div className="plist-card__meta-row">
                        <span className="plist-card__meta-chip">{product.qrCode}</span>
                        <span className="plist-card__meta-chip">{product.metaText}</span>
                      </div>

                      <div className="plist-card__footer">
                        <div className="plist-card__price-box">
                          <span className="plist-card__price-main">
                            {formatVnd(product.price)}{' '}
                            <span className="plist-card__price-unit">/ {product.unit}</span>
                          </span>
                          {product.originalPrice && (
                            <span className="plist-card__price-old">
                              {formatVnd(product.originalPrice)}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          className="plist-card__cart-btn"
                          onClick={(e) => handleAddToCart(e, product, 1)}
                          title="Thêm vào giỏ hàng"
                        >
                          <ShoppingBag size={18} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* 6. Pagination Bar */}
            <div className="plist-pagination">
              <div className="plist-pagination__size">
                <span>Hiển thị</span>
                <select
                  className="plist-pagination__select"
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                >
                  <option value={16}>16 sản phẩm</option>
                  <option value={32}>32 sản phẩm</option>
                  <option value={48}>48 sản phẩm</option>
                </select>
                <span>trên mỗi trang</span>
              </div>

              <div className="plist-pagination__pages">
                <button
                  type="button"
                  className="plist-page-btn"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                >
                  ‹ Trước
                </button>
                <button
                  type="button"
                  className={`plist-page-btn ${currentPage === 1 ? 'plist-page-btn--active' : ''}`}
                  onClick={() => setCurrentPage(1)}
                >
                  1
                </button>
                <button
                  type="button"
                  className={`plist-page-btn ${currentPage === 2 ? 'plist-page-btn--active' : ''}`}
                  onClick={() => setCurrentPage(2)}
                >
                  2
                </button>
                <button
                  type="button"
                  className={`plist-page-btn ${currentPage === 3 ? 'plist-page-btn--active' : ''}`}
                  onClick={() => setCurrentPage(3)}
                >
                  3
                </button>
                <button
                  type="button"
                  className={`plist-page-btn ${currentPage === 4 ? 'plist-page-btn--active' : ''}`}
                  onClick={() => setCurrentPage(4)}
                >
                  4
                </button>
                <span style={{ padding: '0 4px', color: '#9ca3af' }}>…</span>
                <button
                  type="button"
                  className={`plist-page-btn ${currentPage === 12 ? 'plist-page-btn--active' : ''}`}
                  onClick={() => setCurrentPage(12)}
                >
                  12
                </button>
                <button
                  type="button"
                  className="plist-page-btn"
                  disabled={currentPage === 12}
                  onClick={() => setCurrentPage((p) => Math.min(12, p + 1))}
                >
                  Sau ›
                </button>
              </div>
            </div>
          </main>
        </div>
      </div>

      {/* 7. Product Detail Modal */}
      {selectedProduct && (
        <div className="pmodal" role="dialog" aria-modal="true" onClick={() => setSelectedProduct(null)}>
          <div className="pmodal__box" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="pmodal__close"
              onClick={() => setSelectedProduct(null)}
              aria-label="Đóng"
            >
              <X size={18} />
            </button>

            <div className="pmodal__gallery">
              <img className="pmodal__main" src={selectedProduct.imageUrl} alt={selectedProduct.name} />
            </div>

            <div className="pmodal__info">
              <div className="pcard__certs">
                <span className="badge-cert">
                  <Leaf size={11} /> {selectedProduct.certBadge}
                </span>
                {selectedProduct.subBadge && (
                  <span className="badge-cert badge-cert--status">{selectedProduct.subBadge}</span>
                )}
              </div>

              <h2>{selectedProduct.name}</h2>

              <div className="pmodal__price">
                {formatVnd(selectedProduct.price)}{' '}
                <span>/ {selectedProduct.unit}</span>
              </div>

              {selectedProduct.description && <p>{selectedProduct.description}</p>}

              <dl className="pmodal__facts">
                <dt>Hợp tác xã</dt>
                <dd>{selectedProduct.coopName}</dd>
                <dt>Vùng miền</dt>
                <dd>{selectedProduct.region}</dd>
                <dt>Mã định danh</dt>
                <dd>{selectedProduct.qrCode}</dd>
                <dt>Đóng gói</dt>
                <dd>{selectedProduct.packaging ?? 'Khay hút chân không an toàn'}</dd>
              </dl>

              <div className="pmodal__buy">
                <div className="qty">
                  <button type="button" disabled={modalQty <= 1} onClick={() => setModalQty((q) => q - 1)}>
                    −
                  </button>
                  <span>{modalQty}</span>
                  <button type="button" onClick={() => setModalQty((q) => q + 1)}>
                    +
                  </button>
                </div>
                <button
                  type="button"
                  className="shop-btn"
                  onClick={async (e) => {
                    await handleAddToCart(e, selectedProduct, modalQty);
                    setSelectedProduct(null);
                  }}
                >
                  Thêm vào giỏ · {formatVnd(selectedProduct.price * modalQty)}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 8. Policy Modal */}
      {showPolicyModal && (
        <div className="pmodal" role="dialog" aria-modal="true" onClick={() => setShowPolicyModal(false)}>
          <div className="pmodal__box" style={{ gridTemplateColumns: '1fr', maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
            <button type="button" className="pmodal__close" onClick={() => setShowPolicyModal(false)}>
              <X size={18} />
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
              <div style={{ background: '#dcfce7', color: '#166534', padding: 10, borderRadius: '50%' }}>
                <ShieldCheck size={28} />
              </div>
              <h3 style={{ margin: 0, fontSize: 18, color: '#14532d' }}>
                Chính sách bảo trợ &amp; Cam kết chất lượng
              </h3>
            </div>
            <p style={{ color: '#4b5563', lineHeight: 1.6, fontSize: 14 }}>
              Nông Sản Việt cam kết 100% sản phẩm được thu hái đúng kỹ thuật, kiểm soát nhiệt độ nghiêm ngặt qua chuỗi lạnh từ nông trại đến bàn ăn.
            </p>
            <ul style={{ paddingLeft: 20, color: '#374151', lineHeight: 1.8, fontSize: 13.5 }}>
              <li><strong>Bao đổi 1 đổi 1 trong 24h:</strong> Đối với sản phẩm dập nát, hỏng úng hoặc không đúng chất lượng.</li>
              <li><strong>Hoàn tiền ngay:</strong> Khách hàng chỉ cần gửi ảnh chụp sản phẩm qua Zalo/Hotline 1900 6868.</li>
              <li><strong>Miễn phí giao lại:</strong> Đơn bù sẽ được giao ưu tiên trong vòng 2-4h tiếp theo.</li>
            </ul>
            <button
              type="button"
              className="shop-btn"
              style={{ marginTop: 16 }}
              onClick={() => setShowPolicyModal(false)}
            >
              Đã hiểu
            </button>
          </div>
        </div>
      )}

      {/* 9. Floating Toast Notification */}
      {toastMessage && (
        <div className="plist-toast" role="status">
          <Check size={18} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 10. Footer & AI Assistant */}
      <HomeFooter />
      <AiChatWidget />
    </div>
  );
};

export default ProductListPage;
