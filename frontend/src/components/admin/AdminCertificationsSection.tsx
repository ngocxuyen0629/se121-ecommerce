import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  XCircle,
  FileSearch,
  Calendar,
  AlertTriangle,
  Building2,
  RotateCcw,
} from 'lucide-react';
import type { VendorCertificationItem, CertStatus, CertificationType } from '../../types/admin';
import { AdminReviewDecisionModal } from './AdminReviewDecisionModal';
import { AdminDocumentPreviewModal } from './AdminDocumentPreviewModal';
import './AdminCertReview.css';

interface AdminCertificationsSectionProps {
  certifications: VendorCertificationItem[];
  loading?: boolean;
  error?: string | null;
  onReload?: () => void;
  /** Gọi API duyệt / từ chối; ném lỗi nếu thất bại */
  onReview: (id: number, approved: boolean, reason?: string) => Promise<void>;
}

type StatusFilter = 'ALL' | CertStatus;

const TYPE_LABEL: Record<CertificationType, string> = {
  VIETGAP: 'VietGAP',
  GLOBALGAP: 'GlobalGAP',
  OCOP: 'OCOP',
  ORGANIC: 'Hữu cơ',
};

const STATUS_LABEL: Record<CertStatus, string> = {
  PENDING: 'Chờ kiểm duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Bị từ chối',
  EXPIRED: 'Hết hạn',
};

const STATUS_BADGE: Record<CertStatus, string> = {
  PENDING: 'amber',
  APPROVED: 'green',
  REJECTED: 'red',
  EXPIRED: 'red',
};

const REJECT_PRESETS = [
  'Ảnh / bản scan bị mờ, không đọc được mã số',
  'Mã chứng nhận không khớp với tài liệu',
  'Danh sách sản phẩm khai không khớp với giấy chứng nhận',
  'Giấy chứng nhận đã hết hiệu lực',
];

const today = () => new Date().toISOString().slice(0, 10);

const formatDate = (iso?: string) => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('vi-VN');
};

const daysLeft = (iso?: string) =>
  iso ? Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000) : null;

/** Đã duyệt nhưng quá hạn → hiển thị Hết hạn */
const displayStatus = (c: VendorCertificationItem): CertStatus =>
  c.status === 'APPROVED' && c.expiryDate && c.expiryDate < today() ? 'EXPIRED' : c.status;

type Decision = { cert: VendorCertificationItem; mode: 'approve' | 'reject' } | null;

