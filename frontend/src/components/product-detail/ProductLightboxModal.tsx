import type { FC } from 'react';
import { X } from 'lucide-react';

interface ProductLightboxModalProps {
  imageUrl: string | null;
  onClose: () => void;
}

export const ProductLightboxModal: FC<ProductLightboxModalProps> = ({
  imageUrl,
  onClose,
}) => {
  if (!imageUrl) return null;

  return (
    <div
      className="pdetail-lightbox"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="pdetail-lightbox__box"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="pdetail-lightbox__close"
          onClick={onClose}
          aria-label="Đóng"
        >
          <X size={22} />
        </button>
        <img
          src={imageUrl}
          alt="Phóng to ảnh"
          className="pdetail-lightbox__img"
        />
      </div>
    </div>
  );
};
