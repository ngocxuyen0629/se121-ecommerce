import React, { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Phone,
  Building,
  Award,
  Eye,
  ExternalLink,
  Search,
} from 'lucide-react';
import type { VendorItem, VendorStatus, VendorCertificationItem } from '../../types/admin';

interface AdminVendorSectionProps {
  vendors: VendorItem[];
  certifications: VendorCertificationItem[];
  onUpdateVendorStatus: (vendorId: number, newStatus: VendorStatus, reason?: string) => void;
  selectedVendor: VendorItem | null;
  onSelectVendor: (vendor: VendorItem | null) => void;
}

export const AdminVendorSection: React.FC<AdminVendorSectionProps> = ({
  vendors,
  certifications,
  onUpdateVendorStatus,
  selectedVendor,
  onSelectVendor,
}) => {
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [searchFilter, setSearchFilter] = useState('');
  const [rejectionNote, setRejectionNote] = useState('');
  const [activeTabModal, setActiveTabModal] = useState<'info' | 'legal' | 'certs'>('info');

  const filteredVendors = vendors.filter((v) => {
    const matchesStatus = filterStatus === 'ALL' || v.status === filterStatus;
    const matchesSearch =
      v.name.toLowerCase().includes(searchFilter.toLowerCase()) ||
      v.representativeName.toLowerCase().includes(searchFilter.toLowerCase()) ||
      v.phoneNumber.includes(searchFilter) ||
      v.province.toLowerCase().includes(searchFilter.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const getStatusBadge = (status: VendorStatus) => {
    switch (status) {
      case 'PENDING_APPROVAL':
        return <span className="admin-status-badge badge-amber">Chờ Xét Duyệt</span>;
      case 'VERIFIED':
        return <span className="admin-status-badge badge-blue">Đã Xác Minh Pháp Lý</span>;
      case 'APPROVED':
        return <span className="admin-status-badge badge-green">Đã Phê Duyệt Sàn</span>;
      case 'REJECTED':
        return <span className="admin-status-badge badge-red">Đã Từ Chối</span>;
      default:
        return null;
    }
  };

  const getBusinessTypeLabel = (type: string) => {
    switch (type) {
      case 'INDIVIDUAL':
        return 'Hộ Nông Dân Cá Thể';
      case 'COOPERATIVE':
        return 'Hợp Tác Xã (HTX)';
      case 'ENTERPRISE':
        return 'Doanh Nghiệp / Trang Trại';
      default:
        return type;
    }
  };

  const vendorCerts = selectedVendor
    ? certifications.filter((c) => c.vendorId === selectedVendor.id)
    : [];

  const handleApprove = () => {
    if (!selectedVendor) return;
    onUpdateVendorStatus(selectedVendor.id, 'APPROVED');
    onSelectVendor(null);
  };

  const handleVerify = () => {
    if (!selectedVendor) return;
    onUpdateVendorStatus(selectedVendor.id, 'VERIFIED');
    onSelectVendor(null);
  };

  const handleReject = () => {
    if (!selectedVendor) return;
    if (!rejectionNote.trim()) {
      alert('Vui lòng nhập lý do từ chối để thông báo cho nông hộ!');
      return;
    }
    onUpdateVendorStatus(selectedVendor.id, 'REJECTED', rejectionNote);
    onSelectVendor(null);
    setRejectionNote('');
  };

  return (
    <div className="admin-section-container">
      {/* Header & Stats summary */}
      <div className="admin-section-header">
        <div>
          <h1 className="admin-page-title">Quản Lý & Xét Duyệt Đối Tác Nông Nghiệp</h1>
          <p className="admin-page-desc">
            Kiểm tra thông tin pháp nhân (CCCD, ĐKKD, Quyền sử dụng đất) và phê duyệt gian hàng cho Nông hộ / HTX.
          </p>
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="admin-filter-bar">
        <div className="admin-tabs-list">
          <button
            className={`admin-tab-btn ${filterStatus === 'ALL' ? 'is-active' : ''}`}
            onClick={() => setFilterStatus('ALL')}
          >
            Tất cả ({vendors.length})
          </button>
          <button
            className={`admin-tab-btn ${filterStatus === 'PENDING_APPROVAL' ? 'is-active' : ''}`}
            onClick={() => setFilterStatus('PENDING_APPROVAL')}
          >
            Chờ duyệt (
            {vendors.filter((v) => v.status === 'PENDING_APPROVAL').length}
            )
          </button>
          <button
            className={`admin-tab-btn ${filterStatus === 'VERIFIED' ? 'is-active' : ''}`}
            onClick={() => setFilterStatus('VERIFIED')}
          >
            Đã xác minh (
            {vendors.filter((v) => v.status === 'VERIFIED').length}
            )
          </button>
          <button
            className={`admin-tab-btn ${filterStatus === 'APPROVED' ? 'is-active' : ''}`}
            onClick={() => setFilterStatus('APPROVED')}
          >
            Đã kích hoạt sàn (
            {vendors.filter((v) => v.status === 'APPROVED').length}
            )
          </button>
          <button
            className={`admin-tab-btn ${filterStatus === 'REJECTED' ? 'is-active' : ''}`}
            onClick={() => setFilterStatus('REJECTED')}
          >
            Bị từ chối (
            {vendors.filter((v) => v.status === 'REJECTED').length}
            )
          </button>
        </div>

        <div className="admin-filter-search">
          <Search size={15} className="admin-filter-search-icon" />
          <input
            type="text"
            placeholder="Tìm theo tên cơ sở, đại diện, SĐT, tỉnh thành..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="admin-input-sm"
          />
        </div>
      </div>

      {/* Vendor Table */}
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
                      <img
                        src={vendor.avatarUrl}
                        alt={vendor.name}
                        className="admin-table-avatar"
                      />
                      <div>
                        <div className="font-semibold text-ink">{vendor.name}</div>
                        <div className="text-xs text-muted">ID: #{vendor.id} • {vendor.productsCount || 0} sản phẩm</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="font-medium text-ink">{vendor.representativeName}</div>
                    <div className="text-xs text-muted flex items-center gap-1">
                      <Phone size={12} /> {vendor.phoneNumber}
                    </div>
                  </td>
                  <td>
                    <span className="admin-tag-pill">
                      {getBusinessTypeLabel(vendor.businessType)}
                    </span>
                  </td>
                  <td>
                    <div className="text-sm font-medium text-ink">{vendor.province}</div>
                    <div className="text-xs text-muted">{vendor.district}</div>
                  </td>
                  <td>
                    <div className="text-xs font-mono text-muted">
                      {vendor.latitude.toFixed(4)}, {vendor.longitude.toFixed(4)}
                    </div>
                  </td>
                  <td>
                    <span className="admin-tag-pill bg-purple-50 text-purple-700 font-semibold">
                      <Award size={12} className="inline mr-1" />
                      {vendor.certificationsCount || 0} chứng chỉ
                    </span>
                  </td>
                  <td>{getStatusBadge(vendor.status)}</td>
                  <td>
                    <button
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
                    Không tìm thấy nông hộ nào phù hợp với điều kiện lọc.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL CHI TIẾT HỒ SƠ PHÁP LÝ & DUYỆT VENDOR */}
      {selectedVendor && (
        <div className="admin-modal-backdrop" onClick={() => onSelectVendor(null)}>
          <div
            className="admin-modal-dialog admin-modal-lg"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="admin-modal-header">
              <div className="flex items-center gap-3">
                <img
                  src={selectedVendor.avatarUrl}
                  alt={selectedVendor.name}
                  className="w-12 h-12 rounded-full object-cover border"
                />
                <div>
                  <h2 className="admin-modal-title">{selectedVendor.name}</h2>
                  <div className="flex items-center gap-2 mt-1">
                    {getStatusBadge(selectedVendor.status)}
                    <span className="text-xs text-muted">
                      Ngày nộp hồ sơ: {new Date(selectedVendor.createdAt).toLocaleDateString('vi-VN')}
                    </span>
                  </div>
                </div>
              </div>
              <button
                className="admin-modal-close"
                onClick={() => onSelectVendor(null)}
              >
                ✕
              </button>
            </div>

            {/* Modal Subtabs */}
            <div className="admin-modal-tabs">
              <button
                className={`admin-modal-tab-btn ${activeTabModal === 'info' ? 'is-active' : ''}`}
                onClick={() => setActiveTabModal('info')}
              >
                1. Thông Tin Cơ Sở & Đại Diện
              </button>
              <button
                className={`admin-modal-tab-btn ${activeTabModal === 'legal' ? 'is-active' : ''}`}
                onClick={() => setActiveTabModal('legal')}
              >
                2. Hồ Sơ Pháp Lý (CCCD, ĐKKD, Đất Đai)
              </button>
              <button
                className={`admin-modal-tab-btn ${activeTabModal === 'certs' ? 'is-active' : ''}`}
                onClick={() => setActiveTabModal('certs')}
              >
                3. Chứng Nhận Nông Nghiệp ({vendorCerts.length})
              </button>
            </div>

            {/* Modal Body */}
            <div className="admin-modal-body">
              {activeTabModal === 'info' && (
                <div className="space-y-4">
                  <div className="admin-info-grid">
                    <div className="admin-info-item">
                      <span className="admin-info-label">Người Đại Diện Pháp Luật</span>
                      <span className="admin-info-val">{selectedVendor.representativeName}</span>
                    </div>
                    <div className="admin-info-item">
                      <span className="admin-info-label">Số Điện Thoại Liên Hệ</span>
                      <span className="admin-info-val">{selectedVendor.phoneNumber}</span>
                    </div>
                    <div className="admin-info-item">
                      <span className="admin-info-label">Mô Hình Hoạt Động</span>
                      <span className="admin-info-val">{getBusinessTypeLabel(selectedVendor.businessType)}</span>
                    </div>
                    <div className="admin-info-item">
                      <span className="admin-info-label">Địa Chỉ Chi Tiết Vùng Canh Tác</span>
                      <span className="admin-info-val">{selectedVendor.address}</span>
                    </div>
                    <div className="admin-info-item">
                      <span className="admin-info-label">Tọa Độ GPS (Vĩ độ / Kinh độ)</span>
                      <span className="admin-info-val">
                        {selectedVendor.latitude}, {selectedVendor.longitude}
                        <a
                          href={`https://www.google.com/maps?q=${selectedVendor.latitude},${selectedVendor.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-leaf font-medium ml-2 inline-flex items-center"
                        >
                          Xem bản đồ <ExternalLink size={12} className="ml-1" />
                        </a>
                      </span>
                    </div>
                    <div className="admin-info-item col-span-2">
                      <span className="admin-info-label">Mô Tả Quy Mô & Năng Lực Sản Xuất</span>
                      <span className="admin-info-val">{selectedVendor.description}</span>
                    </div>
                  </div>
                </div>
              )}

              {activeTabModal === 'legal' && (
                <div className="admin-legal-docs-grid">
                  <div className="admin-doc-card">
                    <div className="admin-doc-header">
                      <span className="font-semibold text-sm">Giấy Đăng Ký Kinh Doanh / HTX</span>
                      <span className="text-xs text-muted">Bản scan PDF/Ảnh</span>
                    </div>
                    <div className="admin-doc-preview-wrapper">
                      <img
                        src={selectedVendor.businessLicenseUrl}
                        alt="Giấy phép kinh doanh"
                        className="admin-doc-img"
                      />
                    </div>
                  </div>

                  <div className="admin-doc-card">
                    <div className="admin-doc-header">
                      <span className="font-semibold text-sm">Căn Cước Công Dân (Mặt Trước)</span>
                      <span className="text-xs text-muted">Bản scan mặt trước</span>
                    </div>
                    <div className="admin-doc-preview-wrapper">
                      <img
                        src={selectedVendor.idCardFrontUrl}
                        alt="CCCD mặt trước"
                        className="admin-doc-img"
                      />
                    </div>
                  </div>

                  <div className="admin-doc-card">
                    <div className="admin-doc-header">
                      <span className="font-semibold text-sm">Căn Cước Công Dân (Mặt Sau)</span>
                      <span className="text-xs text-muted">Bản scan mặt sau</span>
                    </div>
                    <div className="admin-doc-preview-wrapper">
                      <img
                        src={selectedVendor.idCardBackUrl}
                        alt="CCCD mặt sau"
                        className="admin-doc-img"
                      />
                    </div>
                  </div>

                  <div className="admin-doc-card">
                    <div className="admin-doc-header">
                      <span className="font-semibold text-sm">Giấy QSD Đất / Hợp Đồng Liên Kết</span>
                      <span className="text-xs text-muted">Bản scan hợp đồng</span>
                    </div>
                    <div className="admin-doc-preview-wrapper">
                      <img
                        src={selectedVendor.landUseCertUrl}
                        alt="Quyền sử dụng đất"
                        className="admin-doc-img"
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeTabModal === 'certs' && (
                <div className="space-y-3">
                  {vendorCerts.map((c) => (
                    <div key={c.id} className="admin-cert-card-item">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="admin-badge badge-green font-bold">
                            {c.certificationType}
                          </span>
                          <span className="font-semibold text-ink">Số: {c.certificateCode}</span>
                        </div>
                        <span
                          className={`admin-status-badge badge-${
                            c.status === 'APPROVED' ? 'green' : c.status === 'PENDING' ? 'amber' : 'red'
                          }`}
                        >
                          {c.status === 'APPROVED' ? 'Đã duyệt' : c.status === 'PENDING' ? 'Chờ kiểm duyệt' : 'Từ chối'}
                        </span>
                      </div>
                      <div className="text-xs text-muted mt-2">
                        <div>Tổ chức cấp: <span className="font-medium text-ink">{c.issuer}</span></div>
                        <div>Hiệu lực: {c.issueDate} đến {c.expiryDate}</div>
                      </div>
                      {c.notes && (
                        <div className="text-xs text-amber-700 bg-amber-50 p-2 rounded mt-2">
                          {c.notes}
                        </div>
                      )}
                    </div>
                  ))}
                  {vendorCerts.length === 0 && (
                    <div className="text-center py-6 text-muted">
                      Chưa có chứng nhận nông nghiệp nào được tải lên cho cơ sở này.
                    </div>
                  )}
                </div>
              )}

              {/* Ghi chú từ chối (khi cần) */}
              <div className="admin-rejection-box mt-4">
                <label className="text-xs font-semibold text-ink block mb-1">
                  Ghi chú kiểm duyệt / Lý do nếu từ chối hồ sơ:
                </label>
                <textarea
                  className="admin-textarea"
                  rows={2}
                  placeholder="Ví dụ: Ảnh CCCD bị chói sáng, hoặc Giấy QSD đất hết hạn, đề nghị bổ sung..."
                  value={rejectionNote}
                  onChange={(e) => setRejectionNote(e.target.value)}
                />
              </div>
            </div>

            {/* Modal Actions */}
            <div className="admin-modal-footer">
              <button
                className="admin-btn admin-btn-outline"
                onClick={() => onSelectVendor(null)}
              >
                Đóng
              </button>

              <button
                className="admin-btn admin-btn-red"
                onClick={handleReject}
              >
                <XCircle size={16} className="mr-1" />
                Từ Chối Hồ Sơ (REJECTED)
              </button>

              <button
                className="admin-btn admin-btn-blue"
                onClick={handleVerify}
              >
                <Building size={16} className="mr-1" />
                Xác Minh Pháp Lý (VERIFIED)
              </button>

              <button
                className="admin-btn admin-btn-primary"
                onClick={handleApprove}
              >
                <CheckCircle2 size={16} className="mr-1" />
                Phê Duyệt Gian Hàng (APPROVED)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
