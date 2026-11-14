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
import {
  shoppingService,
  isLoggedIn,
  CERT_LABELS,
  SEASON_LABELS,
  UNIT_LABELS,
  type ProductSummary,
} from '../services/shoppingService';
import { aiService } from '../services/aiService';
import {
  getStoredCartCount,
  subscribeCartCount,
  addToServerCart,
  clearStoredCartItems,
} from '../services/cartStorage';
import { traceabilityService } from '../services/traceabilityService';
import { reviewService } from '../services/reviewService';
import { userService } from '../services/userService';
import './ProductDetailPage.css';
import { authService } from '../services/authService';

// Tên nhóm phân loại hiển thị trên trang (sản phẩm có 1 cấp phân loại do nhà vườn khai)
const VARIANT_ATTR = 'Phân loại';
// Giới hạn số lượng mỗi lần thêm như giỏ hàng (CartService.MAX_QUANTITY); có tồn kho thì lấy số nhỏ hơn
const MAX_ORDER_QTY = 1000;

/**
 * Số lượng tối đa chọn được (bước nhảy 1): không theo dõi tồn kho (null) thì như cũ MAX_ORDER_QTY;
 * có tồn kho thì làm tròn xuống (VD còn 2.5 kg chỉ chọn được tối đa 2).
 */
const maxQtyFor = (purchasable: boolean, stock?: number | null) => {
  if (!purchasable) return 0;
  if (stock == null) return MAX_ORDER_QTY;
  return Math.max(0, Math.min(MAX_ORDER_QTY, Math.floor(Number(stock))));
};

const formatStockQty = (n: number) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(n);

// Sản phẩm rỗng: chỉ dùng làm giá trị ban đầu trước khi API trả về (lúc đó trang đang hiện trạng thái tải)
const EMPTY_PRODUCT: DetailedProduct = {
  id: 0,
  name: '',
  slug: '',
  brandName: '',
  categoryId: 0,
  categoryName: '',
  categorySlug: '',
  viewsCount: 0,
  soldCount: 0,
  averageRating: 0,
  totalReviews: 0,
  originalPrice: 0,
  price: 0,
  unit: '',
  images: [],
  attributes: [],
  skus: [],
  coupons: [],
  stockQuantity: 0,
  certBadge: '',
  certType: 'VIETGAP',
  coopName: '',
  qrCode: '',
  region: '',
  season: '',
  cultivationProcess: '',
  freshnessNote: '',
  packaging: '',
  description: '',
  reviews: [],
};

