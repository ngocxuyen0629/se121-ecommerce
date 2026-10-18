import type { FC } from 'react';
import type { OrderItemProduct } from '../../types/profile';
import './ProductThumbnail.css';

interface ProductThumbnailProps {
  imageType?: OrderItemProduct['imageType'];
  imageUrl?: string | null;
  certBadge?: OrderItemProduct['certBadge'];
  alt?: string;
}

export const ProductThumbnail: FC<ProductThumbnailProps> = ({
  imageType = 'veggie_combo',
  imageUrl,
  certBadge,
  alt,
}) => {
  const renderSvgGraphic = () => {
    switch (imageType) {
      case 'cherry_tomato':
        return (
          <svg viewBox="0 0 80 80" className="product-thumb__svg" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="80" height="80" rx="10" fill="#FFF5F5" />
            {/* Vine */}
            <path d="M25 24C35 22 45 25 55 20" stroke="#2E7D32" strokeWidth="3" strokeLinecap="round" />
            <path d="M38 23V28" stroke="#2E7D32" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M50 21V27" stroke="#2E7D32" strokeWidth="2.5" strokeLinecap="round" />
            {/* Tomato 1 */}
            <circle cx="34" cy="40" r="15" fill="#E53935" />
            <circle cx="30" cy="36" r="4" fill="#FF8A80" opacity="0.6" />
            {/* Tomato 2 */}
            <circle cx="52" cy="44" r="14" fill="#D32F2F" />
            <circle cx="49" cy="41" r="3.5" fill="#FF8A80" opacity="0.6" />
            {/* Little calyx leaves */}
            <path d="M34 26L31 30M34 26L37 30M34 26L34 31" stroke="#388E3C" strokeWidth="2" strokeLinecap="round" />
            <path d="M52 31L49 35M52 31L55 35M52 31L52 36" stroke="#388E3C" strokeWidth="2" strokeLinecap="round" />
            {/* Fresh water drop */}
            <circle cx="38" cy="45" r="2" fill="#FFFFFF" opacity="0.8" />
          </svg>
        );

      case 'durian':
        return (
          <svg viewBox="0 0 80 80" className="product-thumb__svg" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="80" height="80" rx="10" fill="#FFFDF0" />
            {/* Tray contour */}
            <rect x="14" y="24" width="52" height="42" rx="8" fill="#F5F5F0" stroke="#E0E0D8" strokeWidth="1.5" />
            {/* Vacuum sealed film sheen */}
            <path d="M16 28L62 62" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
            {/* Durian meat lobes */}
            <ellipse cx="33" cy="45" rx="12" ry="14" fill="#FBC02D" />
            <ellipse cx="47" cy="45" rx="11" ry="13" fill="#F9A825" />
            <path d="M28 41Q33 36 38 43" stroke="#FFF59D" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M43 41Q47 37 52 44" stroke="#FFF59D" strokeWidth="2.5" strokeLinecap="round" />
            {/* Vacuum seal badge tag */}
            <rect x="22" y="56" width="36" height="7" rx="3.5" fill="#33691E" opacity="0.85" />
            <text x="40" y="61.5" fontSize="5" fontWeight="bold" fill="#FFFFFF" textAnchor="middle">HÚT CHÂN KHÔNG</text>
          </svg>
        );

      case 'baby_cabbage':
        return (
          <svg viewBox="0 0 80 80" className="product-thumb__svg" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="80" height="80" rx="10" fill="#F1F8E9" />
            {/* Baby cabbage group */}
            <circle cx="34" cy="46" r="15" fill="#66BB6A" />
            <circle cx="34" cy="46" r="11" fill="#81C784" />
            <path d="M26 44Q34 38 41 45" stroke="#E8F5E9" strokeWidth="2" strokeLinecap="round" />
            <path d="M28 50Q34 54 40 48" stroke="#E8F5E9" strokeWidth="1.5" strokeLinecap="round" />

            <circle cx="50" cy="40" r="14" fill="#4CAF50" />
            <circle cx="50" cy="40" r="10" fill="#66BB6A" />
            <path d="M42 38Q50 33 57 39" stroke="#E8F5E9" strokeWidth="2" strokeLinecap="round" />

            <circle cx="42" cy="30" r="11" fill="#81C784" />
            <path d="M37 29Q42 25 47 30" stroke="#C8E6C9" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        );

      case 'pomelo':
        return (
          <svg viewBox="0 0 80 80" className="product-thumb__svg" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="80" height="80" rx="10" fill="#F9FBE7" />
            {/* Green rind */}
            <circle cx="40" cy="44" r="22" fill="#7CB342" />
            <circle cx="40" cy="44" r="19" fill="#FFF9C4" />
            {/* Pink ruby pulp */}
            <circle cx="40" cy="44" r="16" fill="#F06292" />
            {/* Segment segments */}
            <path d="M40 28L40 60M24 44L56 44M29 33L51 55M29 55L51 33" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.6" />
            <circle cx="40" cy="44" r="4" fill="#FFFFFF" opacity="0.7" />
            {/* Fresh leaf on top */}
            <path d="M40 22C44 17 50 18 51 22C47 23 43 23 40 22Z" fill="#33691E" />
          </svg>
        );

      case 'st25_rice':
        return (
          <svg viewBox="0 0 80 80" className="product-thumb__svg" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="80" height="80" rx="10" fill="#FFF8E1" />
            {/* Rice sack bag */}
            <path d="M22 28C22 25 26 23 40 23C54 23 58 25 58 28L56 64C56 66 52 68 40 68C28 68 24 66 24 64L22 28Z" fill="#FFF8E1" stroke="#D7CCC8" strokeWidth="1.5" />
            <path d="M24 33H56V52H24V33Z" fill="#FFE082" />
            <text x="40" y="42" fontSize="6.5" fontWeight="900" fill="#BF360C" textAnchor="middle">ST25</text>
            <text x="40" y="48" fontSize="4" fontWeight="bold" fill="#3E2723" textAnchor="middle">ÔNG CUA</text>
            {/* Golden ribbon award */}
            <circle cx="40" cy="23" r="4" fill="#FFB300" />
            <path d="M38 26L36 32L40 30L44 32L42 26" fill="#FFA000" />
            <path d="M27 60Q40 64 53 60" stroke="#BCAAA4" strokeWidth="2" strokeLinecap="round" />
          </svg>
        );

      case 'honey':
        return (
          <svg viewBox="0 0 80 80" className="product-thumb__svg" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="80" height="80" rx="10" fill="#FFFDE7" />
            {/* Honey glass jar */}
            <path d="M30 22H50V27H30V22Z" fill="#8D6E63" rx="2" />
            <path d="M28 27H52L54 62C54 65 50 67 40 67C30 67 26 65 26 62L28 27Z" fill="#FFE082" stroke="#FFB300" strokeWidth="1.5" />
            {/* Amber liquid honey */}
            <path d="M28 36H52L53.5 61C53.5 63 50 65 40 65C30 65 26.5 63 26.5 61L28 36Z" fill="#FFA000" />
            {/* Label */}
            <rect x="32" y="42" width="16" height="13" rx="2" fill="#FFF9C4" stroke="#FFE082" strokeWidth="1" />
            {/* Honeycomb symbol */}
            <polygon points="40,45 43,47 43,50 40,52 37,50 37,47" fill="#FF8F00" />
            {/* Light reflect */}
            <path d="M31 38V58" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
          </svg>
        );

      case 'veggie_combo':
      default:
        return (
          <svg viewBox="0 0 80 80" className="product-thumb__svg" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="80" height="80" rx="10" fill="#F1F8E9" />
            {/* Wooden crate */}
            <rect x="18" y="42" width="44" height="24" rx="3" fill="#D7CCC8" stroke="#A1887F" strokeWidth="1.5" />
            <line x1="18" y1="50" x2="62" y2="50" stroke="#8D6E63" strokeWidth="1.5" />
            <line x1="18" y1="58" x2="62" y2="58" stroke="#8D6E63" strokeWidth="1.5" />
            {/* Veggies popping out */}
            {/* Carrot */}
            <path d="M30 46L24 30L29 33L30 46Z" fill="#FF7043" />
            <path d="M24 30L20 25M24 30L23 23" stroke="#4CAF50" strokeWidth="2" strokeLinecap="round" />
            {/* Broccoli */}
            <ellipse cx="40" cy="34" rx="9" ry="8" fill="#43A047" />
            <circle cx="36" cy="30" r="4" fill="#66BB6A" />
            <circle cx="44" cy="30" r="4" fill="#66BB6A" />
            {/* Corn / Tomato */}
            <circle cx="51" cy="36" r="7" fill="#E53935" />
            <circle cx="49" cy="34" r="2" fill="#FF8A80" opacity="0.6" />
            <path d="M51 28L51 31" stroke="#2E7D32" strokeWidth="2" strokeLinecap="round" />
          </svg>
        );
    }
  };

  return (
    <div className="product-thumb" title={alt}>
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={alt || 'Sản phẩm'}
          className="product-thumb__img"
          onError={(e) => {
            (e.currentTarget as HTMLElement).style.display = 'none';
          }}
        />
      ) : (
        renderSvgGraphic()
      )}

      {/* Certificate badge overlay in corner */}
      {certBadge && (
        <span className={`product-thumb__badge product-thumb__badge--${certBadge.variant}`}>
          {certBadge.text}
        </span>
      )}
    </div>
  );
};
