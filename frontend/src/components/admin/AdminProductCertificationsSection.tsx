import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileSearch, ImageOff, RotateCcw, XCircle } from 'lucide-react';
import type {
  CertificationType,
  ProductCertLinkReviewItem,
  ProductCertLinkStatus,
} from '../../types/admin';
import { AdminReviewDecisionModal } from './AdminReviewDecisionModal';
import { AdminDocumentPreviewModal } from './AdminDocumentPreviewModal';
import './AdminCertReview.css';

interface AdminProductCertificationsSectionProps {
  links: ProductCertLinkReviewItem[];
  loading?: boolean;
  error?: string | null;
  onReload?: () => void;
  /** Gọi API xác minh / từ chối; ném lỗi nếu thất bại */
  onReview: (id: number, approved: boolean, reason?: string) => Promise<void>;
}

type StatusFilter = 'ALL' | ProductCertLinkStatus;

const TYPE_LABEL: Record<CertificationType, string> = {
  VIETGAP: 'VietGAP',
  GLOBALGAP: 'GlobalGAP',
  OCOP: 'OCOP',
  ORGANIC: 'Hữu cơ',
};

const STATUS_LABEL: Record<ProductCertLinkStatus, string> = {
  PENDING: 'Chờ xác minh',
  APPROVED: 'Đã xác minh',
  REJECTED: 'Bị từ chối',
};

const STATUS_BADGE: Record<ProductCertLinkStatus, string> = {
  PENDING: 'amber',
  APPROVED: 'green',
  REJECTED: 'red',
};

const REJECT_PRESETS = [
  'Sản phẩm không có trong giấy chứng nhận',
  'Dòng sản phẩm được chọn không đúng với sản phẩm này',
  'Giống / loại sản phẩm khác với ghi trên giấy',
];

const formatDate = (iso?: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('vi-VN');
};

const sameItem = (a?: string | null, b?: string | null) =>
  !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

type Decision = { link: ProductCertLinkReviewItem; mode: 'approve' | 'reject' } | null;

