import type { FC, MouseEvent } from 'react';
import { X, Leaf } from 'lucide-react';
import type { ProductItemData } from '../../data/mockProductsData';
import { formatVnd } from '../../services/shoppingService';

interface ProductDetailModalProps {
  product: ProductItemData | null;
  modalQty: number;
  onQtyChange: (qty: number) => void;
  onClose: () => void;
  onAddToCart: (e: MouseEvent, product: ProductItemData, quantity: number) => void;
}

export const ProductDetailModal: FC<ProductDetailModalProps> = ({
  product,
  modalQty,
  onQtyChange,
  onClose,
  onAddToCart,
}) => {
  if (!product) return null;

  return (
    <div className="pmodal" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="pmodal__box" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="pmodal__close"
          onClick={onClose}
          aria-label="Đóng"
        >
          <X size={18} />
        </button>

        <div className="pmodal__gallery">
          <img
            className="pmodal__main"
            src={product.imageUrl}
            alt={product.name}
          />
        </div>

        <div className="pmodal__info">
          <div className="pcard__certs">
            <span className="badge-cert">
              <Leaf size={11} /> {product.certBadge}
            </span>
            {product.subBadge && (
              <span className="badge-cert badge-cert--status">
                {product.subBadge}
              </span>
            )}
          </div>

          <h2>{product.name}</h2>

          <div className="pmodal__price">
            {formatVnd(product.price)}{' '}
            <span>/ {product.unit}</span>
          </div>

          {product.description && <p>{product.description}</p>}

          <dl className="pmodal__facts">
            <dt>Hợp tác xã</dt>
            <dd>{product.coopName}</dd>
            <dt>Vùng miền</dt>
            <dd>{product.region}</dd>
            <dt>Mã định danh</dt>
            <dd>{product.qrCode}</dd>
            <dt>Đóng gói</dt>
            <dd>{product.packaging ?? 'Khay hút chân không an toàn'}</dd>
          </dl>

          <div className="pmodal__buy">
            <div className="qty">
              <button
                type="button"
                disabled={modalQty <= 1}
                onClick={() => onQtyChange(Math.max(1, modalQty - 1))}
              >
                −
              </button>
              <span>{modalQty}</span>
              <button
                type="button"
                onClick={() => onQtyChange(modalQty + 1)}
              >
                +
              </button>
            </div>
            <button
              type="button"
              className="shop-btn"
              onClick={async (e) => {
                await onAddToCart(e, product, modalQty);
                onClose();
              }}
            >
              Thêm vào giỏ · {formatVnd(product.price * modalQty)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
