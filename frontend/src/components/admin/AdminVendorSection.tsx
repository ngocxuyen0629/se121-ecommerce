import React, { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Phone,
  Mail,
  Award,
  Eye,
  ExternalLink,
  Search,
  Lock,
  Unlock,
  FileText,
  RefreshCw,
} from 'lucide-react';
import type {
  VendorItem,
  VendorStatus,
  VendorAdminAction,
  VendorCertificationItem,
} from '../../types/admin';
import { adminService } from '../../services/adminService';
import { VendorAvatar } from './VendorAvatar';
import { AdminDocumentPreviewModal } from './AdminDocumentPreviewModal';
import { getBusinessTypeLabel } from './vendorLabels';
import './AdminCertReview.css';

interface AdminVendorSectionProps {
  vendors: VendorItem[];
  loading?: boolean;
  error?: string | null;
  onReload?: () => void;
  certifications: VendorCertificationItem[];
  /** Gọi API; lỗi được ném ra để hộp thoại hiển thị */
  onUpdateVendorStatus: (vendorId: number, action: VendorAdminAction, reason?: string) => Promise<void>;
  selectedVendor: VendorItem | null;
  onSelectVendor: (vendor: VendorItem | null) => void;
}

type FilterKey = 'ALL' | VendorStatus;

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'PENDING_APPROVAL', label: 'Chờ duyệt' },
  { key: 'APPROVED', label: 'Đang hoạt động' },
  { key: 'LOCKED', label: 'Đã khóa' },
  { key: 'REJECTED', label: 'Bị từ chối' },
];

const getVendorStatusBadge = (status: VendorStatus) => {
  switch (status) {
    case 'PENDING_APPROVAL':
      return <span className="admin-status-badge badge-amber">Chờ Xét Duyệt</span>;
    case 'APPROVED':
      return <span className="admin-status-badge badge-green">Đang Hoạt Động</span>;
    case 'LOCKED':
      return <span className="admin-status-badge badge-slate">Đã Khóa</span>;
    case 'REJECTED':
      return <span className="admin-status-badge badge-red">Đã Từ Chối</span>;
    default:
      return null;
  }
};

