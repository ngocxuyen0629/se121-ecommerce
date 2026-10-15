import type { FC } from 'react';
import { Sparkles, Leaf, Store, Star } from 'lucide-react';
import type { DetailedProduct } from '../../types/productDetail';
import { formatVnd } from '../../services/shoppingService';

interface ProductSimilarSectionProps {
  similarProducts: DetailedProduct[];
  onSelectProduct: (productId: number) => void;
}

export const ProductSimilarSection: FC<ProductSimilarSectionProps> = ({
  similarProducts,
  onSelectProduct,
}) => {
  if (!similarProducts || similarProducts.length === 0) return null;

  return (
    <section className="pdetail-similar-section" aria-label="Sản phẩm tương tự">
      <div className="pdetail-similar-header">
        <div
          className="seasonal-section__badge"
          style={{ display: 'inline-flex', marginBottom: 8 }}
        >
          <Sparkles size={13} />
          <span>Gợi ý cho bạn</span>
        </div>
        <h2 className="pdetail-similar-title">
          Sản phẩm tương tự
        </h2>
      </div>

      <div className="pdetail-similar-grid">
        {similarProducts.map((item) => {
          const simDiscount =
            item.originalPrice && item.originalPrice > item.price
              ? Math.round(
                  ((item.originalPrice - item.price) / item.originalPrice) * 100,
                )
              : 0;

          return (
            <article
              key={item.id}
              className="pdetail-sim-card"
              onClick={() => {
                onSelectProduct(item.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              <div className="pdetail-sim-card__img-wrap">
                <img
                  src={
                    item.images[0]?.imageUrl ||
                    'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=500&q=80'
                  }
                  alt={item.name}
                  className="pdetail-sim-card__img"
                  loading="lazy"
                />
                <span className="pdetail-sim-card__cert">
                  <Leaf size={11} /> {item.certBadge}
                </span>

                {simDiscount > 0 && (
                  <span className="pdetail-sim-card__discount-tag">
                    -{simDiscount}%
                  </span>
                )}
              </div>

              <div className="pdetail-sim-card__body">
                <div className="pdetail-sim-card__vendor">
                  <Store size={12} /> {item.brandName}
                </div>
                <h4 className="pdetail-sim-card__name" title={item.name}>
                  {item.name}
                </h4>
                <div className="pdetail-sim-card__rating">
                  <Star size={13} fill="#f59e0b" color="#f59e0b" />
                  <span>{item.averageRating.toFixed(1)}</span>
                  <span className="pdetail-sim-card__rcount">
                    ({item.totalReviews})
                  </span>
                </div>
                <div className="pdetail-sim-card__footer">
                  <div className="pdetail-sim-card__price-box">
                    <span className="pdetail-sim-card__price">
                      {formatVnd(item.price)}
                    </span>
                    {item.originalPrice && item.originalPrice > item.price && (
                      <span className="pdetail-sim-card__orig-price">
                        {formatVnd(item.originalPrice)}
                      </span>
                    )}
                    <span className="pdetail-sim-card__unit">/ {item.unit}</span>
                  </div>
                  <button
                    type="button"
                    className="pdetail-sim-card__btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectProduct(item.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    title="Xem chi tiết"
                  >
                    Xem chi tiết
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
