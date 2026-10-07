import { useState, type FC } from 'react';
import { Star, Heart, Plus, Sparkles, Check } from 'lucide-react';
import './SeasonalProducts.css';

interface ProductItem {
  id: string;
  name: string;
  category: string;
  badge: string;
  badgeType?: 'vietgap' | 'special' | 'globalgap';
  discount?: string;
  rating: number;
  reviewsCount: number;
  price: number;
  originalPrice?: number;
  unit: string;
  imageUrl: string;
}

const PRODUCTS: ProductItem[] = [
  {
    id: 'p1',
    name: 'Cà chua bi Cherry Đà Lạt - Hộp 400g',
    category: 'Rau VietGAP',
    badge: 'VietGAP',
    badgeType: 'vietgap',
    discount: '-15%',
    rating: 4.9,
    reviewsCount: 142,
    price: 38000,
    originalPrice: 45000,
    unit: '/ Hộp 400g',
    imageUrl: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=500&q=80',
  },
  {
    id: 'p2',
    name: 'Sầu riêng Ri6 chín cây cơm vàng hạt lép',
    category: 'Trái cây miền Tây',
    badge: 'Đặc sản Bến Tre • Bao ăn 1 đổi 1',
    badgeType: 'special',
    rating: 5.0,
    reviewsCount: 384,
    price: 139000,
    originalPrice: 155000,
    unit: '/ 1 kg (Trái 2.5 - 3.5kg)',
    imageUrl: 'https://images.unsplash.com/photo-1587132137056-bfbf0166836e?w=500&q=80',
  },
  {
    id: 'p3',
    name: 'Bông cải xanh Baby hữu cơ',
    category: 'Rau VietGAP',
    badge: 'VietGAP',
    badgeType: 'vietgap',
    rating: 4.8,
    reviewsCount: 98,
    price: 42000,
    unit: '/ Gói 300g',
    imageUrl: 'https://images.unsplash.com/photo-1459411621453-7b03977f4bfc?w=500&q=80',
  },
  {
    id: 'p4',
    name: 'Bưởi da xanh ruột hồng Bến Tre (Loại 1)',
    category: 'Đặc sản Chợ Mới',
    badge: 'Chuẩn GlobalGAP',
    badgeType: 'globalgap',
    rating: 4.9,
    reviewsCount: 210,
    price: 68000,
    unit: '/ 1 quả (1.4 - 1.6kg)',
    imageUrl: 'https://images.unsplash.com/photo-1577234286642-fc512a5f8f11?w=500&q=80',
  },
];

interface SeasonalProductsProps {
  onAddToCart?: (productName: string) => void;
}

export const SeasonalProducts: FC<SeasonalProductsProps> = ({ onAddToCart }) => {
  const [activeTab, setActiveTab] = useState('all');
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const [addedItems, setAddedItems] = useState<Record<string, boolean>>({});

  const filterTabs = [
    { id: 'all', label: 'Tất cả' },
    { id: 'rau', label: 'Rau VietGAP' },
    { id: 'mientay', label: 'Trái cây miền Tây' },
    { id: 'dacsan', label: 'Đặc sản Chợ Mới' },
  ];

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleAdd = (product: ProductItem) => {
    setAddedItems((prev) => ({ ...prev, [product.id]: true }));
    if (onAddToCart) onAddToCart(product.name);
    setTimeout(() => {
      setAddedItems((prev) => ({ ...prev, [product.id]: false }));
    }, 1500);
  };

  const filteredProducts = activeTab === 'all'
    ? PRODUCTS
    : activeTab === 'rau'
    ? PRODUCTS.filter((p) => p.category === 'Rau VietGAP')
    : activeTab === 'mientay'
    ? PRODUCTS.filter((p) => p.category === 'Trái cây miền Tây')
    : PRODUCTS.filter((p) => p.category === 'Đặc sản Chợ Mới');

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
            <div key={p.id} className="product-card">
              {/* Product Image and Badges */}
              <div className="product-card__image-wrap">
                <img src={p.imageUrl} alt={p.name} className="product-card__image" />

                {p.discount && (
                  <span className="product-card__discount-badge">{p.discount}</span>
                )}

                <button
                  type="button"
                  className={`product-card__wishlist-btn ${favorites[p.id] ? 'product-card__wishlist-btn--active' : ''}`}
                  onClick={() => toggleFavorite(p.id)}
                  aria-label="Yêu thích"
                >
                  <Heart
                    size={16}
                    fill={favorites[p.id] ? '#ef4444' : 'none'}
                    color={favorites[p.id] ? '#ef4444' : '#6b7280'}
                  />
                </button>

                <div className="product-card__badge-tag">
                  <span>{p.badge}</span>
                </div>
              </div>

              {/* Product Details */}
              <div className="product-card__body">
                <h3 className="product-card__name" title={p.name}>
                  {p.name}
                </h3>

                <div className="product-card__rating">
                  <Star size={13} fill="#f59e0b" color="#f59e0b" />
                  <span className="product-card__rating-score">{p.rating}</span>
                  <span className="product-card__rating-count">
                    ({p.reviewsCount} đánh giá)
                  </span>
                </div>

                <div className="product-card__footer">
                  <div className="product-card__price-box">
                    <span className="product-card__price">{formatPrice(p.price)}</span>
                    {p.originalPrice && (
                      <span className="product-card__original-price">
                        {formatPrice(p.originalPrice)}
                      </span>
                    )}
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
