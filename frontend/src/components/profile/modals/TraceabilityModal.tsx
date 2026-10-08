import type { FC } from 'react';
import { X, ShieldCheck, CheckCircle2, QrCode, MapPin, ExternalLink } from 'lucide-react';
import type { Order } from '../../../types/profile';
import './TraceabilityModal.css';

interface TraceabilityModalProps {
  order: Order;
  onClose: () => void;
}

export const TraceabilityModal: FC<TraceabilityModalProps> = ({ order, onClose }) => {
  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-container traceability-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="traceability-modal__title-box">
            <span className="traceability-modal__badge">
              <ShieldCheck size={13} />
              TRUY XUẤT NGUỒN GỐC SỐ QUỐC GIA
            </span>
            <h3 className="modal-title">Nhật ký nông vụ &amp; chuỗi cung ứng &bull; {order.orderCode}</h3>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {/* Certificate Banner */}
          <div className="traceability-cert-banner">
            <div className="traceability-cert-banner__icon">
              <QrCode size={36} />
            </div>
            <div className="traceability-cert-banner__info">
              <h4>Mã định danh lô hàng: DALAT-CG-992-2024</h4>
              <p>
                Chứng nhận: <strong>VietGAP Số: 2024/VG-LD-482</strong> (Cấp bởi Trung tâm Chất lượng Nông Lâm Thủy sản Vùng 2)
              </p>
              <div className="traceability-cert-tags">
                <span className="tag-safe">100% Không dư lượng BVTV</span>
                <span className="tag-safe">Nguồn nước tưới đạt chuẩn QCVN</span>
              </div>
            </div>
          </div>

          {/* Timeline Milestones */}
          <div className="traceability-timeline">
            <h4 className="traceability-section-title">Hành trình nông sản từ trang trại</h4>

            <div className="timeline-item">
              <div className="timeline-marker timeline-marker--done">
                <CheckCircle2 size={16} />
              </div>
              <div className="timeline-content">
                <div className="timeline-header">
                  <strong>Thu hoạch tại vườn HTX Rau Sạch Đa Quý</strong>
                  <span className="timeline-time">04:30 Hôm nay</span>
                </div>
                <p className="timeline-desc">
                  <MapPin size={12} /> Xã Đa Quý, TP. Đà Lạt, Lâm Đồng &bull; Thu hái lúc sương sớm đạt độ ngọt brix 9.2
                </p>
              </div>
            </div>

            <div className="timeline-item">
              <div className="timeline-marker timeline-marker--done">
                <CheckCircle2 size={16} />
              </div>
              <div className="timeline-content">
                <div className="timeline-header">
                  <strong>Kiểm định sơ chế &amp; Đóng gói chuỗi lạnh</strong>
                  <span className="timeline-time">06:15 Hôm nay</span>
                </div>
                <p className="timeline-desc">
                  Kiểm tra mẫu vi sinh, chiếu UV khử khuẩn và làm lạnh sơ bộ (pre-cooling) xuống 4.0°C.
                </p>
              </div>
            </div>

            <div className="timeline-item">
              <div className="timeline-marker timeline-marker--done">
                <CheckCircle2 size={16} />
              </div>
              <div className="timeline-content">
                <div className="timeline-header">
                  <strong>Chuyển lên xe lạnh chuyên dụng IoT</strong>
                  <span className="timeline-time">09:00 Hôm nay</span>
                </div>
                <p className="timeline-desc">
                  Xe 29C-891.24 nhận hàng tại HUB Logistics. Kích hoạt cảm biến nhiệt 3.6°C và độ ẩm 92%.
                </p>
              </div>
            </div>

            <div className="timeline-item">
              <div className="timeline-marker timeline-marker--active">
                <span className="timeline-pulse-dot" />
              </div>
              <div className="timeline-content">
                <div className="timeline-header">
                  <strong className="text-forest">Đang trên đường giao tới khách hàng</strong>
                  <span className="timeline-time text-forest">Hiện tại</span>
                </div>
                <p className="timeline-desc">
                  Tài xế Đỗ Văn Tuấn đang di chuyển tới Ba Đình, Hà Nội. Dự kiến tới trước 12:15.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <a
            href="https://check.gov.vn"
            target="_blank"
            rel="noreferrer"
            className="traceability-external-link"
          >
            <ExternalLink size={14} />
            <span>Xác thực trên Cổng Dịch Vụ Công Quốc Gia</span>
          </a>
          <button type="button" className="btn-primary" onClick={onClose}>
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
};
