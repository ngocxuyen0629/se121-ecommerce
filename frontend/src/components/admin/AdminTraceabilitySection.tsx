import React, { useState } from 'react';
import {
  QrCode,
  Calendar,
  Activity,
  Eye,
  ExternalLink,
  Clock,
} from 'lucide-react';
import type { AdminProductBatchItem, ActivityType } from '../../types/admin';

interface AdminTraceabilitySectionProps {
  batches: AdminProductBatchItem[];
}

export const AdminTraceabilitySection: React.FC<AdminTraceabilitySectionProps> = ({
  batches,
}) => {
  const [selectedBatch, setSelectedBatch] = useState<AdminProductBatchItem | null>(null);

  const getActivityBadge = (type: ActivityType) => {
    switch (type) {
      case 'GIEO_HAT':
        return <span className="admin-tag-pill bg-green-50 text-green-700 font-semibold">Gieo hạt giống</span>;
      case 'BON_PHAN':
        return <span className="admin-tag-pill bg-amber-50 text-amber-700 font-semibold">Bón phân hữu cơ</span>;
      case 'TUOI_TIEU':
        return <span className="admin-tag-pill bg-blue-50 text-blue-700 font-semibold">Tưới tiêu vi sinh</span>;
      case 'PHONG_TRU_SAU_BENH':
        return <span className="admin-tag-pill bg-purple-50 text-purple-700 font-semibold">Phòng trừ sinh học</span>;
      case 'THU_HOACH':
        return <span className="admin-tag-pill bg-emerald-100 text-emerald-800 font-bold">Thu hoạch & Kiểm định</span>;
      case 'DONG_GOI':
        return <span className="admin-tag-pill bg-slate-100 text-slate-700 font-semibold">Đóng gói dán tem</span>;
      default:
        return <span className="admin-tag-pill">{type}</span>;
    }
  };

  return (
    <div className="admin-section-container">
      <div className="admin-section-header">
        <div>
          <h1 className="admin-page-title">Giám Sát Lô Hàng & Nhật Ký Truy Xuất</h1>
          <p className="admin-page-desc">
            Hệ thống nhật ký canh tác điện tử và tem mã QR đảm bảo minh bạch chuỗi cung ứng nông sản an toàn.
          </p>
        </div>
      </div>

      {/* Batches Table */}
      <div className="admin-card">
        <div className="admin-table-responsive">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Mã Lô Hàng</th>
                <th>Sản Phẩm & Nông Hộ</th>
                <th>Ngày Xuất Xưởng / Thu Hoạch</th>
                <th>Hạn Sử Dụng</th>
                <th>Sản Lượng (Tồn/Tổng)</th>
                <th>Tem QR Truy Xuất</th>
                <th>Số Hoạt Động</th>
                <th>Thao Tác</th>
              </tr>
            </thead>
            <tbody>
              {batches.map((batch) => (
                <tr key={batch.id} className="hover:bg-sand-light">
                  <td>
                    <span className="font-mono font-bold text-leaf text-sm">
                      {batch.batchCode}
                    </span>
                  </td>
                  <td>
                    <div className="font-semibold text-ink">{batch.productName}</div>
                    <div className="text-xs text-muted">{batch.vendorName}</div>
                  </td>
                  <td>
                    <div className="text-xs font-medium text-ink flex items-center gap-1">
                      <Calendar size={12} className="text-leaf" />
                      {batch.harvestDate}
                    </div>
                    <div className="text-xs text-muted">Bắt đầu: {batch.productionDate}</div>
                  </td>
                  <td>
                    <div className="text-xs font-mono text-muted">{batch.expiryDate}</div>
                  </td>
                  <td>
                    <div className="font-semibold text-ink text-sm">
                      {batch.remainingQuantity} / {batch.quantity}
                    </div>
                    <div className="admin-cat-progress-track mt-1 w-24">
                      <div
                        className="admin-cat-progress-fill bg-leaf"
                        style={{
                          width: `${(batch.remainingQuantity / batch.quantity) * 100}%`,
                        }}
                      ></div>
                    </div>
                  </td>
                  <td>
                    {batch.traceability ? (
                      <div className="flex items-center gap-2">
                        <div className="admin-qr-badge">
                          <QrCode size={14} className="text-leaf" />
                        </div>
                        <div>
                          <div className="text-xs font-mono font-bold text-ink">
                            {batch.traceability.qrCode}
                          </div>
                          <div className="text-xs text-muted">
                            {batch.traceability.scansCount} lượt quét
                          </div>
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs text-muted">Chưa tạo QR</span>
                    )}
                  </td>
                  <td>
                    <span className="admin-badge badge-blue text-xs font-semibold">
                      {batch.logs.length} nhật ký
                    </span>
                  </td>
                  <td>
                    <button
                      className="admin-btn admin-btn-outline admin-btn-xs"
                      onClick={() => setSelectedBatch(batch)}
                    >
                      <Eye size={13} className="mr-1" />
                      Xem Nhật Ký
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL CHI TIẾT NHẬT KÝ CANH TÁC & MÃ QR CỦA LÔ HÀNG */}
      {selectedBatch && (
        <div className="admin-modal-backdrop" onClick={() => setSelectedBatch(null)}>
          <div
            className="admin-modal-dialog admin-modal-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-modal-header">
              <div>
                <span className="admin-badge badge-green font-mono font-bold text-xs">
                  {selectedBatch.batchCode}
                </span>
                <h2 className="admin-modal-title mt-1">{selectedBatch.productName}</h2>
                <div className="text-xs text-muted mt-1">
                  Đơn vị sản xuất: <span className="font-semibold text-ink">{selectedBatch.vendorName}</span>
                </div>
              </div>
              <button
                className="admin-modal-close"
                onClick={() => setSelectedBatch(null)}
              >
                ✕
              </button>
            </div>

            <div className="admin-modal-body">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Left 2 columns: Timeline of Farming Logs */}
                <div className="md:col-span-2 space-y-4">
                  <h3 className="font-semibold text-ink text-sm flex items-center gap-2">
                    <Activity size={16} className="text-leaf" />
                    Dòng Thời Gian Canh Tác:
                  </h3>

                  <div className="admin-timeline">
                    {selectedBatch.logs.map((log) => (
                      <div key={log.id} className="admin-timeline-item">
                        <div className="admin-timeline-marker">
                          <span className="admin-timeline-dot"></span>
                        </div>
                        <div className="admin-timeline-content">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              {getActivityBadge(log.activityType)}
                              <span className="text-xs font-mono text-muted flex items-center gap-1">
                                <Clock size={11} /> {log.activityDate}
                              </span>
                            </div>
                          </div>
                          <p className="admin-timeline-desc">{log.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right 1 column: QR Code Inspection & Download */}
                <div className="admin-qr-card-preview">
                  <h3 className="font-semibold text-ink text-sm mb-3 flex items-center gap-2">
                    <QrCode size={16} className="text-leaf" />
                    Tem Truy Xuất Nguồn Gốc:
                  </h3>

                  {selectedBatch.traceability && (
                    <div className="admin-qr-box-center">
                      <div className="admin-qr-display-frame">
                        <QrCode size={120} className="text-forest" />
                        <span className="font-mono text-xs font-bold mt-2 block text-ink">
                          {selectedBatch.traceability.qrCode}
                        </span>
                      </div>

                      <div className="text-xs text-muted mt-3 text-center">
                        <div>Đã có {selectedBatch.traceability.scansCount} người tiêu dùng quét mã</div>
                        <div className="mt-1 font-medium text-ink">
                          {selectedBatch.traceability.description}
                        </div>
                      </div>

                      <div className="mt-4 flex flex-col gap-2 w-full">
                        <a
                          href={`/trace/${encodeURIComponent(selectedBatch.batchCode)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="admin-btn admin-btn-outline admin-btn-xs text-center justify-center"
                        >
                          <ExternalLink size={13} className="mr-1 inline" />
                          Trang Quét Khách Hàng
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="admin-modal-footer">
              <button
                className="admin-btn admin-btn-outline"
                onClick={() => setSelectedBatch(null)}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
