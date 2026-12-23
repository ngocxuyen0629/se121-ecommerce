import { useState, useMemo, type FC } from 'react';
import {
  Leaf,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Share2,
  QrCode,
  ImageOff,
} from 'lucide-react';
import type { ProductImage } from '../../types/productDetail';

interface ProductImageGalleryProps {
  images: ProductImage[];
  productName: string;
  certBadge?: string;
  subBadge?: string;
  subBadgeColor?: string;
  discountPercent: number;
  qrCode?: string;
  onOpenTrace?: () => void;
  onOpenLightbox: (imageUrl: string) => void;
  onCopyLink: () => void;
}

export const ProductImageGallery: FC<ProductImageGalleryProps> = ({
  images,
  productName,
  certBadge,
  subBadge,
  subBadgeColor,
  discountPercent,
  qrCode,
  onOpenTrace,
  onOpenLightbox,
  onCopyLink,
}) => {
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0);

  // Reset image index when images list change (điều chỉnh state ngay trong lúc render)
  const [prevImages, setPrevImages] = useState(images);
  if (images !== prevImages) {
    setPrevImages(images);
    setActiveImageIndex(0);
  }

  // Sản phẩm chưa có ảnh: hiện khung trống trung tính, không dùng ảnh minh họa của sản phẩm khác
  const activeImage = useMemo<ProductImage | null>(() => {
    if (images && images.length > 0) {
      return images[activeImageIndex] || images[0];
    }
    return null;
  }, [images, activeImageIndex]);

  return (
    <section className="pdetail-gallery" aria-label="Hình ảnh sản phẩm">
      <div className="pdetail-gallery__main-wrap">
        {activeImage ? (
          <img
            src={activeImage.imageUrl}
            alt={activeImage.altText || productName}
            className="pdetail-gallery__main-img"
            onClick={() => onOpenLightbox(activeImage.imageUrl)}
          />
        ) : (
          <div className="pdetail-img-placeholder" role="img" aria-label={`${productName} - chưa có ảnh`}>
            <ImageOff size={40} />
            <span>Chưa có ảnh sản phẩm</span>
          </div>
        )}

        {/* Badges Overlay */}
        <div className="pdetail-gallery__badges">
          {certBadge && (
            <span className="pdetail-badge-cert">
              <Leaf size={13} /> {certBadge}
            </span>
          )}
          {subBadge && (
            <span
              className={`pdetail-badge-sub pdetail-badge-sub--${subBadgeColor || 'green'}`}
            >
              {subBadge}
            </span>
          )}
        </div>

        {discountPercent > 0 && (
          <div className="pdetail-gallery__discount-tag">
            -{discountPercent}%
          </div>
        )}

        {/* Zoom hint button */}
        {activeImage && (
          <button
            type="button"
            className="pdetail-gallery__zoom-btn"
            title="Phóng to ảnh"
            onClick={() => onOpenLightbox(activeImage.imageUrl)}
          >
            <Sparkles size={16} /> Phóng to
          </button>
        )}
      </div>

      {/* Thumbnail Strip: [Thumb 1] [Thumb 2] [Thumb 3] [Thumb 4] (Order) */}
      <div className="pdetail-gallery__thumbs-row">
        {images && images.length > 1 && (
          <button
            type="button"
            className="pdetail-gallery__thumb-arrow"
            onClick={() =>
              setActiveImageIndex((prev) =>
                prev === 0 ? images.length - 1 : prev - 1,
              )
            }
            aria-label="Ảnh trước"
          >
            <ChevronLeft size={16} />
          </button>
        )}

        <div className="pdetail-gallery__thumbs-list">
          {images.map((img, idx) => (
            <button
              key={img.id || idx}
              type="button"
              className={`pdetail-gallery__thumb ${idx === activeImageIndex ? 'pdetail-gallery__thumb--active' : ''}`}
              onClick={() => setActiveImageIndex(idx)}
              aria-label={`Xem ảnh ${idx + 1}`}
            >
              <img src={img.imageUrl} alt={img.altText || `Thumb ${idx + 1}`} />
            </button>
          ))}
        </div>

        {images && images.length > 1 && (
          <button
            type="button"
            className="pdetail-gallery__thumb-arrow"
            onClick={() =>
              setActiveImageIndex((prev) =>
                prev === images.length - 1 ? 0 : prev + 1,
              )
            }
            aria-label="Ảnh tiếp"
          >
            <ChevronRight size={16} />
          </button>
        )}
      </div>

      {/* Gallery Social / Actions Bar */}
      <div className="pdetail-gallery__meta-actions">
        <button
          type="button"
          className="pdetail-meta-btn"
          onClick={onCopyLink}
        >
          <Share2 size={15} /> Chia sẻ liên kết
        </button>
        <div className="pdetail-meta-sep">•</div>
        {qrCode ? (
          <button
            type="button"
            className="pdetail-meta-qr pdetail-meta-qr--btn"
            onClick={onOpenTrace}
            title="Xem hành trình nguồn gốc của lô hàng này"
          >
            <QrCode size={15} /> Truy xuất: {qrCode}
          </button>
        ) : (
          <span className="pdetail-meta-qr">
            <QrCode size={15} /> Chưa có mã truy xuất
          </span>
        )}
      </div>
    </section>
  );
};
