import type { FC, MouseEvent } from 'react';
import { Heart, Leaf, Plus, Check, Store } from 'lucide-react';
import type { ProductItemData } from '../../types/productItem';
import { formatVnd } from '../../services/shoppingService';
import './ProductCard.css';

export interface ProductCardProps {
  product: ProductItemData;
  isFavorite?: boolean;
  isAdded?: boolean;
  onToggleFavorite?: (e: MouseEvent, productId: number) => void;
  onAddToCart?: (e: MouseEvent, product: ProductItemData) => void;
  onSelectProduct?: (product: ProductItemData) => void;
}

export const ProductCard: FC<ProductCardProps> = ({
  product,
  isFavorite = false,
  isAdded = false,
  onToggleFavorite,
  onAddToCart,
  onSelectProduct,
}) => {
  return (
    <article
      className="plist-card"
      onClick={() => onSelectProduct?.(product)}
      style={{ cursor: onSelectProduct ? 'pointer' : 'default' }}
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
          {product.certBadge && (
            <span className="plist-badge-cert">
              <Leaf size={11} /> {product.certBadge}
            </span>
          )}
          {product.subBadge && (
            <span
              className={`plist-badge-sub plist-badge-sub--${product.subBadgeColor || 'green'}`}
            >
              {product.subBadge}
            </span>
          )}
        </div>

        {/* Wishlist Heart Button */}
        {onToggleFavorite && (
          <button
            type="button"
            className={`plist-card__wish-btn ${isFavorite ? 'plist-card__wish-btn--active' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(e, product.id);
            }}
            aria-label="Thêm vào yêu thích"
          >
            <Heart
              size={16}
              fill={isFavorite ? '#dc2626' : 'none'}
              color={isFavorite ? '#dc2626' : '#6b7280'}
            />
          </button>
        )}
      </div>

      {/* Body */}
      <div className="plist-card__body">
        {product.coopName && (
          <div className="plist-card__vendor">
            <Store size={12} />
            <span>{product.coopName}</span>
          </div>
        )}

        <h4 className="plist-card__title" title={product.name}>
          {product.name}
        </h4>

        {(product.qrCode || product.metaText) && (
          <div className="plist-card__meta-row">
            {product.qrCode && <span className="plist-card__meta-chip">{product.qrCode}</span>}
            {product.metaText && <span className="plist-card__meta-chip">{product.metaText}</span>}
          </div>
        )}

        <div className="plist-card__footer">
          <div className="plist-card__price-box">
            <span className="plist-card__price-main">
              {formatVnd(product.price)}{' '}
              <span className="plist-card__price-unit">/ {product.unit}</span>
            </span>
            {product.originalPrice && product.originalPrice > product.price && (
              <span className="plist-card__price-old">
                {formatVnd(product.originalPrice)}
              </span>
            )}
          </div>

          {onAddToCart && (
            <button
              type="button"
              className={`plist-card__cart-btn ${isAdded ? 'plist-card__cart-btn--added' : ''}`}
              disabled={product.outOfStock}
              onClick={(e) => {
                e.stopPropagation();
                // Sản phẩm có phân loại: mở trang chi tiết để chọn, thêm thẳng sẽ bị server từ chối
                if (product.hasVariants) onSelectProduct?.(product);
                else onAddToCart(e, product);
              }}
              title={
                product.outOfStock
                  ? 'Sản phẩm đã hết hàng'
                  : product.hasVariants
                    ? 'Chọn phân loại sản phẩm'
                    : isAdded
                      ? 'Đã thêm vào giỏ'
                      : 'Thêm vào giỏ hàng'
              }
            >
              {product.outOfStock ? (
                <span>Hết hàng</span>
              ) : product.hasVariants ? (
                <span>Chọn loại</span>
              ) : isAdded ? (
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
          )}
        </div>
      </div>
    </article>
  );
};

