import type { FC } from 'react';
import { MapPin, QrCode, Star, RotateCcw, Store, XCircle } from 'lucide-react';
import type { Order } from '../../types/profile';
import { ProductThumbnail } from './ProductThumbnail';
import './OrderCard.css';

interface OrderCardProps {
  order: Order;
  onReviewOrder?: (order: Order) => void;
  onReorder?: (order: Order) => void;
  onCancelOrder?: (order: Order) => void;
  onPayOrder?: (order: Order) => void;
}

export const OrderCard: FC<OrderCardProps> = ({
  order,
  onReviewOrder,
  onReorder,
  onCancelOrder,
  onPayOrder,
}) => {
  const renderItem = (item: Order['items'][number]) => (
    <div key={item.id} className="order-card__item">
      {/* Thumbnail */}
      <ProductThumbnail
        imageUrl={item.imageUrl}
        imageType={item.imageType}
        certBadge={item.certBadge}
        alt={item.name}
      />

      {/* Info */}
      <div className="order-card__item-info">
        <h4 className="order-card__item-title">{item.name}</h4>
        <p className="order-card__item-origin">
          Nhà vườn: <strong>{item.farm}</strong> • Số lượng:{' '}
          <span>{item.quantityText}</span>
        </p>

        {/* Tag badges like "Thu hoạch 04:30 sáng nay", "Mã lô..." */}
        {item.tags && item.tags.length > 0 && (
          <div className="order-card__item-tags">
            {item.tags.map((tag, idx) => (
              <span
                key={idx}
                className={`order-card__item-tag order-card__item-tag--${tag.variant}`}
              >
                {tag.text}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Price Column */}
      <div className="order-card__item-price-col">
        <span className="order-card__item-price">
          {item.price.toLocaleString('vi-VN')} đ
        </span>
        {item.pricePerUnitText && (
          <span className="order-card__item-unit-price">
            {item.pricePerUnitText}
          </span>
        )}
      </div>
    </div>
  );

  // Đơn có nhiều nhà vườn: hiện từng kiện riêng kèm trạng thái của kiện đó
  const shipments = order.shipments ?? [];
  const grouped = shipments.length > 1;
  const badgeClass = (v: string) => `order-card__badge order-card__badge--${v.replace('_', '-')}`;
  // Ai đã hủy kiện hàng (nhà vườn / sàn / chính khách hàng)
  const cancelledByText = (by?: string | null) =>
    by === 'CUSTOMER' ? 'Bạn đã hủy phần này' : by === 'ADMIN' ? 'Sàn đã hủy phần này' : 'Nhà vườn đã hủy phần này';

  return (
    <article className="order-card">
      {/* 1. Order Card Info Header */}
      <div className="order-card__header">
        <div className="order-card__header-info">
          <div className="order-card__code-row">
            <span className="order-card__code">{order.orderCode}</span>
            <span className="order-card__divider">|</span>
            <span className="order-card__date">Đặt lúc: {order.orderDateText}</span>
          </div>

          <div className="order-card__address-row">
            {order.status === 'completed' ? (
              <span className="order-card__delivery-success">✅ Đã giao thành công</span>
            ) : (
              <span className="order-card__address">
                <MapPin size={13} className="order-card__pin-icon" />
                Giao đến: {order.deliveryAddress}
              </span>
            )}
          </div>
        </div>

        {/* Right Status Badge */}
        <div className="order-card__badge-wrapper">
          {order.statusBadgeVariant === 'cold_delivering' && (
            <span className="order-card__badge order-card__badge--cold-delivering">
              {order.statusBadgeText || order.paymentStatusText}
            </span>
          )}
          {order.statusBadgeVariant === 'success_verified' && (
            <span className="order-card__badge order-card__badge--success-verified">
              <span className="order-card__green-dot" />
              {order.statusBadgeText}
            </span>
          )}
          {order.statusBadgeVariant === 'completed' && (
            <span className="order-card__badge order-card__badge--completed">
              {order.statusBadgeText}
            </span>
          )}
          {order.statusBadgeVariant === 'pending' && (
            <span className="order-card__badge order-card__badge--pending">
              {order.statusBadgeText}
            </span>
          )}
          {order.statusBadgeVariant === 'cancelled' && (
            <span className="order-card__badge order-card__badge--cancelled">
              {order.statusBadgeText}
            </span>
          )}
        </div>
      </div>

      {/* 2. Products List */}
      <div className="order-card__items-list">
        {grouped
          ? shipments.map((sh) => (
              <div key={sh.id} className="order-card__shipment">
                <div className="order-card__shipment-head">
                  <span className="order-card__shipment-vendor">
                    <Store size={14} />
                    {sh.vendorName}
                  </span>
                  <span className={badgeClass(sh.statusVariant)}>{sh.statusText}</span>
                </div>
                {sh.cancelReason && (
                  <p className="order-card__shipment-reason">{cancelledByText(sh.cancelledBy)}: {sh.cancelReason}</p>
                )}
                {order.items.filter((it) => sh.itemIds.includes(it.id)).map(renderItem)}
              </div>
            ))
          : order.items.map(renderItem)}
        {!grouped && shipments[0]?.cancelReason && (
          <p className="order-card__shipment-reason">Lý do hủy: {shipments[0].cancelReason}</p>
        )}
      </div>

      {/* 3. Order Footer: Pricing Summary & Action Buttons */}
      <div className="order-card__footer">
        <div className="order-card__footer-summary">
          <div className="order-card__footer-total">
            <span className="order-card__footer-label">
              {order.items.length === 1 ? 'Tổng đơn:' : `Tổng thanh toán (${order.items.length} món):`}
            </span>
            <span className="order-card__footer-amount">
              {order.totalAmount.toLocaleString('vi-VN')} đ
            </span>
          </div>

          {order.discountNote && (
            <p className="order-card__footer-discount">
              {order.discountNote}
            </p>
          )}
        </div>

        {/* Action Buttons */}
        <div className="order-card__actions">
          {order.canCancel && onCancelOrder && (
            <button
              type="button"
              className="order-card__btn order-card__btn--danger"
              onClick={() => onCancelOrder(order)}
            >
              <XCircle size={14} />
              <span>Hủy đơn</span>
            </button>
          )}

          {order.canPay && onPayOrder && (
            <button
              type="button"
              className="order-card__btn order-card__btn--primary-green"
              onClick={() => onPayOrder(order)}
            >
              <QrCode size={14} />
              <span>Thanh toán ngay</span>
            </button>
          )}

          {order.status === 'completed' && onReviewOrder && (
            <button
              type="button"
              className="order-card__btn order-card__btn--accent-review"
              onClick={() => onReviewOrder(order)}
            >
              <Star size={14} className="text-amber" />
              <span>Đánh giá sản phẩm</span>
            </button>
          )}

          {onReorder && (
            <button
              type="button"
              className="order-card__btn order-card__btn--primary-green"
              onClick={() => onReorder(order)}
            >
              <RotateCcw size={14} />
              <span>Mua lại đơn này</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
