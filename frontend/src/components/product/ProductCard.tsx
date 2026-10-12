import type { FC, MouseEvent } from 'react';
import { Heart, Leaf, ShoppingBag, Store } from 'lucide-react';
import type { ProductItemData } from '../../data/mockProductsData';
import { formatVnd } from '../../services/shoppingService';

interface ProductCardProps {
  product: ProductItemData;
  isFavorite: boolean;
  onToggleFavorite: (e: MouseEvent, productId: number) => void;
  onAddToCart: (e: MouseEvent, product: ProductItemData) => void;
  onSelectProduct: (product: ProductItemData) => void;
}

export const ProductCard: FC<ProductCardProps> = ({
  product,
  isFavorite,
  onToggleFavorite,
  onAddToCart,
  onSelectProduct,
}) => {
  return (
    <article
      className="plist-card"
      onClick={() => onSelectProduct(product)}
    >
      {/* Image Area */}
      <div className="plist-card__img-wrap">
        <img
          src={product.imageUrl}
          alt={product.name}
          className="plist-card__img"
          loading="lazy"
        />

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
          className={`plist-card__wish-btn ${isFavorite ? 'plist-card__wish-btn--active' : ''}`}
          onClick={(e) => onToggleFavorite(e, product.id)}
          aria-label="Thêm vào yêu thích"
        >
          <Heart size={16} fill={isFavorite ? '#dc2626' : 'none'} />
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
            onClick={(e) => onAddToCart(e, product)}
            title="Thêm vào giỏ hàng"
          >
            <ShoppingBag size={18} />
          </button>
        </div>
      </div>
    </article>
  );
};
