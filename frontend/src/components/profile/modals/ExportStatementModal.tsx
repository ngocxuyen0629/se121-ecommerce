import { useState, type FC } from 'react';
import { X, Download, FileSpreadsheet, FileText, CheckCircle2 } from 'lucide-react';

interface ExportStatementModalProps {
  onClose: () => void;
  onExport: (format: 'excel' | 'pdf', timeRange: string) => void;
}

export const ExportStatementModal: FC<ExportStatementModalProps> = ({ onClose, onExport }) => {
  const [format, setFormat] = useState<'excel' | 'pdf'>('excel');
  const [timeRange, setTimeRange] = useState('30d');
  const [isExporting, setIsExporting] = useState(false);
  const [isDone, setIsDone] = useState(false);

  const handleTriggerExport = () => {
    setIsExporting(true);
    setTimeout(() => {
      setIsExporting(false);
      setIsDone(true);
      onExport(format, timeRange);
      setTimeout(() => {
        onClose();
      }, 1400);
    }, 1000);
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-container" style={{ maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">Xuất sao kê đơn hàng nông sản</h3>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        {isDone ? (
          <div style={{ padding: '36px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
            <CheckCircle2 size={44} style={{ color: '#16a34a' }} />
            <h4 style={{ margin: 0, fontSize: '16px', color: '#0f172a' }}>Đã xuất file thành công!</h4>
            <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>
              File sao kê mua sắm ({format.toUpperCase()}) đang được tải xuống máy của bạn.
            </p>
          </div>
        ) : (
          <div className="modal-body" style={{ gap: '18px' }}>
            {/* Time range selection */}
            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                Chọn khoảng thời gian sao kê:
              </label>
              <select
                value={timeRange}
                onChange={(e) => setTimeRange(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  border: '1px solid #d1d5db',
                  fontSize: '13px',
                  backgroundColor: '#ffffff',
                }}
              >
                <option value="30d">30 ngày qua (28 đơn hàng)</option>
                <option value="90d">Quý gần nhất (90 ngày)</option>
                <option value="2024">Cả năm 2024</option>
                <option value="all">Toàn bộ lịch sử tài khoản</option>
              </select>
            </div>

            {/* Format selection */}
            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '8px' }}>
                Định dạng tệp xuất:
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <button
                  type="button"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '12px',
                    borderRadius: '10px',
                    border: format === 'excel' ? '2px solid #16a34a' : '1px solid #e2e8f0',
                    background: format === 'excel' ? '#f0fdf4' : '#ffffff',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                  onClick={() => setFormat('excel')}
                >
                  <FileSpreadsheet size={24} style={{ color: '#16a34a' }} />
                  <div>
                    <strong style={{ display: 'block', fontSize: '13px', color: '#0f172a' }}>Excel (.xlsx)</strong>
                    <span style={{ fontSize: '11px', color: '#64748b' }}>Kèm thống kê giá trị</span>
                  </div>
                </button>

                <button
                  type="button"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '12px',
                    borderRadius: '10px',
                    border: format === 'pdf' ? '2px solid #16a34a' : '1px solid #e2e8f0',
                    background: format === 'pdf' ? '#f0fdf4' : '#ffffff',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                  onClick={() => setFormat('pdf')}
                >
                  <FileText size={24} style={{ color: '#dc2626' }} />
                  <div>
                    <strong style={{ display: 'block', fontSize: '13px', color: '#0f172a' }}>PDF (.pdf)</strong>
                    <span style={{ fontSize: '11px', color: '#64748b' }}>Có dấu chứng thực</span>
                  </div>
                </button>
              </div>
            </div>
          </div>
        )}

        {!isDone && (
          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={isExporting}>
              Hủy
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={handleTriggerExport}
              disabled={isExporting}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <Download size={15} />
              <span>{isExporting ? 'Đang tạo sao kê...' : 'Tải xuống ngay'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