export const AdminCertificationsSection: React.FC<AdminCertificationsSectionProps> = ({
  certifications,
  loading,
  error,
  onReload,
  onReview,
}) => {
  const [filterType, setFilterType] = useState<'ALL' | CertificationType>('ALL');
  const [filterStatus, setFilterStatus] = useState<StatusFilter>('PENDING');
  const [decision, setDecision] = useState<Decision>(null);
  const [previewCert, setPreviewCert] = useState<VendorCertificationItem | null>(null);

  const counts = useMemo(() => {
    const c: Record<StatusFilter, number> = { ALL: certifications.length, PENDING: 0, APPROVED: 0, REJECTED: 0, EXPIRED: 0 };
    certifications.forEach((x) => (c[displayStatus(x)] += 1));
    return c;
  }, [certifications]);

  const filtered = certifications
    .filter((c) => filterType === 'ALL' || c.certificationType === filterType)
    .filter((c) => filterStatus === 'ALL' || displayStatus(c) === filterStatus)
    // Hàng đợi chờ duyệt: cũ nhất trước
    .sort((a, b) =>
      filterStatus === 'PENDING' ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt),
    );

  const renderBody = () => {
    if (loading) return <div className="acr-state">Đang tải danh sách chứng nhận...</div>;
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
          {filterStatus === 'PENDING' ? 'Không có chứng nhận nào đang chờ duyệt.' : 'Không có chứng nhận phù hợp bộ lọc.'}
        </div>
      );

    return (
      <div className="admin-certs-card-grid">
        {filtered.map((cert) => {
          const st = displayStatus(cert);
          const left = daysLeft(cert.expiryDate);
          const isExpiringSoon = st === 'APPROVED' && left !== null && left > 0 && left <= 30;
          const isExpired = left !== null && left <= 0;
          const scope = cert.scopeItems ?? [];

          return (
            <div key={cert.id} className="admin-cert-box">
              <div className="admin-cert-box-header">
                <div className="flex items-center gap-2">
                  <div className="admin-cert-icon">
                    <Award size={20} />
                  </div>
                  <div>
                    <span className="admin-badge badge-green font-bold text-xs">
                      {TYPE_LABEL[cert.certificationType] ?? cert.certificationType}
                    </span>
                    <h3 className="font-bold text-ink mt-1">Số: {cert.certificateCode}</h3>
                  </div>
                </div>
                <span className={`admin-status-badge badge-${STATUS_BADGE[st]}`}>{STATUS_LABEL[st]}</span>
              </div>

              <div className="admin-cert-box-body">
                <div className="admin-cert-meta-item">
                  <span className="text-muted text-xs">Đơn vị đăng ký:</span>
                  <span className="font-semibold text-ink text-sm flex items-center gap-1">
                    <Building2 size={13} className="text-leaf" />
                    {cert.vendorName}
                  </span>
                </div>

                <div className="admin-cert-meta-item">
                  <span className="text-muted text-xs">Tổ chức cấp:</span>
                  <span className="font-medium text-ink text-xs">{cert.issuer || '—'}</span>
                </div>

                <div className="admin-cert-meta-item">
                  <span className="text-muted text-xs">Thời hạn hiệu lực:</span>
                  <span className="font-mono text-xs text-ink flex items-center gap-1">
                    <Calendar size={12} />
                    {formatDate(cert.issueDate) || '?'} → {formatDate(cert.expiryDate) || 'Không thời hạn'}
                  </span>
                </div>

                <div className="acr-scope">
                  <span className="acr-scope-label">Sản phẩm vendor khai trên giấy ({scope.length})</span>
                  {scope.length > 0 ? (
                    <ul className="acr-scope-list">
                      {scope.map((item) => (
                        <li key={item} className="acr-scope-chip">
                          {item}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="text-xs text-muted">Chưa khai (chứng nhận do quản trị viên tạo)</span>
                  )}
                </div>

                {isExpiringSoon && (
                  <div className="admin-cert-alert-pill warning">
                    <AlertTriangle size={13} />
                    <span>Sắp hết hạn trong {left} ngày</span>
                  </div>
                )}
                {isExpired && (
                  <div className="admin-cert-alert-pill danger">
                    <AlertTriangle size={13} />
                    <span>Chứng chỉ đã hết hiệu lực</span>
                  </div>
                )}
                {st === 'REJECTED' && cert.rejectionReason && (
                  <div className="acr-reason">Lý do từ chối: {cert.rejectionReason}</div>
                )}

                {cert.documentUrl ? (
                  <button type="button" className="acr-doc-btn" onClick={() => setPreviewCert(cert)}>
                    <FileSearch size={15} />
                    Xem bản scan để đối chiếu
                  </button>
                ) : (
                  <span className="text-xs text-muted mt-2">Không có tài liệu đính kèm</span>
                )}
              </div>

              <div className="admin-cert-box-footer">
                {st === 'PENDING' && (
                  <>
                    <button
                      type="button"
                      className="admin-btn admin-btn-outline admin-btn-xs acr-btn"
                      onClick={() => setDecision({ cert, mode: 'reject' })}
                    >
                      <XCircle size={13} /> Từ chối
                    </button>
                    <button
                      type="button"
                      className="admin-btn admin-btn-primary admin-btn-xs acr-btn"
                      disabled={isExpired}
                      title={isExpired ? 'Chứng nhận đã hết hạn' : undefined}
                      onClick={() => setDecision({ cert, mode: 'approve' })}
                    >
                      <CheckCircle2 size={13} /> Phê duyệt
                    </button>
                  </>
                )}
                {st === 'APPROVED' && (
                  <button
                    type="button"
                    className="admin-btn admin-btn-outline admin-btn-xs acr-btn"
                    onClick={() => setDecision({ cert, mode: 'reject' })}
                  >
                    <RotateCcw size={13} /> Hủy duyệt
                  </button>
                )}
                {st === 'REJECTED' && !isExpired && (
                  <button
                    type="button"
                    className="admin-btn admin-btn-outline admin-btn-xs acr-btn"
                    onClick={() => setDecision({ cert, mode: 'approve' })}
                  >
                    <CheckCircle2 size={13} /> Phê duyệt lại
                  </button>
                )}
                {st === 'EXPIRED' && <span className="text-xs text-muted">Nhà vườn cần nộp chứng nhận gia hạn</span>}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="admin-section-container">
      <div className="admin-section-header">
        <div>
          <h1 className="admin-page-title">Kiểm Duyệt Chứng Nhận Tiêu Chuẩn Nông Nghiệp</h1>
          <p className="admin-page-desc">
            Bước 1: xác minh giấy chứng nhận VietGAP, GlobalGAP, OCOP, hữu cơ và danh sách sản phẩm nhà vườn khai có ghi
            trên giấy. Chỉ chứng nhận đã duyệt mới được nhà vườn gắn vào sản phẩm.
          </p>
        </div>
      </div>

      <div className="admin-filter-bar acr-toolbar">
        <div className="admin-tabs-list">
          {(['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED', 'ALL'] as StatusFilter[]).map((s) => (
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
        <select
          className="admin-input-sm"
          value={filterType}
          onChange={(e) => setFilterType(e.target.value as 'ALL' | CertificationType)}
          aria-label="Lọc theo loại chứng nhận"
        >
          <option value="ALL">Tất cả tiêu chuẩn</option>
          {(Object.keys(TYPE_LABEL) as CertificationType[]).map((t) => (
            <option key={t} value={t}>
              {TYPE_LABEL[t]}
            </option>
          ))}
        </select>
      </div>

      {renderBody()}

      {decision && (
        <AdminReviewDecisionModal
          mode={decision.mode}
          title={
            decision.mode === 'approve'
              ? 'Phê duyệt chứng nhận'
              : decision.cert.status === 'APPROVED'
                ? 'Hủy duyệt chứng nhận'
                : 'Từ chối chứng nhận'
          }
          subject={
            <>
              <strong>{TYPE_LABEL[decision.cert.certificationType]}</strong> · Số {decision.cert.certificateCode}
              <br />
              {decision.cert.vendorName}
              {(decision.cert.scopeItems?.length ?? 0) > 0 && (
                <>
                  <br />
                  Sản phẩm khai: {decision.cert.scopeItems!.join(', ')}
                </>
              )}
            </>
          }
          warning={
            decision.mode === 'approve'
              ? 'Hãy chắc chắn đã mở bản scan và mọi sản phẩm vendor khai đều có ghi trên giấy chứng nhận.'
              : decision.cert.status === 'APPROVED'
                ? 'Hủy duyệt sẽ ẩn chứng nhận này khỏi mọi sản phẩm đang gắn nó.'
                : undefined
          }
          presetReasons={decision.mode === 'reject' ? REJECT_PRESETS : undefined}
          onClose={() => setDecision(null)}
          onConfirm={async (reason) => {
            await onReview(decision.cert.id, decision.mode === 'approve', reason);
            setDecision(null);
          }}
        />
      )}

      {previewCert && (
        <AdminDocumentPreviewModal
          url={previewCert.documentUrl}
          title={`${TYPE_LABEL[previewCert.certificationType] ?? previewCert.certificationType} · Số ${previewCert.certificateCode}`}
          subtitle={previewCert.vendorName}
          onClose={() => setPreviewCert(null)}
          aside={<CertCompareAside cert={previewCert} onDecide={(mode) => {
            setPreviewCert(null);
            setDecision({ cert: previewCert, mode });
          }} />}
        />
      )}
    </div>
  );
};

/** Cột đối chiếu cạnh bản scan: thông tin vendor khai + thao tác duyệt nhanh khi đang chờ */
const CertCompareAside: React.FC<{
  cert: VendorCertificationItem;
  onDecide: (mode: 'approve' | 'reject') => void;
}> = ({ cert, onDecide }) => {
  const st = displayStatus(cert);
  const scope = cert.scopeItems ?? [];
  const left = daysLeft(cert.expiryDate);
  const isExpired = left !== null && left <= 0;

  return (
    <>
      <span className={`admin-status-badge badge-${STATUS_BADGE[st]} acr-self-start`}>{STATUS_LABEL[st]}</span>

      <div className="admin-cert-meta-item">
        <span className="text-muted text-xs">Mã chứng nhận vendor khai:</span>
        <span className="font-bold text-ink">{cert.certificateCode}</span>
      </div>
      <div className="admin-cert-meta-item">
        <span className="text-muted text-xs">Tổ chức cấp:</span>
        <span className="font-medium text-ink">{cert.issuer || '—'}</span>
      </div>
      <div className="admin-cert-meta-item">
        <span className="text-muted text-xs">Thời hạn hiệu lực:</span>
        <span className="font-mono text-xs text-ink">
          {formatDate(cert.issueDate) || '?'} → {formatDate(cert.expiryDate) || 'Không thời hạn'}
        </span>
      </div>

      <div className="acr-scope">
        <span className="acr-scope-label">Sản phẩm vendor khai trên giấy ({scope.length})</span>
        {scope.length > 0 ? (
          <ul className="acr-scope-list">
            {scope.map((item) => (
              <li key={item} className="acr-scope-chip">
                {item}
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-xs text-muted">Chưa khai (chứng nhận do quản trị viên tạo)</span>
        )}
      </div>

      <p className="text-xs text-muted">
        Đối chiếu mã số, đơn vị cấp, thời hạn và từng sản phẩm ở trên với nội dung trên bản scan.
      </p>

      {st === 'PENDING' && (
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
            disabled={isExpired}
            title={isExpired ? 'Chứng nhận đã hết hạn' : undefined}
            onClick={() => onDecide('approve')}
          >
            <CheckCircle2 size={14} /> Phê duyệt
          </button>
        </div>
      )}
    </>
  );
};