/** Dựng dữ liệu hiển thị hoàn toàn từ API; trường nào API bỏ trống thì để rỗng (UI tự ẩn / hiện "Chưa có thông tin") */
const toDetailedProduct = (apiProduct: ProductSummary): DetailedProduct => {
  const images = (apiProduct.imageUrls ?? []).filter(Boolean).map((url, idx) => ({
    id: idx + 1,
    imageUrl: url,
    isPrimary: idx === 0,
    order: idx + 1,
    altText: `${apiProduct.name} - ảnh ${idx + 1}`,
  }));
  const certs = (apiProduct.certifications ?? []).filter(Boolean);
  const certBadge = certs.map((c) => CERT_LABELS[c] ?? c).join(' · ');

  // Giá, phân loại, trạng thái còn hàng lấy hoàn toàn từ API
  const variants = apiProduct.variants ?? [];
  const purchasable = apiProduct.status === 'AVAILABLE' || apiProduct.status === 'SEASONAL';
  // Sản phẩm không có phân loại dùng tồn kho của sản phẩm; có phân loại thì mỗi SKU dùng tồn kho riêng
  const productStock = apiProduct.stockQuantity ?? null;
  const stock = maxQtyFor(purchasable, productStock);

  return {
    ...EMPTY_PRODUCT,
    id: Number(apiProduct.id),
    name: apiProduct.name,
    price: Number(apiProduct.price),
    stockQuantity: stock,
    trackedStock: productStock,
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
      stockQuantity: maxQtyFor(purchasable, v.stockQuantity),
      trackedStock: v.stockQuantity ?? null,
      attributes: { [VARIANT_ATTR]: String(v.id) },
    })),
    images,
    certBadge,
    description: apiProduct.description ?? '',
    region: apiProduct.region ?? '',
    season: apiProduct.season ? SEASON_LABELS[apiProduct.season] ?? apiProduct.season : '',
    unit: apiProduct.unit ?? '',
    brandName: apiProduct.vendorName ?? '',
    coopName: apiProduct.vendorName ?? '',
    categoryId: apiProduct.categoryId ?? 0,
    categoryName: apiProduct.categoryName ?? '',
    cultivationProcess: apiProduct.cultivationProcess ?? '',
    freshnessNote: apiProduct.freshnessNote ?? '',
  };
};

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
          } catch {
            // Bỏ qua: dữ liệu user trong storage hỏng thì giữ nguyên
          }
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
    authService.endSession();
    setCurrentUser(null);
    clearStoredCartItems();
    showToast('Đã đăng xuất thành công!');
  };

  // 2. Load Product Detail Data
  // Chỉ hiển thị dữ liệu thật từ API; chưa tải xong thì hiện trạng thái tải, lỗi thì báo lỗi (không dùng dữ liệu mẫu)
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [baseProduct, setProduct] = useState<DetailedProduct>(EMPTY_PRODUCT);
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
        setProduct(toDetailedProduct(apiProduct));
        setLoadState('ready');
      })
      .catch(() => {
        if (isMounted) setLoadState('error');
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
  const getDefaultAttributes = (attributes: DetailedProduct['attributes']) => {
    const defaults: Record<string, string> = {};
    if (attributes && attributes.length > 0) {
      attributes.forEach((attr) => {
        if (attr.options.length > 0) {
          defaults[attr.name] = attr.options[0].value;
        }
      });
    }
    return defaults;
  };
  const [selectedAttributes, setSelectedAttributes] = useState<Record<string, string>>(() =>
    getDefaultAttributes(product.attributes),
  );

  // Đổi sản phẩm (hoặc danh sách thuộc tính) thì chọn lại giá trị mặc định ngay trong lúc render
  const [attributesSource, setAttributesSource] = useState({ id: product.id, attributes: product.attributes });
  if (attributesSource.id !== product.id || attributesSource.attributes !== product.attributes) {
    setAttributesSource({ id: product.id, attributes: product.attributes });
    setSelectedAttributes(getDefaultAttributes(product.attributes));
  }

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
  const currentTrackedStock = currentSku ? currentSku.trackedStock ?? null : product.trackedStock ?? null;
  const unitLabel = UNIT_LABELS[product.unit] ?? product.unit;
  // Chỉ hiện số còn lại khi nhà vườn có khai tồn kho; không khai thì chỉ báo khi hết hàng như trước
  const stockNote =
    currentStock <= 0 && (currentTrackedStock == null || currentTrackedStock <= 0)
      ? 'Hết hàng'
      : currentTrackedStock != null
        ? `Còn ${formatStockQty(currentTrackedStock)}${unitLabel ? ` ${unitLabel}` : ''}`
        : null;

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
  // Đổi phân loại / tồn kho giảm: kéo số lượng đang chọn về mức tối đa còn mua được
  if (currentStock > 0 && quantity > currentStock) {
    setQuantity(currentStock);
  }

  const handleQtyDecrease = () => {
    setQuantity((prev) => Math.max(1, prev - 1));
  };

  const handleQtyIncrease = () => {
    if (quantity < currentStock) {
      setQuantity((prev) => prev + 1);
    } else if (currentTrackedStock != null && currentStock < MAX_ORDER_QTY) {
      showToast(`Sản phẩm chỉ còn ${formatStockQty(currentTrackedStock)}${unitLabel ? ` ${unitLabel}` : ''}.`);
    } else {
      showToast(`Mỗi lần đặt tối đa ${currentStock}${unitLabel ? ` ${unitLabel}` : ''}.`);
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
  // Phân loại đang chọn (rỗng khi sản phẩm bán theo giá chung)
  const selectedVariantId = currentSku ? currentSku.id : null;
  const selectedVariantName = selectedVariantId != null
    ? product.attributes[0]?.options.find((o) => o.value === String(selectedVariantId))?.name ?? null
    : null;

  const [isAddingCart, setIsAddingCart] = useState<boolean>(false);

  const handleAddToCart = async (e?: MouseEvent) => {
    if (e) e.stopPropagation();
    if (!isLoggedIn()) {
      onNavigateAuth('login');
      return;
    }

    setIsAddingCart(true);
    try {
      await addToServerCart(product.id, quantity, selectedVariantId);
      showToast(
        `Đã thêm ${quantity} x "${product.name}${selectedVariantName ? ` (${selectedVariantName})` : ''}" vào giỏ hàng thành công!`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể thêm vào giỏ hàng, vui lòng thử lại.');
    } finally {
      setIsAddingCart(false);
    }
  };

  const handleBuyNow = async () => {
    if (!isLoggedIn()) {
      onNavigateAuth('login');
      return;
    }

    if (isAddingCart) return;
    setIsAddingCart(true);
    try {
      const cart = await addToServerCart(product.id, quantity, selectedVariantId);
      // Chỉ thanh toán đúng dòng vừa mua, các sản phẩm khác vẫn nằm trong giỏ
      const line = cart.items.find(
        (i) => i.productId === product.id && (i.variantId ?? null) === (selectedVariantId ?? null),
      );
      if (line && onNavigateCheckout) {
        sessionStorage.setItem('checkout_selected_items', JSON.stringify([line]));
        onNavigateCheckout();
      } else {
        onNavigateCart();
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể thêm vào giỏ hàng, vui lòng thử lại.');
    } finally {
      setIsAddingCart(false);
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
            showStockCount={false}
            stockNote={stockNote}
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
          onSelectProduct={(id) => onNavigateProductDetail?.(id)}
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
