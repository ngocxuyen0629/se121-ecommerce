import { useEffect, useMemo, useRef, useState, type FC, type MouseEvent } from 'react';
import { Check } from 'lucide-react';
import { HomeHeader } from '../components/home/HomeHeader';
import { HomeFooter } from '../components/home/HomeFooter';
import { AiChatWidget } from '../components/ai/AiChatWidget';
import {
  ProductBreadcrumb,
  ProductImageGallery,
  ProductPurchaseSection,
  ProductSpecsTab,
  ProductReviewsTab,
  ProductSimilarSection,
  ProductLightboxModal,
} from '../components/product-detail';
import type { DetailedProduct, ProductSku } from '../types/productDetail';
import { getDetailedProduct } from '../data/productDetailData';
import {
  shoppingService,
  isLoggedIn,
  CERT_LABELS,
  type ProductSummary,
} from '../services/shoppingService';
import { aiService } from '../services/aiService';
import {
  getStoredCartCount,
  subscribeCartCount,
  addStoredCartItem,
  clearStoredCartItems,
} from '../services/cartStorage';
import { traceabilityService } from '../services/traceabilityService';
import { reviewService } from '../services/reviewService';
import { userService } from '../services/userService';
import './ProductDetailPage.css';

// Tên nhóm phân loại hiển thị trên trang (sản phẩm có 1 cấp phân loại do nhà vườn khai)
const VARIANT_ATTR = 'Phân loại';
// Backend chưa quản lý tồn kho: chỉ giới hạn số lượng mỗi lần thêm như giỏ hàng (CartService.MAX_QUANTITY)
const MAX_ORDER_QTY = 1000;

interface ProductDetailPageProps {
  productId?: number;
  onNavigateHome: () => void;
  onNavigateCart: () => void;
  onNavigateAuth: (tab?: 'login' | 'register') => void;
  onNavigateProfile?: (tab?: string) => void;
  onNavigateProducts?: (categoryId?: number, keyword?: string) => void;
  onNavigateProductDetail?: (productId: number) => void;
  onNavigateTrace?: (code: string) => void;
  onNavigateCheckout?: () => void;
}

interface UserSession {
  fullName?: string;
  email?: string;
  role?: string;
  roles?: string[];
}