export const AdminProductCertificationsSection: React.FC<AdminProductCertificationsSectionProps> = ({
  links,
  loading,
  error,
  onReload,
  onReview,
}) => {
  const [filterStatus, setFilterStatus] = useState<StatusFilter>('PENDING');
  const [decision, setDecision] = useState<Decision>(null);
  const [previewLink, setPreviewLink] = useState<ProductCertLinkReviewItem | null>(null);

  const counts = useMemo(() => {
    const c: Record<StatusFilter, number> = { ALL: links.length, PENDING: 0, APPROVED: 0, REJECTED: 0 };
    links.forEach((l) => (c[l.status] += 1));
    return c;
  }, [links]);

  const filtered = links
    .filter((l) => filterStatus === 'ALL' || l.status === filterStatus)
    .sort((a, b) => {
      const x = a.createdAt ?? '';
      const y = b.createdAt ?? '';
      // Hàng đợi: cũ nhất trước
      return filterStatus === 'PENDING' ? x.localeCompare(y) : y.localeCompare(x);
    });

  const renderBody = () => {
    if (loading) return <div className="acr-state">Đang tải danh sách cần xác minh...</div>;
    if (error)
      return (
        <div className="acr-state acr-state--error">
          {error}
          {onReload && (
            <div>
              <button type="button" className="admin-btn admin-btn-outline admin-btn-sm" onClick={onReload}>
                Thử lại
              </button>
            </div>
          )}
        </div>
      );
    if (filtered.length === 0)
      return (
        <div className="acr-state">
          {filterStatus === 'PENDING'
            ? 'Không có chứng nhận sản phẩm nào đang chờ xác minh.'
            : 'Không có mục phù hợp bộ lọc.'}
        </div>
      );

    return (
      <div className="acr-links">
        {filtered.map((l) => {
          const cert = l.certification;
          const scope = cert.scopeItems ?? [];
          const claimed = scope.some((s) => sameItem(s, l.scopeItem));
          const certUsable = cert.status === 'APPROVED';
          const certExpiry = formatDate(cert.expiryDate);

          return (
            <article key={l.id} className={`acr-link acr-link--${l.status.toLowerCase()}`}>
              {/* Sản phẩm */}
              <div className="acr-link__col">
                <span className="acr-col-label">Sản phẩm</span>
                <div className="acr-product">
                  {l.productImageUrl ? (
                    <img className="acr-product__img" src={l.productImageUrl} alt="" />
                  ) : (
                    <span className="acr-product__img" aria-hidden="true">
                      <ImageOff size={18} />
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="acr-product__name">{l.productName}</div>
                    <div className="acr-muted">{l.categoryName || 'Chưa phân loại'}</div>
                    <div className="acr-muted">{l.vendorName || '—'}</div>
                  </div>
                </div>
                <span className={`admin-status-badge badge-${STATUS_BADGE[l.status]} acr-self-start`}>
                  {STATUS_LABEL[l.status]}
                </span>
                {l.status === 'REJECTED' && l.rejectionReason && (
                  <div className="acr-reason">Lý do: {l.rejectionReason}</div>
                )}
              </div>

              {/* Giấy chứng nhận + đối chiếu */}
              <div className="acr-link__col">
                <span className="acr-col-label">Giấy chứng nhận</span>
                <div className="text-sm text-ink">
                  <span className="admin-badge badge-green font-bold text-xs">
                    {TYPE_LABEL[cert.certificationType] ?? cert.certificationType}
                  </span>{' '}
                  <strong>Số {cert.certificateCode}</strong>
                </div>
                <div className="acr-muted">
                  {cert.issuer || 'Không rõ đơn vị cấp'}
                  {certExpiry ? ` · HSD ${certExpiry}` : ''}
                </div>

                <div className={`acr-claim ${claimed ? '' : 'acr-claim--missing'}`}>
                  Nhà vườn khai sản phẩm này tương ứng với dòng{' '}
                  <strong>“{l.scopeItem || 'không rõ'}”</strong> trên giấy
                  {!claimed && ' (không còn trong danh sách của giấy)'}.
                </div>

                {scope.length > 0 && (
                  <div className="acr-scope">
                    <span className="acr-scope-label">Danh sách trên giấy</span>
                    <ul className="acr-scope-list">
                      {scope.map((item) => (
                        <li
                          key={item}
                          className={`acr-scope-chip ${sameItem(item, l.scopeItem) ? 'acr-scope-chip--hit' : ''}`}
                        >
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {cert.documentUrl && (
                  <button type="button" className="acr-doc-btn acr-doc-btn--inline" onClick={() => setPreviewLink(l)}>
                    <FileSearch size={15} /> Xem bản scan giấy chứng nhận
                  </button>
                )}

                {!certUsable && (
                  <div className="admin-cert-alert-pill warning">
                    <AlertTriangle size={13} />
                    <span>Giấy chứng nhận đang ở trạng thái “{cert.status}”, chưa thể xác minh cho sản phẩm</span>
                  </div>
                )}
              </div>

              {/* Hành động */}
              <div className="acr-link__actions">
                {l.status !== 'APPROVED' && (
                  <button
                    type="button"
                    className="admin-btn admin-btn-primary admin-btn-sm"
                    disabled={!certUsable}
                    title={!certUsable ? 'Giấy chứng nhận chưa được duyệt' : undefined}
                    onClick={() => setDecision({ link: l, mode: 'approve' })}
                  >
                    <CheckCircle2 size={14} /> Xác minh
                  </button>
                )}
                {l.status !== 'REJECTED' && (
                  <button
                    type="button"
                    className="admin-btn admin-btn-outline admin-btn-sm"
                    onClick={() => setDecision({ link: l, mode: 'reject' })}
                  >
                    {l.status === 'APPROVED' ? <RotateCcw size={14} /> : <XCircle size={14} />}
                    {l.status === 'APPROVED' ? 'Thu hồi' : 'Từ chối'}
                  </button>
                )}
                {l.reviewedAt && <span className="acr-muted">Duyệt lúc {formatDate(l.reviewedAt)}</span>}
              </div>
            </article>
          );
        })}
      </div>
    );
  };

  return (
    <div className="admin-section-container">
      <div className="admin-section-header">
        <div>
          <h1 className="admin-page-title">Xác Minh Chứng Nhận Sản Phẩm</h1>
          <p className="admin-page-desc">
            Bước 2: khi nhà vườn gắn chứng nhận vào sản phẩm, đối chiếu sản phẩm với dòng tương ứng trên giấy chứng nhận.
            Nhãn chứng nhận chỉ hiển thị cho người mua sau khi được xác minh.
          </p>
        </div>
      </div>

      <div className="admin-filter-bar acr-toolbar">
        <div className="admin-tabs-list">
          {(['PENDING', 'APPROVED', 'REJECTED', 'ALL'] as StatusFilter[]).map((s) => (
            <button
              key={s}
              type="button"
              className={`admin-tab-btn ${filterStatus === s ? 'is-active' : ''}`}
              onClick={() => setFilterStatus(s)}
            >
              {s === 'ALL' ? 'Tất cả' : STATUS_LABEL[s]}
              <span className="acr-tab-count">{counts[s]}</span>
            </button>
          ))}
        </div>
      </div>

      {renderBody()}

      {decision && (
        <AdminReviewDecisionModal
          mode={decision.mode}
          title={
            decision.mode === 'approve'
              ? 'Xác minh chứng nhận cho sản phẩm'
              : decision.link.status === 'APPROVED'
                ? 'Thu hồi xác minh'
                : 'Từ chối chứng nhận cho sản phẩm'
          }
          subject={
            <>
              <strong>{decision.link.productName}</strong> ({decision.link.vendorName})
              <br />
              {TYPE_LABEL[decision.link.certification.certificationType]} · Số{' '}
              {decision.link.certification.certificateCode}
              <br />
              Dòng trên giấy: “{decision.link.scopeItem || 'không rõ'}”
            </>
          }
          warning={
            decision.mode === 'approve'
              ? 'Sau khi xác minh, nhãn chứng nhận sẽ hiển thị trên trang sản phẩm và trang truy xuất nguồn gốc.'
              : decision.link.status === 'APPROVED'
                ? 'Thu hồi sẽ ẩn nhãn chứng nhận khỏi sản phẩm này ngay lập tức.'
                : undefined
          }
          presetReasons={decision.mode === 'reject' ? REJECT_PRESETS : undefined}
          onClose={() => setDecision(null)}
          onConfirm={async (reason) => {
            await onReview(decision.link.id, decision.mode === 'approve', reason);
            setDecision(null);
          }}
        />
      )}

      {previewLink && (
        <AdminDocumentPreviewModal
          url={previewLink.certification.documentUrl}
          title={`${TYPE_LABEL[previewLink.certification.certificationType] ?? previewLink.certification.certificationType} · Số ${previewLink.certification.certificateCode}`}
          subtitle={previewLink.vendorName || undefined}
          onClose={() => setPreviewLink(null)}
          aside={
            <LinkCompareAside
              link={previewLink}
              onDecide={(mode) => {
                setPreviewLink(null);
                setDecision({ link: previewLink, mode });
              }}
            />
          }
        />
      )}
    </div>
  );
};

/** Cột đối chiếu cạnh bản scan: sản phẩm cần xác minh + dòng vendor chọn trên giấy */
const LinkCompareAside: React.FC<{
  link: ProductCertLinkReviewItem;
  onDecide: (mode: 'approve' | 'reject') => void;
}> = ({ link, onDecide }) => {
  const cert = link.certification;
  const scope = cert.scopeItems ?? [];
  const certUsable = cert.status === 'APPROVED';

  return (
    <>
      <span className={`admin-status-badge badge-${STATUS_BADGE[link.status]} acr-self-start`}>
        {STATUS_LABEL[link.status]}
      </span>

      <div className="acr-product">
        {link.productImageUrl ? (
          <img className="acr-product__img" src={link.productImageUrl} alt="" />
        ) : (
          <span className="acr-product__img" aria-hidden="true">
            <ImageOff size={18} />
          </span>
        )}
        <div className="min-w-0">
          <div className="acr-product__name">{link.productName}</div>
          <div className="acr-muted">{link.categoryName || 'Chưa phân loại'}</div>
        </div>
      </div>

      <div className="acr-claim">
        Vendor chọn dòng <strong>“{link.scopeItem || 'không rõ'}”</strong> trên giấy cho sản phẩm này.
      </div>

      {scope.length > 0 && (
        <div className="acr-scope">
          <span className="acr-scope-label">Danh sách trên giấy</span>
          <ul className="acr-scope-list">
            {scope.map((item) => (
              <li key={item} className={`acr-scope-chip ${sameItem(item, link.scopeItem) ? 'acr-scope-chip--hit' : ''}`}>
                {item}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-xs text-muted">Kiểm tra dòng được đánh dấu có thực sự ghi trên bản scan và đúng với sản phẩm.</p>

      {link.status === 'PENDING' && (
        <div className="flex gap-2">
          <button
            type="button"
            className="admin-btn admin-btn-outline admin-btn-sm acr-btn"
            onClick={() => onDecide('reject')}
          >
            <XCircle size={14} /> Từ chối
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-primary admin-btn-sm acr-btn"
            disabled={!certUsable}
            title={!certUsable ? 'Giấy chứng nhận chưa được duyệt' : undefined}
            onClick={() => onDecide('approve')}
          >
            <CheckCircle2 size={14} /> Xác minh
          </button>
        </div>
      )}
    </>
  );
};
