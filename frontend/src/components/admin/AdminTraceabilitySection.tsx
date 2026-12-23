import React, { useCallback, useRef, useState } from 'react';
import {
  QrCode,
  Calendar,
  Activity,
  Eye,
  ExternalLink,
  Clock,
} from 'lucide-react';
import type { AdminProductBatchItem, AdminBatchStatus } from '../../types/admin';
import {
  FARMING_ACTIVITY_LABEL,
  type FarmingActivityType,
  type FarmingLog,
} from '../../types/vendorTraceability';
import { adminService } from '../../services/adminService';
import { traceabilityService } from '../../services/traceabilityService';
import './AdminCertReview.css';

interface AdminTraceabilitySectionProps {
  batches: AdminProductBatchItem[];
  loading?: boolean;
  error?: string | null;
  onReload?: () => void;
}

const EMPTY = '—';

const STATUS_BADGE: Record<AdminBatchStatus, { label: string; className: string }> = {
  IN_PRODUCTION: { label: 'Đang canh tác', className: 'badge-blue' },
  HARVESTED: { label: 'Đã thu hoạch', className: 'badge-amber' },
  SELLING: { label: 'Đang bán', className: 'badge-green' },
  SOLD_OUT: { label: 'Hết hàng', className: 'badge-slate' },
  EXPIRED: { label: 'Hết hạn', className: 'badge-red' },
};

const ACTIVITY_PILL_CLASS: Record<FarmingActivityType, string> = {
  SOWING: 'bg-green-50 text-green-700 font-semibold',
  WATERING: 'bg-blue-50 text-blue-700 font-semibold',
  FERTILIZING: 'bg-amber-50 text-amber-700 font-semibold',
  PEST_CONTROL: 'bg-purple-50 text-purple-700 font-semibold',
  WEEDING: 'bg-lime-50 text-lime-700 font-semibold',
  HARVESTING: 'bg-emerald-100 text-emerald-800 font-bold',
  PACKAGING: 'bg-slate-100 text-slate-700 font-semibold',
};

const formatQty = (n: number | null) => (n === null ? EMPTY : n.toLocaleString('vi-VN'));

