import React, { useEffect, useState } from 'react';
import { ExternalLink, FileWarning, RotateCw, X, ZoomIn, ZoomOut } from 'lucide-react';
import './AdminCertReview.css';

interface AdminDocumentPreviewModalProps {
  url: string;
  title: string;
  /** Dòng phụ dưới tiêu đề, vd tên nhà vườn / mã chứng nhận */
  subtitle?: React.ReactNode;
  /** Nội dung đặt cạnh tài liệu để đối chiếu (vd danh sách sản phẩm khai trên giấy) */
  aside?: React.ReactNode;
  onClose: () => void;
}

const PDF_RE = /\.pdf($|[?#])/i;
const IMAGE_RE = /\.(jpe?g|png|webp|gif|bmp|avif)($|[?#])/i;

/** Ảnh: hiển thị trực tiếp; PDF và loại khác: nhúng bằng iframe */
const docKind = (url: string): 'pdf' | 'image' | 'other' =>
  PDF_RE.test(url) ? 'pdf' : IMAGE_RE.test(url) || url.includes('/image/upload/') ? 'image' : 'other';

const ZOOM_STEPS = [0.5, 0.75, 1, 1.5, 2, 3];

export const AdminDocumentPreviewModal: React.FC<AdminDocumentPreviewModalProps> = ({
  url,
  title,
  subtitle,
  aside,
  onClose,
}) => {
  const kind = docKind(url);
  const [zoomIdx, setZoomIdx] = useState(2);
  const [rotation, setRotation] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  const zoom = ZOOM_STEPS[zoomIdx];
  const isImage = kind === 'image';

  return (
    // Chặn lan click: popup có thể nằm trong một hộp thoại khác (vd hồ sơ nhà vườn) và không được đóng hộp thoại đó
    <div
      className="acr-preview-backdrop"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="acr-preview"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="acr-preview__header">
          <div className="min-w-0">
            <h2 className="acr-preview__title">{title}</h2>
            {subtitle && <div className="acr-preview__subtitle">{subtitle}</div>}
          </div>

          <div className="acr-preview__tools">
            {isImage && !failed && (
              <>
                <button
                  type="button"
                  className="acr-icon-btn"
                  onClick={() => setZoomIdx((i) => Math.max(0, i - 1))}
                  disabled={zoomIdx === 0}
                  title="Thu nhỏ"
                >
                  <ZoomOut size={16} />
                </button>
                <button
                  type="button"
                  className="acr-zoom-label"
                  onClick={() => setZoomIdx(2)}
                  title="Về kích thước vừa khung"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  className="acr-icon-btn"
                  onClick={() => setZoomIdx((i) => Math.min(ZOOM_STEPS.length - 1, i + 1))}
                  disabled={zoomIdx === ZOOM_STEPS.length - 1}
                  title="Phóng to"
                >
                  <ZoomIn size={16} />
                </button>
                <button
                  type="button"
                  className="acr-icon-btn"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  title="Xoay 90°"
                >
                  <RotateCw size={16} />
                </button>
                <span className="acr-preview__divider" aria-hidden="true" />
              </>
            )}
            <a href={url} target="_blank" rel="noreferrer" className="admin-btn admin-btn-outline admin-btn-xs acr-btn">
              <ExternalLink size={13} /> Mở tab mới
            </a>
            <button type="button" className="acr-icon-btn" onClick={onClose} title="Đóng (Esc)">
              <X size={18} />
            </button>
          </div>
        </header>

        <div className={`acr-preview__body ${aside ? 'acr-preview__body--split' : ''}`}>
          <div className="acr-preview__viewer">
            {failed ? (
              <div className="acr-preview__state">
                <FileWarning size={32} />
                <span>Không hiển thị được tài liệu trong khung xem.</span>
                <a href={url} target="_blank" rel="noreferrer" className="admin-btn admin-btn-outline admin-btn-sm acr-btn">
                  <ExternalLink size={13} /> Mở trong tab mới
                </a>
              </div>
            ) : isImage ? (
              <div className={`acr-preview__canvas ${zoom > 1 ? 'is-zoomed' : ''}`}>
                {!loaded && <div className="acr-preview__state">Đang tải tài liệu...</div>}
                {/* 100% = vừa khung; mức khác đổi chiều rộng thật để khung cuộn được tới mép ảnh */}
                <img
                  src={url}
                  alt={title}
                  className={`acr-preview__img ${zoom === 1 ? 'is-fit' : ''}`}
                  style={{
                    width: zoom === 1 ? undefined : `${zoom * 100}%`,
                    transform: rotation ? `rotate(${rotation}deg)` : undefined,
                    display: loaded ? undefined : 'none',
                  }}
                  onLoad={() => setLoaded(true)}
                  onError={() => setFailed(true)}
                />
              </div>
            ) : (
              <iframe src={url} title={title} className="acr-preview__frame" />
            )}
          </div>

          {aside && <aside className="acr-preview__aside">{aside}</aside>}
        </div>
      </div>
    </div>
  );
};