const isPdf = (url: string) => /\.pdf($|[?#])/i.test(url);

const fullAddress = (v: VendorItem) =>
  [v.address, v.ward, v.district, v.province].filter((p) => p && p.trim()).join(', ');

const hasCoords = (v: VendorItem) => v.latitude !== null && v.longitude !== null;

/** Gian hàng đã khóa mà vẫn còn đơn đang xử lý: admin phải xử lý thay ở tab Đơn hàng */
const lockedWithOpenOrders = (v: VendorItem) => v.status === 'LOCKED' && (v.openOrderCount ?? 0) > 0;

/** Một tài liệu pháp lý: ảnh xem trước, PDF hiện biểu tượng; bấm để mở popup xem */
const LegalDoc: React.FC<{ title: string; hint: string; url: string | null; onOpen: () => void }> = ({
  title,
  hint,
  url,
  onOpen,
}) => (
  <div className="admin-doc-card">
    <div className="admin-doc-header">
      <span className="font-semibold text-sm">{title}</span>
      <span className="text-xs text-muted">{hint}</span>
    </div>
    <div className="admin-doc-preview-wrapper">
      {!url ? (
        <div className="admin-doc-empty">Nhà vườn chưa nộp tài liệu này</div>
      ) : isPdf(url) ? (
        <button type="button" className="admin-doc-empty admin-doc-link admin-doc-open" onClick={onOpen}>
          <FileText size={28} />
          <span>Tệp PDF — bấm để xem</span>
        </button>
      ) : (
        <button type="button" className="admin-doc-open" onClick={onOpen} title="Xem tài liệu">
          <img src={url} alt={title} className="admin-doc-img" />
        </button>
      )}
    </div>
  </div>
);

export const AdminVendorSection: React.FC<AdminVendorSectionProps> = ({
  vendors,
  loading,
  error,
  onReload,
  certifications,
  onUpdateVendorStatus,
  selectedVendor,
  onSelectVendor,
}) => {
  const [filterStatus, setFilterStatus] = useState<FilterKey>('ALL');
  const [searchFilter, setSearchFilter] = useState('');

  const keyword = searchFilter.trim().toLowerCase();
  const filteredVendors = vendors.filter((v) => {
    const matchesStatus = filterStatus === 'ALL' || v.status === filterStatus;
    const matchesSearch =
      !keyword ||
      [v.name, v.representativeName, v.phoneNumber, v.email, v.province]
        .some((field) => field.toLowerCase().includes(keyword));
    return matchesStatus && matchesSearch;
  });

  const countBy = (key: FilterKey) =>
    key === 'ALL' ? vendors.length : vendors.filter((v) => v.status === key).length;

  const certCountOf = (vendorId: number) => certifications.filter((c) => c.vendorId === vendorId).length;

  return (
    <div className="admin-section-container">
      {/* Header */}
      <div className="admin-section-header">
        <div>
          <h1 className="admin-page-title">Quản Lý & Xét Duyệt Đối Tác Nông Nghiệp</h1>
          <p className="admin-page-desc">
            Kiểm tra thông tin pháp nhân (CCCD, ĐKKD, Quyền sử dụng đất) và phê duyệt gian hàng cho Nông hộ / HTX.
          </p>
        </div>
        {onReload && (
          <button
            type="button"
            className="admin-btn admin-btn-outline admin-btn-sm"
            onClick={onReload}
            disabled={loading}
          >
            <RefreshCw size={14} className="mr-1" />
            Tải lại
          </button>
        )}
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="admin-filter-bar">
        <div className="admin-tabs-list">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              className={`admin-tab-btn ${filterStatus === f.key ? 'is-active' : ''}`}
              onClick={() => setFilterStatus(f.key)}
            >
              {f.label} ({countBy(f.key)})
            </button>
          ))}
        </div>

        <div className="admin-filter-search">
          <Search size={15} className="admin-filter-search-icon" />
          <input
            type="text"
            placeholder="Tìm theo tên cơ sở, đại diện, SĐT, email, tỉnh thành..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="admin-input-sm"
          />
        </div>
      </div>

      {/* Vendor Table */}
      {loading ? (
        <div className="acr-state">Đang tải danh sách nhà vườn...</div>
      ) : error ? (
        <div className="acr-state acr-state--error">
          {error}
          {onReload && (
            <div className="mt-3">
              <button type="button" className="admin-btn admin-btn-outline admin-btn-sm" onClick={onReload}>
                Thử lại
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="admin-card">
          <div className="admin-table-responsive">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Cơ Sở / Nông Hộ</th>
                  <th>Người Đại Diện & SĐT</th>
                  <th>Loại Hình</th>
                  <th>Khu Vực Sản Xuất</th>
                  <th>Tọa Độ GPS</th>
                  <th>Chứng Nhận</th>
                  <th>Trạng Thái</th>
                  <th>Thao Tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredVendors.map((vendor) => (
                  <tr key={vendor.id} className="hover:bg-sand-light">
                    <td>
                      <div className="flex items-center gap-3">
                        <VendorAvatar vendor={vendor} className="admin-table-avatar" />
                        <div>
                          <div className="font-semibold text-ink">{vendor.name}</div>
                          <div className="text-xs text-muted">
                            ID: #{vendor.id}
                            {vendor.createdAt &&
                              ` • Nộp ${new Date(vendor.createdAt).toLocaleDateString('vi-VN')}`}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="font-medium text-ink">{vendor.representativeName || '—'}</div>
                      <div className="text-xs text-muted flex items-center gap-1">
                        <Phone size={12} /> {vendor.phoneNumber || '—'}
                      </div>
                    </td>
                    <td>
                      <span className="admin-tag-pill">{getBusinessTypeLabel(vendor.businessType)}</span>
                    </td>
                    <td>
                      <div className="text-sm font-medium text-ink">{vendor.province || '—'}</div>
                      <div className="text-xs text-muted">{vendor.district}</div>
                    </td>
                    <td>
                      <div className="text-xs font-mono text-muted">
                        {hasCoords(vendor)
                          ? `${vendor.latitude!.toFixed(4)}, ${vendor.longitude!.toFixed(4)}`
                          : 'Chưa khai báo'}
                      </div>
                    </td>
                    <td>
                      <span className="admin-tag-pill bg-purple-50 text-purple-700 font-semibold">
                        <Award size={12} className="inline mr-1" />
                        {certCountOf(vendor.id)} chứng chỉ
                      </span>
                    </td>
                    <td>
                      {getVendorStatusBadge(vendor.status)}
                      {lockedWithOpenOrders(vendor) && (
                        <div className="text-xs text-red-600 font-medium mt-1">
                          {vendor.openOrderCount} đơn đang xử lý
                        </div>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="admin-btn admin-btn-outline admin-btn-xs"
                        onClick={() => onSelectVendor(vendor)}
                      >
                        <Eye size={13} className="mr-1" />
                        Chi tiết hồ sơ
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredVendors.length === 0 && (
                  <tr>
                    <td colSpan={8} className="text-center py-8 text-muted">
                      {vendors.length === 0
                        ? 'Chưa có nhà vườn nào đăng ký mở gian hàng.'
                        : 'Không tìm thấy nông hộ nào phù hợp với điều kiện lọc.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* key theo id: đổi hồ sơ khác thì ghi chú / lỗi của hộp thoại được làm mới */}
      {selectedVendor && (
        <VendorDetailModal
          key={selectedVendor.id}
          vendor={selectedVendor}
          certifications={certifications.filter((c) => c.vendorId === selectedVendor.id)}
          onUpdateVendorStatus={onUpdateVendorStatus}
          onClose={() => onSelectVendor(null)}
        />
      )}
    </div>
  );
};

interface VendorDetailModalProps {
  vendor: VendorItem;
  certifications: VendorCertificationItem[];
  onUpdateVendorStatus: AdminVendorSectionProps['onUpdateVendorStatus'];
  onClose: () => void;
}

const VendorDetailModal: React.FC<VendorDetailModalProps> = ({
  vendor,
  certifications,
  onUpdateVendorStatus,
  onClose,
}) => {
  const [activeTabModal, setActiveTabModal] = useState<'info' | 'legal' | 'certs'>('info');
  const [rejectionNote, setRejectionNote] = useState('');
  const [submitting, setSubmitting] = useState<VendorAdminAction | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{ title: string; url: string } | null>(null);

  const run = async (action: VendorAdminAction, reason?: string) => {
    setSubmitting(action);
    setActionError(null);
    try {
      await onUpdateVendorStatus(vendor.id, action, reason);
      onClose();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Không thể cập nhật trạng thái nhà vườn');
    } finally {
      setSubmitting(null);
    }
  };

  const handleReject = () => {
    const reason = rejectionNote.trim();
    if (!reason) {
      setActionError('Vui lòng nhập lý do từ chối để thông báo cho nông hộ.');
      return;
    }
    void run('reject', reason);
  };

  const handleLock = async () => {
    // Lấy lại số đơn đang xử lý mới nhất trước khi xác nhận; lỗi thì dùng số trong danh sách
    setSubmitting('lock');
    setActionError(null);
    let openOrders = vendor.openOrderCount ?? 0;
    try {
      openOrders = (await adminService.getVendor(vendor.id)).openOrderCount ?? openOrders;
    } catch {
      // bỏ qua, vẫn cho khóa
    }
    setSubmitting(null);

    const warning =
      openOrders > 0
        ? `\n\nGian hàng này còn ${openOrders} đơn đang xử lý. Sau khi khóa, nhà vườn không thể xử lý tiếp; bạn cần xử lý các đơn này ở tab Đơn hàng.`
        : '';
    if (
      window.confirm(
        `Khóa gian hàng "${vendor.name}"? Nhà vườn sẽ không thể bán hàng cho tới khi được mở khóa.${warning}`,
      )
    ) {
      void run('lock');
    }
  };

  const busy = submitting !== null;
  const address = fullAddress(vendor);

  return (
    <div className="admin-modal-backdrop" onClick={busy ? undefined : onClose}>
      <div className="admin-modal-dialog admin-modal-lg" onClick={(e) => e.stopPropagation()}>
        {/* Modal Header */}
        <div className="admin-modal-header">
          <div className="flex items-center gap-3">
            <VendorAvatar vendor={vendor} className="w-12 h-12 rounded-full object-cover border" />
            <div>
              <h2 className="admin-modal-title">{vendor.name}</h2>
              <div className="flex items-center gap-2 mt-1">
                {getVendorStatusBadge(vendor.status)}
                {vendor.createdAt && (
                  <span className="text-xs text-muted">
                    Ngày nộp hồ sơ: {new Date(vendor.createdAt).toLocaleDateString('vi-VN')}
                  </span>
                )}
              </div>
            </div>
          </div>
          <button type="button" className="admin-modal-close" onClick={onClose} disabled={busy}>
            ✕
          </button>
        </div>

        {/* Modal Subtabs */}
        <div className="admin-modal-tabs">
          <button
            type="button"
            className={`admin-modal-tab-btn ${activeTabModal === 'info' ? 'is-active' : ''}`}
            onClick={() => setActiveTabModal('info')}
          >
            1. Thông Tin Cơ Sở & Đại Diện
          </button>
          <button
            type="button"
            className={`admin-modal-tab-btn ${activeTabModal === 'legal' ? 'is-active' : ''}`}
            onClick={() => setActiveTabModal('legal')}
          >
            2. Hồ Sơ Pháp Lý (CCCD, ĐKKD, Đất Đai)
          </button>
          <button
            type="button"
            className={`admin-modal-tab-btn ${activeTabModal === 'certs' ? 'is-active' : ''}`}
            onClick={() => setActiveTabModal('certs')}
          >
            3. Chứng Nhận Nông Nghiệp ({certifications.length})
          </button>
        </div>

        {/* Modal Body */}
        <div className="admin-modal-body">
          {vendor.status === 'REJECTED' && vendor.rejectionReason && (
            <div className="admin-vendor-note admin-vendor-note--red mb-4">
              <strong>Lý do từ chối lần trước:</strong> {vendor.rejectionReason}
            </div>
          )}

          {activeTabModal === 'info' && (
            <div className="space-y-4">
              <div className="admin-info-grid">
                <div className="admin-info-item">
                  <span className="admin-info-label">Người Đại Diện Pháp Luật</span>
                  <span className="admin-info-val">{vendor.representativeName || '—'}</span>
                </div>
                <div className="admin-info-item">
                  <span className="admin-info-label">Số Điện Thoại Liên Hệ</span>
                  <span className="admin-info-val">{vendor.phoneNumber || '—'}</span>
                </div>
                <div className="admin-info-item">
                  <span className="admin-info-label">Email Tài Khoản</span>
                  <span className="admin-info-val inline-flex items-center gap-1">
                    <Mail size={13} /> {vendor.email || '—'}
                  </span>
                </div>
                <div className="admin-info-item">
                  <span className="admin-info-label">Mô Hình Hoạt Động</span>
                  <span className="admin-info-val">{getBusinessTypeLabel(vendor.businessType)}</span>
                </div>
                <div className="admin-info-item">
                  <span className="admin-info-label">Địa Chỉ Chi Tiết Vùng Canh Tác</span>
                  <span className="admin-info-val">{address || '—'}</span>
                </div>
                <div className="admin-info-item">
                  <span className="admin-info-label">Tọa Độ GPS (Vĩ độ / Kinh độ)</span>
                  <span className="admin-info-val">
                    {hasCoords(vendor) ? (
                      <>
                        {vendor.latitude}, {vendor.longitude}
                        <a
                          href={`https://www.google.com/maps?q=${vendor.latitude},${vendor.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-leaf font-medium ml-2 inline-flex items-center"
                        >
                          Xem bản đồ <ExternalLink size={12} className="ml-1" />
                        </a>
                      </>
                    ) : (
                      'Chưa khai báo'
                    )}
                  </span>
                </div>
                <div className="admin-info-item col-span-2">
                  <span className="admin-info-label">Mô Tả Quy Mô & Năng Lực Sản Xuất</span>
                  <span className="admin-info-val">{vendor.description || '—'}</span>
                </div>
              </div>
            </div>
          )}

          {activeTabModal === 'legal' && (
            <div className="admin-legal-docs-grid">
              <LegalDoc
                title="Giấy Đăng Ký Kinh Doanh / HTX"
                hint="Bản scan PDF/Ảnh"
                url={vendor.businessLicenseUrl}
                onOpen={() => vendor.businessLicenseUrl && setPreviewDoc({ title: 'Giấy Đăng Ký Kinh Doanh / HTX', url: vendor.businessLicenseUrl })}
              />
              <LegalDoc
                title="Căn Cước Công Dân (Mặt Trước)"
                hint="Bản scan mặt trước"
                url={vendor.idCardFrontUrl}
                onOpen={() => vendor.idCardFrontUrl && setPreviewDoc({ title: 'Căn Cước Công Dân (Mặt Trước)', url: vendor.idCardFrontUrl })}
              />
              <LegalDoc
                title="Căn Cước Công Dân (Mặt Sau)"
                hint="Bản scan mặt sau"
                url={vendor.idCardBackUrl}
                onOpen={() => vendor.idCardBackUrl && setPreviewDoc({ title: 'Căn Cước Công Dân (Mặt Sau)', url: vendor.idCardBackUrl })}
              />
              <LegalDoc
                title="Giấy QSD Đất / Hợp Đồng Liên Kết"
                hint="Bản scan hợp đồng"
                url={vendor.landUseCertUrl}
                onOpen={() => vendor.landUseCertUrl && setPreviewDoc({ title: 'Giấy QSD Đất / Hợp Đồng Liên Kết', url: vendor.landUseCertUrl })}
              />
            </div>
          )}

          {activeTabModal === 'certs' && (
            <div className="space-y-3">
              {certifications.map((c) => (
                <div key={c.id} className="admin-cert-card-item">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="admin-badge badge-green font-bold">{c.certificationType}</span>
                      <span className="font-semibold text-ink">Số: {c.certificateCode}</span>
                    </div>
                    <span
                      className={`admin-status-badge badge-${
                        c.status === 'APPROVED' ? 'green' : c.status === 'PENDING' ? 'amber' : 'red'
                      }`}
                    >
                      {c.status === 'APPROVED'
                        ? 'Đã duyệt'
                        : c.status === 'PENDING'
                          ? 'Chờ kiểm duyệt'
                          : c.status === 'EXPIRED'
                            ? 'Hết hạn'
                            : 'Từ chối'}
                    </span>
                  </div>
                  <div className="text-xs text-muted mt-2">
                    <div>
                      Tổ chức cấp: <span className="font-medium text-ink">{c.issuer || '—'}</span>
                    </div>
                    <div>
                      Hiệu lực: {c.issueDate || '—'} đến {c.expiryDate || '—'}
                    </div>
                  </div>
                </div>
              ))}
              {certifications.length === 0 && (
                <div className="text-center py-6 text-muted">
                  Chưa có chứng nhận nông nghiệp nào được tải lên cho cơ sở này.
                </div>
              )}
            </div>
          )}

          {/* Lý do từ chối: chỉ khi hồ sơ đang chờ duyệt */}
          {vendor.status === 'PENDING_APPROVAL' && (
            <div className="admin-rejection-box mt-4">
              <label className="text-xs font-semibold text-ink block mb-1" htmlFor="vendor-reject-reason">
                Lý do nếu từ chối hồ sơ (gửi cho nông hộ):
              </label>
              <textarea
                id="vendor-reject-reason"
                className="admin-textarea"
                rows={2}
                placeholder="Ví dụ: Ảnh CCCD bị chói sáng, hoặc Giấy QSD đất hết hạn, đề nghị bổ sung..."
                value={rejectionNote}
                onChange={(e) => setRejectionNote(e.target.value)}
                disabled={busy}
              />
            </div>
          )}

          {vendor.status === 'REJECTED' && (
            <div className="admin-vendor-note mt-4">
              Hồ sơ đã bị từ chối. Nhà vườn cần cập nhật và nộp lại hồ sơ để được xét duyệt tiếp.
            </div>
          )}

          {lockedWithOpenOrders(vendor) && (
            <div className="admin-vendor-note admin-vendor-note--red mt-4">
              Gian hàng đã khóa nhưng còn <strong>{vendor.openOrderCount}</strong> đơn đang xử lý. Nhà vườn không thể
              xử lý tiếp; bạn cần xử lý các đơn này ở tab Đơn hàng.
            </div>
          )}

          {actionError && (
            <div className="admin-vendor-note admin-vendor-note--red mt-4" role="alert">
              {actionError}
            </div>
          )}
        </div>

        {/* Modal Actions: chỉ hiện thao tác backend cho phép với trạng thái hiện tại */}
        <div className="admin-modal-footer">
          <button type="button" className="admin-btn admin-btn-outline" onClick={onClose} disabled={busy}>
            Đóng
          </button>

          {vendor.status === 'PENDING_APPROVAL' && (
            <>
              <button type="button" className="admin-btn admin-btn-red" onClick={handleReject} disabled={busy}>
                <XCircle size={16} className="mr-1" />
                {submitting === 'reject' ? 'Đang từ chối...' : 'Từ Chối Hồ Sơ'}
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-primary"
                onClick={() => void run('approve')}
                disabled={busy}
              >
                <CheckCircle2 size={16} className="mr-1" />
                {submitting === 'approve' ? 'Đang phê duyệt...' : 'Phê Duyệt Gian Hàng'}
              </button>
            </>
          )}

          {vendor.status === 'APPROVED' && (
            <button type="button" className="admin-btn admin-btn-red" onClick={() => void handleLock()} disabled={busy}>
              <Lock size={16} className="mr-1" />
              {submitting === 'lock' ? 'Đang khóa...' : 'Khóa Gian Hàng'}
            </button>
          )}

          {vendor.status === 'LOCKED' && (
            <button
              type="button"
              className="admin-btn admin-btn-primary"
              onClick={() => void run('unlock')}
              disabled={busy}
            >
              <Unlock size={16} className="mr-1" />
              {submitting === 'unlock' ? 'Đang mở khóa...' : 'Mở Khóa Gian Hàng'}
            </button>
          )}
        </div>
      </div>

      {previewDoc && (
        <AdminDocumentPreviewModal
          url={previewDoc.url}
          title={previewDoc.title}
          subtitle={`${vendor.name} · Đại diện: ${vendor.representativeName || '—'}`}
          onClose={() => setPreviewDoc(null)}
        />
      )}
    </div>
  );
};
