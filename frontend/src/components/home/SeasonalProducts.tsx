import { useEffect, useState, type FC } from 'react';
import { shoppingService, UNIT_LABELS } from '../../services/shoppingService';
import { Heart, Plus, Sparkles, Check } from 'lucide-react';
import './SeasonalProducts.css';

interface ProductItem {
  id: number;
  name: string;
  category: string;
  price: number;
  unit: string;
  imageUrl: string;
}

interface SeasonalProductsProps {
  onAddToCart?: (productName: string, productId?: number) => void;
  onSelectProduct?: (productId: number) => void;
}

export const SeasonalProducts: FC<SeasonalProductsProps> = ({ onAddToCart, onSelectProduct }) => {
  const [activeTab, setActiveTab] = useState('all');
  const [products, setProducts] = useState<ProductItem[]>([]);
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
            price: p.price,
            unit: `/ ${UNIT_LABELS[p.unit] ?? p.unit}`,
            imageUrl: p.imageUrls?.[0] ?? '',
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

  const handleAdd = (product: ProductItem) => {
    setAddedItems((prev) => ({ ...prev, [product.id]: true }));
    if (onAddToCart) onAddToCart(product.name, product.id);
    setTimeout(() => {
      setAddedItems((prev) => ({ ...prev, [product.id]: false }));
    }, 1500);
  };

  const filteredProducts = activeTab === 'all' ? products : products.filter((p) => p.category === activeTab);

  const formatPrice = (num: number) => {
    return num.toLocaleString('vi-VN') + 'đ';
  };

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
          {filteredProducts.map((p) => (
            <div
              key={p.id}
              className="product-card"
              style={{ cursor: onSelectProduct ? 'pointer' : 'default' }}
              onClick={() => onSelectProduct?.(p.id)}
            >
              {/* Product Image and Badges */}
              <div className="product-card__image-wrap">
                <img src={p.imageUrl} alt={p.name} className="product-card__image" />

                <button
                  type="button"
                  className={`product-card__wishlist-btn ${favorites[p.id] ? 'product-card__wishlist-btn--active' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavorite(p.id);
                  }}
                  aria-label="Yêu thích"
                >
                  <Heart
                    size={16}
                    fill={favorites[p.id] ? '#ef4444' : 'none'}
                    color={favorites[p.id] ? '#ef4444' : '#6b7280'}
                  />
                </button>
              </div>

              {/* Product Details */}
              <div className="product-card__body">
                <h3 className="product-card__name" title={p.name}>
                  {p.name}
                </h3>

                <div className="product-card__footer">
                  <div className="product-card__price-box">
                    <span className="product-card__price">{formatPrice(p.price)}</span>
                    <span className="product-card__unit">{p.unit}</span>
                  </div>

                  <button
                    type="button"
                    className={`product-card__add-btn ${addedItems[p.id] ? 'product-card__add-btn--added' : ''}`}
                    onClick={() => handleAdd(p)}
                  >
                    {addedItems[p.id] ? (
                      <>
                        <Check size={14} />
                        <span>Đã thêm</span>
                      </>
                    ) : (
                      <>
                        <Plus size={14} />
                        <span>Thêm</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