export const AdminTraceabilitySection: React.FC<AdminTraceabilitySectionProps> = ({
  batches,
  loading = false,
  error = null,
  onReload,
}) => {
  const [selectedBatch, setSelectedBatch] = useState<AdminProductBatchItem | null>(null);
  const [logs, setLogs] = useState<FarmingLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsError, setLogsError] = useState<string | null>(null);
  // Bỏ qua phản hồi cũ khi người dùng đã mở lô khác / đóng hộp thoại
  const logsRequestId = useRef(0);

  // Nhật ký canh tác thật của lô (GET /admin/batches/{id}/farming-logs)
  const loadLogs = useCallback(async (batchId: number) => {
    const requestId = ++logsRequestId.current;
    setLogs([]);
    setLogsLoading(true);
    setLogsError(null);
    try {
      const data = await adminService.getBatchFarmingLogs(batchId);
      if (requestId === logsRequestId.current) setLogs(data);
    } catch (e) {
      if (requestId === logsRequestId.current)
        setLogsError(e instanceof Error ? e.message : 'Không tải được nhật ký canh tác');
    } finally {
      if (requestId === logsRequestId.current) setLogsLoading(false);
    }
  }, []);

  const openBatch = (batch: AdminProductBatchItem) => {
    setSelectedBatch(batch);
    void loadLogs(batch.id);
  };

  const closeBatch = () => {
    logsRequestId.current++;
    setSelectedBatch(null);
  };

  const getActivityBadge = (log: FarmingLog) => (
    <span className={`admin-tag-pill ${ACTIVITY_PILL_CLASS[log.activityType] ?? ''}`}>
      {log.activityLabel || FARMING_ACTIVITY_LABEL[log.activityType] || log.activityType}
    </span>
  );

  const renderTable = () => {
    if (loading) return <div className="acr-state">Đang tải danh sách lô hàng...</div>;
    if (error)
      return (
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
      );
    if (batches.length === 0) return <div className="acr-state">Chưa có lô hàng nào.</div>;

    return (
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
                <th>Trạng Thái</th>
                <th>Số Hoạt Động</th>
                <th>Thao Tác</th>
              </tr>
            </thead>
            <tbody>
              {batches.map((batch) => {
                const { quantity, remainingQuantity } = batch;
                const badge = STATUS_BADGE[batch.status];
                return (
                  <tr key={batch.id} className="hover:bg-sand-light">
                    <td>
                      <span className="font-mono font-bold text-leaf text-sm">{batch.batchCode}</span>
                    </td>
                    <td>
                      <div className="font-semibold text-ink">{batch.productName || EMPTY}</div>
                      <div className="text-xs text-muted">{batch.vendorName || EMPTY}</div>
                    </td>
                    <td>
                      <div className="text-xs font-medium text-ink flex items-center gap-1">
                        <Calendar size={12} className="text-leaf" />
                        {batch.harvestDate || EMPTY}
                      </div>
                      <div className="text-xs text-muted">Bắt đầu: {batch.productionDate || EMPTY}</div>
                    </td>
                    <td>
                      <div className="text-xs font-mono text-muted">{batch.expiryDate || EMPTY}</div>
                    </td>
                    <td>
                      <div className="font-semibold text-ink text-sm">
                        {formatQty(remainingQuantity)} / {formatQty(quantity)}
                      </div>
                      {quantity !== null && quantity > 0 && remainingQuantity !== null && (
                        <div className="admin-cat-progress-track mt-1 w-24">
                          <div
                            className="admin-cat-progress-fill bg-leaf"
                            style={{
                              width: `${Math.min(100, Math.max(0, (remainingQuantity / quantity) * 100))}%`,
                            }}
                          ></div>
                        </div>
                      )}
                    </td>
                    <td>
                      {batch.qrCode ? (
                        <div className="flex items-center gap-2">
                          <div className="admin-qr-badge">
                            <QrCode size={14} className="text-leaf" />
                          </div>
                          <div className="text-xs font-mono font-bold text-ink">{batch.qrCode}</div>
                        </div>
                      ) : (
                        <span className="text-xs text-muted">Chưa tạo QR</span>
                      )}
                    </td>
                    <td>
                      <span className={`admin-badge ${badge.className} text-xs font-semibold`}>{badge.label}</span>
                    </td>
                    <td>
                      <span className="admin-badge badge-blue text-xs font-semibold">
                        {batch.farmingLogCount ?? EMPTY} nhật ký
                      </span>
                    </td>
                    <td>
                      <button
                        className="admin-btn admin-btn-outline admin-btn-xs"
                        onClick={() => openBatch(batch)}
                      >
                        <Eye size={13} className="mr-1" />
                        Xem Nhật Ký
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderLogs = () => {
    if (logsLoading) return <div className="acr-state">Đang tải nhật ký canh tác...</div>;
    if (logsError)
      return (
        <div className="acr-state acr-state--error">
          {logsError}
          <div className="mt-3">
            <button
              type="button"
              className="admin-btn admin-btn-outline admin-btn-sm"
              onClick={() => selectedBatch && void loadLogs(selectedBatch.id)}
            >
              Thử lại
            </button>
          </div>
        </div>
      );
    if (logs.length === 0) return <div className="acr-state">Lô này chưa có nhật ký canh tác.</div>;

    return (
      <div className="admin-timeline">
        {logs.map((log) => (
          <div key={log.id} className="admin-timeline-item">
            <div className="admin-timeline-marker">
              <span className="admin-timeline-dot"></span>
            </div>
            <div className="admin-timeline-content">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {getActivityBadge(log)}
                  <span className="text-xs font-mono text-muted flex items-center gap-1">
                    <Clock size={11} /> {log.activityDate}
                  </span>
                </div>
              </div>
              {log.description && <p className="admin-timeline-desc">{log.description}</p>}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="admin-section-container">
      <div className="admin-section-header">
        <div>
          <h1 className="admin-page-title">Giám Sát Lô Hàng & Nhật Ký Truy Xuất</h1>
          <p className="admin-page-desc">
            Hệ thống nhật ký canh tác điện tử và tem mã QR đảm bảo minh bạch chuỗi cung ứng nông sản an toàn.
          </p>
          <p className="text-xs text-muted mt-1">
            Lô hàng và nhật ký do nhà vườn tạo trong Kênh người bán; admin chỉ xem và truy xuất.
          </p>
        </div>
      </div>

      {/* Batches Table */}
      {renderTable()}

      {/* MODAL CHI TIẾT NHẬT KÝ CANH TÁC & MÃ QR CỦA LÔ HÀNG */}
      {selectedBatch && (
        <div className="admin-modal-backdrop" onClick={closeBatch}>
          <div
            className="admin-modal-dialog admin-modal-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-modal-header">
              <div>
                <span className="admin-badge badge-green font-mono font-bold text-xs">
                  {selectedBatch.batchCode}
                </span>
                <h2 className="admin-modal-title mt-1">{selectedBatch.productName || EMPTY}</h2>
                <div className="text-xs text-muted mt-1">
                  Đơn vị sản xuất:{' '}
                  <span className="font-semibold text-ink">{selectedBatch.vendorName || EMPTY}</span>
                </div>
              </div>
              <button
                className="admin-modal-close"
                onClick={closeBatch}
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

                  {renderLogs()}
                </div>

                {/* Right 1 column: QR Code Inspection */}
                <div className="admin-qr-card-preview">
                  <h3 className="font-semibold text-ink text-sm mb-3 flex items-center gap-2">
                    <QrCode size={16} className="text-leaf" />
                    Tem Truy Xuất Nguồn Gốc:
                  </h3>

                  {selectedBatch.qrCode ? (
                    <div className="admin-qr-box-center">
                      <div className="admin-qr-display-frame">
                        <img
                          src={traceabilityService.qrImageUrl(selectedBatch.qrCode, 240)}
                          alt={`Mã QR truy xuất lô ${selectedBatch.batchCode}`}
                          width={120}
                          height={120}
                        />
                        <span className="font-mono text-xs font-bold mt-2 block text-ink">
                          {selectedBatch.qrCode}
                        </span>
                      </div>

                      <div className="mt-4 flex flex-col gap-2 w-full">
                        <a
                          href={`/trace/${encodeURIComponent(selectedBatch.qrCode)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="admin-btn admin-btn-outline admin-btn-xs text-center justify-center"
                        >
                          <ExternalLink size={13} className="mr-1 inline" />
                          Trang Quét Khách Hàng
                        </a>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-muted">Lô này chưa có mã QR.</div>
                  )}
                </div>
              </div>
            </div>

            <div className="admin-modal-footer">
              <button
                className="admin-btn admin-btn-outline"
                onClick={closeBatch}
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
