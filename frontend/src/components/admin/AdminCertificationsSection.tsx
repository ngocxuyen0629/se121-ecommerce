import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  XCircle,
  FileCheck,
  Calendar,
  AlertTriangle,
  Building2,
} from 'lucide-react';
import type { VendorCertificationItem, CertStatus } from '../../types/admin';

interface AdminCertificationsSectionProps {
  certifications: VendorCertificationItem[];
  onUpdateCertStatus: (id: number, newStatus: CertStatus) => void;
}

export const AdminCertificationsSection: React.FC<AdminCertificationsSectionProps> = ({
  certifications,
  onUpdateCertStatus,
}) => {
  const [filterType, setFilterType] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');

  const filtered = certifications.filter((c) => {
    const matchesType = filterType === 'ALL' || c.certificationType === filterType;
    const matchesStatus = filterStatus === 'ALL' || c.status === filterStatus;
    return matchesType && matchesStatus;
  });

  const getDaysLeft = (expiryDateStr: string) => {
    const exp = new Date(expiryDateStr);
    const now = new Date();
    const diffTime = exp.getTime() - now.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  return (
    <div className="admin-section-container">
      <div className="admin-section-header">
        <div>
          <h1 className="admin-page-title">Kiểm Duyệt Chứng Nhận Tiêu Chuẩn Nông Nghiệp</h1>
          <p className="admin-page-desc">
            Xác minh chứng chỉ VietGAP, GlobalGAP, OCOP, Organic tải lên từ Nông hộ & Trang trại trước khi hiển thị huy hiệu xanh.
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="admin-filter-bar">
        <div className="admin-tabs-list">
          {['ALL', 'VIETGAP', 'GLOBALGAP', 'OCOP', 'ORGANIC'].map((type) => (
            <button
              key={type}
              className={`admin-tab-btn ${filterType === type ? 'is-active' : ''}`}
              onClick={() => setFilterType(type)}
            >
              {type === 'ALL' ? 'Tất cả tiêu chuẩn' : type}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <select
            className="admin-input-sm"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="PENDING">Chờ duyệt</option>
            <option value="APPROVED">Đã phê duyệt</option>
            <option value="REJECTED">Từ chối</option>
          </select>
        </div>
      </div>

      {/* Certifications Grid */}
      <div className="admin-certs-card-grid">
        {filtered.map((cert) => {
          const daysLeft = getDaysLeft(cert.expiryDate);
          const isExpiringSoon = daysLeft > 0 && daysLeft <= 30;
          const isExpired = daysLeft <= 0;

          return (
            <div key={cert.id} className="admin-cert-box">
              <div className="admin-cert-box-header">
                <div className="flex items-center gap-2">
                  <div className="admin-cert-icon">
                    <Award size={20} />
                  </div>
                  <div>
                    <span className="admin-badge badge-green font-bold text-xs">
                      {cert.certificationType}
                    </span>
                    <h3 className="font-bold text-ink mt-1">Số: {cert.certificateCode}</h3>
                  </div>
                </div>

                <span
                  className={`admin-status-badge badge-${
                    cert.status === 'APPROVED'
                      ? 'green'
                      : cert.status === 'PENDING'
                      ? 'amber'
                      : 'red'
                  }`}
                >
                  {cert.status === 'APPROVED' && 'Đã duyệt'}
                  {cert.status === 'PENDING' && 'Chờ kiểm duyệt'}
                  {cert.status === 'REJECTED' && 'Bị từ chối'}
                </span>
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
                  <span className="font-medium text-ink text-xs">{cert.issuer}</span>
                </div>

                <div className="admin-cert-meta-item">
                  <span className="text-muted text-xs">Thời hạn hiệu lực:</span>
                  <span className="font-mono text-xs text-ink flex items-center gap-1">
                    <Calendar size={12} />
                    {cert.issueDate} → {cert.expiryDate}
                  </span>
                </div>

                {isExpiringSoon && (
                  <div className="admin-cert-alert-pill warning">
                    <AlertTriangle size={13} />
                    <span>Cảnh báo: Sắp hết hạn trong {daysLeft} ngày</span>
                  </div>
                )}

                {isExpired && (
                  <div className="admin-cert-alert-pill danger">
                    <AlertTriangle size={13} />
                    <span>Chứng chỉ đã hết hiệu lực!</span>
                  </div>
                )}

                <div className="mt-3">
                  <a
                    href={cert.documentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-leaf font-medium inline-flex items-center hover:underline"
                  >
                    <FileCheck size={13} className="mr-1" />
                    Xem bản scan chứng thực (PDF/Ảnh)
                  </a>
                </div>
              </div>

              <div className="admin-cert-box-footer">
                {cert.status === 'PENDING' ? (
                  <>
                    <button
                      className="admin-btn admin-btn-outline admin-btn-xs text-red-600 border-red-300 hover:bg-red-50"
                      onClick={() => onUpdateCertStatus(cert.id, 'REJECTED')}
                    >
                      <XCircle size={13} className="mr-1" />
                      Từ chối
                    </button>
                    <button
                      className="admin-btn admin-btn-primary admin-btn-xs"
                      onClick={() => onUpdateCertStatus(cert.id, 'APPROVED')}
                    >
                      <CheckCircle2 size={13} className="mr-1" />
                      Phê duyệt chứng chỉ
                    </button>
                  </>
                ) : (
                  <div className="flex items-center justify-between w-full">
                    <span className="text-xs text-muted">
                      Trạng thái hiện tại:{' '}
                      <span className={`font-semibold ${cert.status === 'APPROVED' ? 'text-leaf' : 'text-red-600'}`}>
                        {cert.status === 'APPROVED' ? 'Đã phê duyệt' : 'Bị từ chối'}
                      </span>
                    </span>
                    <button
                      className="admin-btn admin-btn-outline admin-btn-xs"
                      onClick={() => onUpdateCertStatus(cert.id, cert.status === 'APPROVED' ? 'REJECTED' : 'APPROVED')}
                    >
                      {cert.status === 'APPROVED' ? 'Hủy duyệt' : 'Phê duyệt lại'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