export const ProductDetailPage: FC<ProductDetailPageProps> = ({
  productId = 101,
  onNavigateHome,
  onNavigateCart,
  onNavigateAuth,
  onNavigateProfile,
  onNavigateProducts,
  onNavigateProductDetail,
  onNavigateTrace,
  onNavigateCheckout,
}) => {
  // 1. User & Cart Session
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
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
    if (!token) return;
    userService
      .getMyProfile()
      .then((profile) => {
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
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    return subscribeCartCount(setCartCount);
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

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

  // 2. Load Product Detail Data
  // Mã QR, điểm và số đánh giá lấy từ API thật; dữ liệu mẫu chỉ là giá trị rỗng ban đầu
  const withoutMockMeta = (p: DetailedProduct): DetailedProduct => ({
    ...p,
    qrCode: '',
    averageRating: 0,
    totalReviews: 0,
    reviews: [],
  });

  // Chưa có dữ liệu thật thì không hiển thị sản phẩm mẫu (id lạ bị rơi về sản phẩm mẫu đầu tiên => hiện nhầm trang)
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  // true: dữ liệu thật từ API (phân loại thật, không có số tồn kho); false: đang hiển thị dữ liệu mẫu
  const [isLiveData, setIsLiveData] = useState(false);
  const [baseProduct, setProduct] = useState<DetailedProduct>(() =>
    withoutMockMeta(getDetailedProduct(productId)),
  );
  // Dữ liệu thật theo từng sản phẩm; đổi sản phẩm thì meta cũ tự bị bỏ qua
  const [meta, setMeta] = useState<{
    productId: number;
    qrCode?: string;
    averageRating?: number;
    totalReviews?: number;
  }>({ productId: 0 });
  const product = useMemo<DetailedProduct>(
    () =>
      meta.productId === productId
        ? {
            ...baseProduct,
            qrCode: meta.qrCode ?? '',
            averageRating: meta.averageRating ?? 0,
            totalReviews: meta.totalReviews ?? 0,
          }
        : baseProduct,
    [baseProduct, meta, productId],
  );

  useEffect(() => {
    let isMounted = true;
    shoppingService
      .getProductById(productId)
      .then((apiProduct) => {
        if (!isMounted) return;
        setLoadState('ready');
        const mockDetail = getDetailedProduct(productId);
        const images =
          apiProduct.imageUrls && apiProduct.imageUrls.length > 0
            ? apiProduct.imageUrls.map((url, idx) => ({
                id: idx + 1,
                imageUrl: url,
                isPrimary: idx === 0,
                order: idx + 1,
                altText: `${apiProduct.name} - ảnh ${idx + 1}`,
              }))
            : mockDetail.images;

        const cert =
          apiProduct.certifications && apiProduct.certifications.length > 0
            ? CERT_LABELS[apiProduct.certifications[0]] ??
              apiProduct.certifications[0]
            : mockDetail.certBadge;

        // Giá, phân loại, trạng thái còn hàng lấy hoàn toàn từ API (không dùng SKU/giá mẫu)
        const variants = apiProduct.variants ?? [];
        const purchasable = apiProduct.status === 'AVAILABLE' || apiProduct.status === 'SEASONAL';
        const stock = purchasable ? MAX_ORDER_QTY : 0;
        setIsLiveData(true);
        setProduct(() => ({
          ...withoutMockMeta(mockDetail),
          id: Number(apiProduct.id),
          name: apiProduct.name,
          price: Number(apiProduct.price),
          originalPrice: 0,
          stockQuantity: stock,
          attributes:
            variants.length > 0
              ? [
                  {
                    id: 'variant',
                    name: VARIANT_ATTR,
                    type: 'button' as const,
                    options: variants.map((v) => ({ name: v.name, value: String(v.id) })),
                  },
                ]
              : [],
          skus: variants.map((v) => ({
            id: v.id,
            skuCode: String(v.id),
            price: Number(v.price),
            originalPrice: v.originalPrice != null ? Number(v.originalPrice) : 0,
            stockQuantity: stock,
            attributes: { [VARIANT_ATTR]: String(v.id) },
          })),
          images,
          certBadge: cert,
          description: apiProduct.description || mockDetail.description,
          region: apiProduct.region || mockDetail.region,
          unit: apiProduct.unit || mockDetail.unit,
          brandName: apiProduct.vendorName || mockDetail.brandName,
          categoryName: apiProduct.categoryName || mockDetail.categoryName,
          cultivationProcess:
            apiProduct.cultivationProcess || mockDetail.cultivationProcess,
          freshnessNote:
            apiProduct.freshnessNote || mockDetail.freshnessNote,
        }));
      })
      .catch(() => {
        if (!isMounted) return;
        // Chỉ dùng dữ liệu mẫu khi thật sự có mẫu cho id này, còn lại báo lỗi thay vì hiện sản phẩm khác
        if (getDetailedProduct(productId).id === productId) {
          setIsLiveData(false);
          setProduct(withoutMockMeta(getDetailedProduct(productId)));
          setLoadState('ready');
        } else {
          setLoadState('error');
        }
      });

    return () => {
      isMounted = false;
    };
  }, [productId]);

  // Mã truy xuất của lô mới nhất + điểm đánh giá thật (thay cho dữ liệu mẫu)
  useEffect(() => {
    let alive = true;
    traceabilityService
      .getBatches(productId)
      .then((batches) => {
        if (alive) setMeta((prev) => ({ ...(prev.productId === productId ? prev : { productId }), qrCode: batches[0]?.qrCode ?? '' }));
      })
      .catch(() => alive && setMeta((prev) => ({ ...(prev.productId === productId ? prev : { productId }), qrCode: '' })));
    reviewService
      .list(productId, { size: 1 })
      .then((r) => {
        if (alive) {
          setMeta((prev) => ({
            ...(prev.productId === productId ? prev : { productId }),
            averageRating: r.summary.average,
            totalReviews: r.summary.total,
          }));
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [productId]);

  // Scroll to top when product ID changes
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [product.id]);

  // 3. Attributes & SKU Selection
  const [selectedAttributes, setSelectedAttributes] = useState<Record<string, string>>({});

  useEffect(() => {
    const defaults: Record<string, string> = {};
    if (product.attributes && product.attributes.length > 0) {
      product.attributes.forEach((attr) => {
        if (attr.options.length > 0) {
          defaults[attr.name] = attr.options[0].value;
        }
      });
    }
    setSelectedAttributes(defaults);
  }, [product.id, product.attributes]);

  const handleSelectAttribute = (attrName: string, value: string) => {
    setSelectedAttributes((prev) => ({
      ...prev,
      [attrName]: value,
    }));
  };

  const currentSku = useMemo<ProductSku | null>(() => {
    if (!product.skus || product.skus.length === 0) return null;
    const match = product.skus.find((sku) => {
      return Object.entries(selectedAttributes).every(
        ([key, val]) => sku.attributes[key] === val,
      );
    });
    return match || product.skus[0];
  }, [product.skus, selectedAttributes]);

  const currentPrice = currentSku ? currentSku.price : product.price;
  const currentOriginalPrice = currentSku
    ? currentSku.originalPrice
    : product.originalPrice;
  const currentStock = currentSku ? currentSku.stockQuantity : product.stockQuantity;

  const discountPercent = useMemo(() => {
    if (currentOriginalPrice && currentOriginalPrice > currentPrice) {
      return Math.round(
        ((currentOriginalPrice - currentPrice) / currentOriginalPrice) * 100,
      );
    }
    return 0;
  }, [currentOriginalPrice, currentPrice]);

  // 4. Quantity Stepper
  const [quantity, setQuantity] = useState<number>(1);

  const handleQtyDecrease = () => {
    setQuantity((prev) => Math.max(1, prev - 1));
  };

  const handleQtyIncrease = () => {
    if (quantity < currentStock) {
      setQuantity((prev) => prev + 1);
    } else {
      showToast(
        isLiveData
          ? `Mỗi lần đặt tối đa ${currentStock} ${product.unit}.`
          : `Kho chỉ còn ${currentStock} sản phẩm khả dụng.`,
      );
    }
  };

  // 5. Favorites
  const [isFavorite, setIsFavorite] = useState<boolean>(false);
  const handleToggleFavorite = () => {
    setIsFavorite((prev) => {
      const next = !prev;
      showToast(
        next
          ? 'Đã thêm sản phẩm vào danh sách Yêu thích ❤️'
          : 'Đã bỏ sản phẩm khỏi danh sách Yêu thích',
      );
      return next;
    });
  };

  // 6. Tabs State
  const [activeTab, setActiveTab] = useState<'desc' | 'reviews'>('desc');
  const reviewsSectionRef = useRef<HTMLDivElement>(null);

  const handleScrollToReviews = () => {
    setActiveTab('reviews');
    if (reviewsSectionRef.current) {
      reviewsSectionRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // 7. Lightbox Modal State
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // 8. Similar Products
  // Gợi ý content-based từ backend (cùng danh mục / vùng miền / mùa vụ)
  const [similar, setSimilar] = useState<{
    productId: number;
    list: ProductSummary[];
  }>({ productId: 0, list: [] });
  useEffect(() => {
    let isMounted = true;
    aiService
      .relatedProducts(productId, 4)
      .then((list) => isMounted && setSimilar({ productId, list }))
      .catch(() => isMounted && setSimilar({ productId, list: [] }));
    return () => {
      isMounted = false;
    };
  }, [productId]);
  // Đổi sản phẩm thì danh sách cũ tự bị bỏ qua
  const similarProducts = similar.productId === productId ? similar.list : [];

  // 9. Add To Cart & Buy Now Handlers
  // Phân loại đang chọn (chỉ với dữ liệu thật; dữ liệu mẫu không có phân loại trên backend)
  const selectedVariantId = isLiveData && currentSku ? currentSku.id : null;
  const selectedVariantName = selectedVariantId != null
    ? product.attributes[0]?.options.find((o) => o.value === String(selectedVariantId))?.name ?? null
    : null;

  // Dòng giỏ hàng cục bộ: giá theo phân loại đang chọn
  const cartLine = () => ({
    id: product.id,
    name: product.name,
    price: currentPrice,
    imageUrl: product.images?.[0]?.imageUrl,
    unit: product.unit,
    variantId: selectedVariantId,
    variantName: selectedVariantName,
  });

  const [isAddingCart, setIsAddingCart] = useState<boolean>(false);

  const handleAddToCart = async (e?: MouseEvent) => {
    if (e) e.stopPropagation();
    if (!isLoggedIn()) {
      onNavigateAuth('login');
      return;
    }

    setIsAddingCart(true);

    addStoredCartItem(cartLine(), quantity);

    shoppingService.addToCart(product.id, quantity, selectedVariantId).catch(() => {});

    showToast(
      `Đã thêm ${quantity} x "${product.name}${selectedVariantName ? ` (${selectedVariantName})` : ''}" vào giỏ hàng thành công!`,
    );
    setIsAddingCart(false);
  };

  const handleBuyNow = async () => {
    if (!isLoggedIn()) {
      onNavigateAuth('login');
      return;
    }

    addStoredCartItem(cartLine(), quantity);

    shoppingService.addToCart(product.id, quantity, selectedVariantId).catch(() => {});

    if (onNavigateCheckout) {
      onNavigateCheckout();
    } else {
      onNavigateCart();
    }
  };

  // 10. Copy Handlers
  const handleCopyVoucher = (code: string) => {
    navigator.clipboard.writeText(code);
    showToast(`Đã sao chép mã voucher [${code}] vào bộ nhớ tạm!`);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    showToast('Đã sao chép liên kết sản phẩm vào bộ nhớ tạm!');
  };

  if (loadState !== 'ready') {
    return (
      <div className="pdetail-page">
        <HomeHeader
          onNavigateAuth={onNavigateAuth}
          onNavigateHome={onNavigateHome}
          onNavigateProfile={onNavigateProfile}
          currentUser={currentUser}
          onLogout={handleLogout}
          cartCount={cartCount}
          onNavigateCart={onNavigateCart}
          onNavigateProducts={onNavigateProducts}
          activeNavId=""
        />
        <main className="pdetail-container pdetail-status" role="status" aria-live="polite">
          {loadState === 'loading' ? (
            <>
              <div className="pdetail-status__spinner" aria-hidden="true" />
              <p>Đang tải sản phẩm...</p>
            </>
          ) : (
            <>
              <p>Không tải được sản phẩm này. Sản phẩm có thể đã ngừng bán.</p>
              <button type="button" className="pdetail-status__btn" onClick={() => onNavigateProducts?.()}>
                Xem các sản phẩm khác
              </button>
            </>
          )}
        </main>
        <AiChatWidget onSelectProduct={onNavigateProductDetail} />
      </div>
    );
  }

  return (
    <div className="pdetail-page">
      {/* 1. Global Navigation Header */}
      <HomeHeader
        onNavigateAuth={onNavigateAuth}
        onNavigateHome={onNavigateHome}
        onNavigateProfile={onNavigateProfile}
        currentUser={currentUser}
        onLogout={handleLogout}
        cartCount={cartCount}
        onNavigateCart={onNavigateCart}
        onNavigateProducts={onNavigateProducts}
        activeNavId=""
      />

      <main className="pdetail-container">
        {/* 2. Breadcrumb Navigation Bar */}
        <ProductBreadcrumb
          categoryName={product.categoryName}
          categoryId={product.categoryId}
          brandName={product.brandName}
          productName={product.name}
          onNavigateHome={onNavigateHome}
          onNavigateProducts={onNavigateProducts}
        />

        {/* 3. Top Section: 2 Columns (Image Gallery & Main Purchase Info) */}
        <div className="pdetail-hero-grid">
          <ProductImageGallery
            images={product.images}
            productName={product.name}
            certBadge={product.certBadge}
            subBadge={product.subBadge}
            subBadgeColor={product.subBadgeColor}
            discountPercent={discountPercent}
            qrCode={product.qrCode}
            onOpenTrace={() => product.qrCode && onNavigateTrace?.(product.qrCode)}
            onOpenLightbox={(url) => setLightboxImage(url)}
            onCopyLink={handleCopyLink}
          />

          <ProductPurchaseSection
            product={product}
            currentSku={currentSku}
            selectedAttributes={selectedAttributes}
            onSelectAttribute={handleSelectAttribute}
            currentPrice={currentPrice}
            currentOriginalPrice={currentOriginalPrice}
            discountPercent={discountPercent}
            currentStock={currentStock}
            showStockCount={!isLiveData}
            quantity={quantity}
            onQtyDecrease={handleQtyDecrease}
            onQtyIncrease={handleQtyIncrease}
            isFavorite={isFavorite}
            onToggleFavorite={handleToggleFavorite}
            isAddingCart={isAddingCart}
            onAddToCart={handleAddToCart}
            onBuyNow={handleBuyNow}
            onCopyVoucher={handleCopyVoucher}
            onScrollToReviews={handleScrollToReviews}
          />
        </div>

        {/* 4. Middle Section: [TABS CHI TIẾT & ĐÁNH GIÁ] */}
        <section
          className="pdetail-tabs-section"
          ref={reviewsSectionRef}
          aria-label="Chi tiết và đánh giá"
        >
          <div className="pdetail-tabs-header">
            <button
              type="button"
              className={`pdetail-tab-btn ${activeTab === 'desc' ? 'pdetail-tab-btn--active' : ''}`}
              onClick={() => setActiveTab('desc')}
            >
              Mô tả chi tiết
            </button>
            <button
              type="button"
              className={`pdetail-tab-btn ${activeTab === 'reviews' ? 'pdetail-tab-btn--active' : ''}`}
              onClick={() => setActiveTab('reviews')}
            >
              Đánh giá &amp; Nhận xét ({product.totalReviews})
            </button>
          </div>

          <div className="pdetail-tabs-content">
            {activeTab === 'desc' && <ProductSpecsTab
                product={product}
                onOpenTrace={() => product.qrCode && onNavigateTrace?.(product.qrCode)}
              />}
            {activeTab === 'reviews' && (
              <ProductReviewsTab
                key={productId}
                productId={productId}
                currentUser={currentUser}
                showToast={showToast}
                onReviewSummaryChange={(avg, total) =>
                  setMeta((prev) => ({
                    ...(prev.productId === productId ? prev : { productId }),
                    averageRating: avg,
                    totalReviews: total,
                  }))
                }
              />
            )}
          </div>
        </section>

        {/* 5. Bottom Section: Gợi ý sản phẩm tương tự */}
        <ProductSimilarSection
          similarProducts={similarProducts}
          onSelectProduct={(id) => {
            if (onNavigateProductDetail) {
              onNavigateProductDetail(id);
            } else {
              setProduct(withoutMockMeta(getDetailedProduct(id)));
            }
          }}
        />
      </main>

      {/* Lightbox Image Preview Modal */}
      <ProductLightboxModal
        imageUrl={lightboxImage}
        onClose={() => setLightboxImage(null)}
      />

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="pdetail-toast" role="status">
          <Check size={18} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Global AI Chat Assistant */}
      <AiChatWidget onSelectProduct={onNavigateProductDetail} />

      {/* Global Footer */}
      <HomeFooter />
    </div>
  );
};

export default ProductDetailPage;
