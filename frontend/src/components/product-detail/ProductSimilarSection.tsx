import type { FC } from 'react';
import { Sparkles, Leaf, Store, ImageOff } from 'lucide-react';
import {
  CERT_LABELS,
  UNIT_LABELS,
  formatVnd,
  type ProductSummary,
} from '../../services/shoppingService';

interface ProductSimilarSectionProps {
  similarProducts: ProductSummary[];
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
          const select = () => {
            onSelectProduct(item.id);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          };
          const cert = item.certifications?.[0];

          return (
            <article
              key={item.id}
              className="pdetail-sim-card"
              onClick={select}
            >
              <div className="pdetail-sim-card__img-wrap">
                {item.imageUrls?.[0] ? (
                  <img
                    src={item.imageUrls[0]}
                    alt={item.name}
                    className="pdetail-sim-card__img"
                    loading="lazy"
                  />
                ) : (
                  <div className="pdetail-img-placeholder" role="img" aria-label={`${item.name} - chưa có ảnh`}>
                    <ImageOff size={28} />
                  </div>
                )}
                {cert && (
                  <span className="pdetail-sim-card__cert">
                    <Leaf size={11} /> {CERT_LABELS[cert] ?? cert}
                  </span>
                )}
              </div>

              <div className="pdetail-sim-card__body">
                {item.vendorName && (
                  <div className="pdetail-sim-card__vendor">
                    <Store size={12} /> {item.vendorName}
                  </div>
                )}
                <h4 className="pdetail-sim-card__name" title={item.name}>
                  {item.name}
                </h4>
                <div className="pdetail-sim-card__footer">
                  <div className="pdetail-sim-card__price-box">
                    <span className="pdetail-sim-card__price">
                      {formatVnd(Number(item.price))}
                    </span>
                    <span className="pdetail-sim-card__unit">
                      / {UNIT_LABELS[item.unit] ?? item.unit}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="pdetail-sim-card__btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      select();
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
