import { useEffect, useState, type FC } from 'react';
import { Sparkles } from 'lucide-react';
import { aiService } from '../../services/aiService';
import {
  CERT_LABELS,
  UNIT_LABELS,
  isLoggedIn,
  type ProductSummary,
} from '../../services/shoppingService';
import type { ProductItemData } from '../../data/mockProductsData';
import { ProductCard } from '../product/ProductCard';
import '../home/SeasonalProducts.css';

interface RecommendedProductsProps {
  onAddToCart?: (productName: string, productId?: number, imageUrl?: string, price?: number, unit?: string) => void;
  onSelectProduct?: (productId: number) => void;
}

const toItem = (p: ProductSummary): ProductItemData => ({
  id: p.id,
  name: p.name,
  category: p.categoryName,
  categorySlug: p.categoryName.toLowerCase(),
  price: p.price,
  originalPrice: undefined,
  unit: UNIT_LABELS[p.unit] ?? p.unit,
  imageUrl:
    p.imageUrls?.[0] ?? 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=500&q=80',
  certBadge: p.certifications?.[0] ? CERT_LABELS[p.certifications[0]] ?? p.certifications[0] : 'VietGAP',
  certType: 'VIETGAP' as const,
  coopName: p.vendorName ?? 'Hợp tác xã Nông nghiệp',
  qrCode: 'Chuẩn VietGAP',
  metaText: p.region ?? '',
  region: p.region ?? '',
});

// "Gợi ý cho bạn": theo lịch sử mua khi đã đăng nhập, theo mùa vụ hiện tại khi chưa.
// AI service lỗi hoặc không có gợi ý thì ẩn cả mục để không ảnh hưởng trang chủ.
export const RecommendedProducts: FC<RecommendedProductsProps> = ({ onAddToCart, onSelectProduct }) => {
  const [products, setProducts] = useState<ProductItemData[]>([]);
  const [favorites, setFavorites] = useState<Record<number, boolean>>({});
  const [addedItems, setAddedItems] = useState<Record<number, boolean>>({});
  const personal = isLoggedIn();

  useEffect(() => {
    let alive = true;
    aiService
      .recommendForMe(4)
      .then((list) => alive && setProducts(list.map(toItem)))
      .catch(() => alive && setProducts([]));
    return () => {
      alive = false;
    };
  }, []);

  if (products.length === 0) return null;

  const handleAdd = (product: ProductItemData) => {
    setAddedItems((prev) => ({ ...prev, [product.id]: true }));
    onAddToCart?.(product.name, product.id, product.imageUrl, product.price, product.unit);
    setTimeout(() => setAddedItems((prev) => ({ ...prev, [product.id]: false })), 1500);
  };

  return (
    <section className="seasonal-section" aria-label="Gợi ý cho bạn">
      <div className="seasonal-section__container">
        <div className="seasonal-section__header-row">
          <div>
            <div className="seasonal-section__badge">
              <Sparkles size={13} />
              <span>Gợi ý bởi AI</span>
            </div>
            <h2 className="seasonal-section__title">
              {personal ? 'Gợi ý riêng cho bạn' : 'Gợi ý theo mùa cho bạn'}
            </h2>
          </div>
        </div>

        <div className="seasonal-section__grid">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isFavorite={!!favorites[product.id]}
              isAdded={!!addedItems[product.id]}
              onSelectProduct={(p) => {
                onSelectProduct?.(p.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onToggleFavorite={(_e, id) => setFavorites((prev) => ({ ...prev, [id]: !prev[id] }))}
              onAddToCart={(_e, p) => handleAdd(p)}
            />
          ))}
        </div>
      </div>
    </section>
  );
};
