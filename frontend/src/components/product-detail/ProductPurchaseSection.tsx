import type { FC, MouseEvent } from 'react';
import {
  Store,
  Star,
  Tag,
  Copy,
  Layers,
  Plus,
  Minus,
  ShoppingBag,
  Heart,
  Truck,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import type { DetailedProduct, ProductSku } from '../../types/productDetail';
import { formatVnd } from '../../services/shoppingService';

interface ProductPurchaseSectionProps {
  product: DetailedProduct;
  currentSku: ProductSku | null;
  selectedAttributes: Record<string, string>;
  onSelectAttribute: (attrName: string, value: string) => void;
  currentPrice: number;
  currentOriginalPrice?: number;
  discountPercent: number;
  currentStock: number;
  /** false: không hiện "N sản phẩm có sẵn", chỉ báo hết hàng */
  showStockCount?: boolean;
  /** Ghi chú tồn kho tự soạn (VD "Còn 5 kg", "Hết hàng"); có thì thay cho hai kiểu hiển thị trên */
  stockNote?: string | null;
  quantity: number;
  onQtyDecrease: () => void;
  onQtyIncrease: () => void;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  isAddingCart: boolean;
  onAddToCart: (e?: MouseEvent) => void;
  onBuyNow: () => void;
  onCopyVoucher: (code: string) => void;
  onScrollToReviews: () => void;
}

export const ProductPurchaseSection: FC<ProductPurchaseSectionProps> = ({
  product,
  selectedAttributes,
  onSelectAttribute,
  currentPrice,
  currentOriginalPrice,
  discountPercent,
  currentStock,
  showStockCount = true,
  stockNote,
  quantity,
  onQtyDecrease,
  onQtyIncrease,
  isFavorite,
  onToggleFavorite,
  isAddingCart,
  onAddToCart,
  onBuyNow,
  onCopyVoucher,
  onScrollToReviews,
}) => {
  return (
    <section className="pdetail-info" aria-label="Thông tin sản phẩm">
      {/* THƯƠNG HIỆU */}
      {product.brandName && (
        <div className="pdetail-info__brand-row">
          <span className="pdetail-info__brand-tag">
            <Store size={14} /> Thương hiệu:
          </span>
          <span className="pdetail-info__brand-name">{product.brandName}</span>
          {product.brandOrigin && (
            <span className="pdetail-info__brand-origin">
              ({product.brandOrigin})
            </span>
          )}
        </div>
      )}

      {/* TÊN SẢN PHẨM */}
      <h1 className="pdetail-info__title">{product.name}</h1>

      {/* ĐÁNH GIÁ & LƯỢT XEM */}
      <div className="pdetail-info__stats-row">
        <button
          type="button"
          className="pdetail-stat-btn pdetail-stat-btn--rating"
          onClick={onScrollToReviews}
        >
          <span className="pdetail-stat-stars">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star key={i} size={15} fill="#f59e0b" color="#f59e0b" />
            ))}
          </span>
          <strong>{product.averageRating.toFixed(1)}/5</strong>
        </button>

        {/* Backend chưa có số đã bán / lượt xem: chỉ hiện khi có số liệu thật */}
        {product.soldCount > 0 && (
          <>
            <div className="pdetail-stat-divider">|</div>
            <span className="pdetail-stat-item">
              Đã bán: <strong>{product.soldCount.toLocaleString('vi-VN')}</strong>
            </span>
          </>
        )}

        {product.viewsCount > 0 && (
          <>
            <div className="pdetail-stat-divider">|</div>
            <span className="pdetail-stat-item">
              <strong>{product.viewsCount.toLocaleString('vi-VN')}</strong> lượt xem
            </span>
          </>
        )}

        <div className="pdetail-stat-divider">|</div>

        <button
          type="button"
          className="pdetail-stat-btn"
          onClick={onScrollToReviews}
        >
          <strong>{product.totalReviews}</strong> đánh giá
        </button>
      </div>

      <div className="pdetail-divider" />

      {/* GIÁ SẢN PHẨM */}
      <div className="pdetail-info__price-box">
        <div className="pdetail-price-main">
          <span className="pdetail-price-amount">{formatVnd(currentPrice)}</span>
          {product.unit && <span className="pdetail-price-unit">/ {product.unit}</span>}
        </div>

        {currentOriginalPrice && currentOriginalPrice > currentPrice && (
          <div className="pdetail-price-orig-row">
            <span className="pdetail-price-orig-amount">
              {formatVnd(currentOriginalPrice)}
            </span>
            <span className="pdetail-price-save-pill">
              -{discountPercent}%
            </span>
          </div>
        )}
      </div>

      <div className="pdetail-divider" />

      {/* KHUYẾN MÃI / VOUCHER */}
      {product.coupons && product.coupons.length > 0 && (
        <>
          <div className="pdetail-coupons">
            <div className="pdetail-coupons__header">
              <Tag size={15} color="#166534" />
              <span>Mã giảm giá &amp; Ưu đãi:</span>
            </div>
            <div className="pdetail-coupons__list">
              {product.coupons.map((coupon) => (
                <button
                  key={coupon.id}
                  type="button"
                  className="pdetail-coupon-chip"
                  onClick={() => onCopyVoucher(coupon.code)}
                  title={`${coupon.description} - HSD: ${coupon.expiryDate}`}
                >
                  <span className="pdetail-coupon-chip__badge">
                    {coupon.discountDisplay}
                  </span>
                  <span className="pdetail-coupon-chip__min">
                    {coupon.minSpendDisplay}
                  </span>
                  <Copy size={12} className="pdetail-coupon-chip__copy-icon" />
                </button>
              ))}
            </div>
          </div>
          <div className="pdetail-divider" />
        </>
      )}

      {/* PHÂN LOẠI */}
      {product.attributes && product.attributes.length > 0 && (
        <div className="pdetail-attributes">
          <div className="pdetail-attributes__header">
            <Layers size={15} color="#166534" />
            <span>Tùy chọn phân loại:</span>
          </div>

          {product.attributes.map((attr) => (
            <div key={attr.id} className="pdetail-attr-group">
              <div className="pdetail-attr-group__label">{attr.name}:</div>
              <div className="pdetail-attr-group__options">
                {attr.type === 'radio'
                  ? attr.options.map((opt) => {
                      const isChecked =
                        selectedAttributes[attr.name] === opt.value;
                      return (
                        <label
                          key={opt.value}
                          className={`pdetail-radio-label ${isChecked ? 'pdetail-radio-label--checked' : ''}`}
                        >
                          <input
                            type="radio"
                            name={attr.id}
                            value={opt.value}
                            checked={isChecked}
                            onChange={() =>
                              onSelectAttribute(attr.name, opt.value)
                            }
                          />
                          <span className="pdetail-radio-custom" />
                          <span className="pdetail-radio-text">{opt.name}</span>
                        </label>
                      );
                    })
                  : attr.options.map((opt) => {
                      const isSelected =
                        selectedAttributes[attr.name] === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          className={`pdetail-btn-option ${isSelected ? 'pdetail-btn-option--selected' : ''}`}
                          onClick={() =>
                            onSelectAttribute(attr.name, opt.value)
                          }
                        >
                          {opt.name}
                        </button>
                      );
                    })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SỐ LƯỢNG */}
      <div className="pdetail-qty-row">
        <span className="pdetail-qty-label">Số lượng:</span>
        <div className="pdetail-qty-stepper">
          <button
            type="button"
            className="pdetail-qty-btn"
            onClick={onQtyDecrease}
            disabled={quantity <= 1}
            aria-label="Giảm số lượng"
          >
            <Minus size={14} />
          </button>
          <span className="pdetail-qty-val">{quantity}</span>
          <button
            type="button"
            className="pdetail-qty-btn"
            onClick={onQtyIncrease}
            disabled={quantity >= currentStock}
            aria-label="Tăng số lượng"
          >
            <Plus size={14} />
          </button>
        </div>

        {stockNote ? (
          <span className="pdetail-stock-note">({stockNote})</span>
        ) : showStockCount ? (
          <span className="pdetail-stock-note">
            ({currentStock} sản phẩm có sẵn)
          </span>
        ) : (
          currentStock <= 0 && <span className="pdetail-stock-note">(Tạm hết hàng)</span>
        )}
      </div>

      <div className="pdetail-divider" />

      {/* ACTION BUTTONS */}
      <div className="pdetail-actions">
        <div className="pdetail-actions__main-row">
          <button
            type="button"
            className="pdetail-btn-cart"
            onClick={onAddToCart}
            disabled={isAddingCart || currentStock <= 0}
          >
            <ShoppingBag size={18} />
            <span>
              {isAddingCart ? 'Đang thêm...' : 'Thêm vào giỏ hàng'}
            </span>
          </button>

          <button
            type="button"
            className="pdetail-btn-buynow"
            onClick={onBuyNow}
            disabled={isAddingCart || currentStock <= 0}
          >
            Mua ngay
          </button>
        </div>

        <button
          type="button"
          className={`pdetail-btn-wishlist ${isFavorite ? 'pdetail-btn-wishlist--active' : ''}`}
          onClick={onToggleFavorite}
        >
          <Heart
            size={18}
            fill={isFavorite ? '#dc2626' : 'none'}
            color={isFavorite ? '#dc2626' : '#4b5563'}
          />
          <span>
            {isFavorite
              ? 'Đã lưu vào danh sách yêu thích'
              : 'Thêm vào yêu thích'}
          </span>
        </button>
      </div>

      {/* Trust Service Guarantee Badges */}
      <div className="pdetail-guarantees">
        <div className="pdetail-guarantee-item">
          <Truck size={18} className="pdetail-guarantee-icon" />
          <div className="pdetail-guarantee-text">
            <strong>Giao hàng xe lạnh 2H</strong>
            <span>Nội thành tươi ngon chuẩn 4°C</span>
          </div>
        </div>
        <div className="pdetail-guarantee-item">
          <RotateCcw size={18} className="pdetail-guarantee-icon" />
          <div className="pdetail-guarantee-text">
            <strong>Bao ăn 1 đổi 1 trong 24h</strong>
            <span>Đổi mới lập tức nếu dập nát, lỗi vị</span>
          </div>
        </div>
        <div className="pdetail-guarantee-item">
          <ShieldCheck size={18} className="pdetail-guarantee-icon" />
          <div className="pdetail-guarantee-text">
            <strong>100% Nguồn gốc minh bạch</strong>
            <span>Truy xuất nhật ký canh tác số</span>
          </div>
        </div>
      </div>
    </section>
  );
};
