import { useEffect, useState, type FC } from 'react';
import { shoppingService, UNIT_LABELS, CERT_LABELS } from '../../services/shoppingService';
import { Sparkles } from 'lucide-react';
import './SeasonalProducts.css';
import { ProductCard } from '../product/ProductCard';
import type { ProductItemData } from '../../data/mockProductsData';

interface SeasonalProductsProps {
  onAddToCart?: (productName: string, productId?: number, imageUrl?: string, price?: number, unit?: string) => void;
  onSelectProduct?: (productId: number) => void;
}

export const SeasonalProducts: FC<SeasonalProductsProps> = ({ onAddToCart, onSelectProduct }) => {
  const [activeTab, setActiveTab] = useState('all');
  const [products, setProducts] = useState<ProductItemData[]>([]);
  const [favorites, setFavorites] = useState<Record<number, boolean>>({});
  const [addedItems, setAddedItems] = useState<Record<number, boolean>>({});

  useEffect(() => {
    shoppingService
      .getProducts(8)
      .then((list) =>
        setProducts(
          list.map((p) => ({
            id: p.id,
            name: p.name,
            category: p.categoryName,
            categorySlug: p.categoryName.toLowerCase(),
            price: p.price,
            originalPrice: undefined,
            unit: UNIT_LABELS[p.unit] ?? p.unit,
            imageUrl:
              p.imageUrls?.[0] ??
              'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=500&q=80',
            certBadge: p.certifications?.[0]
              ? CERT_LABELS[p.certifications[0]] ?? p.certifications[0]
              : 'VietGAP',
            certType: 'VIETGAP' as const,
            coopName: p.vendorName ?? 'Hợp tác xã Nông nghiệp',
            qrCode: 'Chuẩn VietGAP',
            metaText: p.region ?? 'Đà Lạt',
            region: p.region ?? 'Lâm Đồng',
          })),
        ),
      )
      .catch(() => setProducts([]));
  }, []);

  const filterTabs = [
    { id: 'all', label: 'Tất cả' },
    ...Array.from(new Set(products.map((p) => p.category))).map((c) => ({ id: c, label: c })),
  ];

  const toggleFavorite = (id: number) => {
    setFavorites((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleAdd = (product: ProductItemData) => {
    setAddedItems((prev) => ({ ...prev, [product.id]: true }));
    if (onAddToCart) onAddToCart(product.name, product.id, product.imageUrl, product.price, product.unit);
    setTimeout(() => {
      setAddedItems((prev) => ({ ...prev, [product.id]: false }));
    }, 1500);
  };

  const filteredProducts = activeTab === 'all' ? products : products.filter((p) => p.category === activeTab);

  return (
    <section className="seasonal-section" id="giao-nhanh">
      <div className="seasonal-section__container">
        {/* Header with Title and Filter Tabs */}
        <div className="seasonal-section__header-row">
          <div>
            <div className="seasonal-section__badge">
              <Sparkles size={13} />
              <span>Mùa nào thức nấy</span>
            </div>
            <h2 className="seasonal-section__title">
              Nông sản theo mùa - Thu hoạch tháng này
            </h2>
          </div>

          <div className="seasonal-section__tabs">
            {filterTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`seasonal-tab-btn ${activeTab === tab.id ? 'seasonal-tab-btn--active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* 4 Product Cards Grid */}
        <div className="seasonal-section__grid">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isFavorite={!!favorites[product.id]}
              isAdded={!!addedItems[product.id]}
              onSelectProduct={(p) => {
                onSelectProduct?.(p.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onToggleFavorite={(_e, id) => toggleFavorite(id)}
              onAddToCart={(_e, p) => handleAdd(p)}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

