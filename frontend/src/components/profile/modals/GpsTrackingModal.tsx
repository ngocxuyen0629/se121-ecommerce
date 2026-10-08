import { useState, useEffect, type FC } from 'react';
import {
  X,
  Thermometer,
  Droplets,
  Truck,
  Phone,
  ShieldCheck,
  Radio,
  Clock,
} from 'lucide-react';
import type { Order } from '../../../types/profile';
import './GpsTrackingModal.css';

interface GpsTrackingModalProps {
  order: Order;
  onClose: () => void;
  onCallDriver?: (phone: string) => void;
}

export const GpsTrackingModal: FC<GpsTrackingModalProps> = ({
  order,
  onClose,
  onCallDriver,
}) => {
  const coldData = order.coldChainData;
  const [currentTemp, setCurrentTemp] = useState(coldData?.tempCelsius ?? 3.6);

  // Tiny live pulse animation for temperature
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTemp((prev) => {
        const delta = (Math.random() - 0.5) * 0.2;
        return Number((Math.max(3.2, Math.min(3.9, prev + delta))).toFixed(1));
      });
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  if (!coldData) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-container gps-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <div className="gps-modal__title-group">
            <div className="gps-modal__live-indicator">
              <Radio size={14} className="pulse-icon text-green" />
              <span>TRỰC TIẾP IOT CHUỖI LẠNH</span>
            </div>
            <h3 className="modal-title">Theo dõi lộ trình xe lạnh &bull; {order.orderCode}</h3>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="modal-body">
          {/* Real-time Telemetry Metrics */}
          <div className="gps-modal__telemetry-grid">
            <div className="gps-metric-card gps-metric-card--temp">
              <div className="gps-metric-card__header">
                <Thermometer size={16} />
                <span>Nhiệt độ thùng lạnh</span>
              </div>
              <div className="gps-metric-card__val">
                {currentTemp}°C
                <span className="gps-metric-card__status">CHUẨN TƯƠI</span>
              </div>
              <span className="gps-metric-card__sub">Dải nhiệt an toàn: 2.0°C - 5.0°C</span>
            </div>

            <div className="gps-metric-card">
              <div className="gps-metric-card__header">
                <Droplets size={16} />
                <span>Độ ẩm khoang</span>
              </div>
              <div className="gps-metric-card__val">
                {coldData.humidityPercent}% RH
              </div>
              <span className="gps-metric-card__sub">Bảo quản tự nhiên 100%</span>
            </div>

            <div className="gps-metric-card">
              <div className="gps-metric-card__header">
                <Clock size={16} />
                <span>Dự kiến đến</span>
              </div>
              <div className="gps-metric-card__val text-forest">
                11:55
              </div>
              <span className="gps-metric-card__sub">{coldData.eta}</span>
            </div>
          </div>

          {/* Interactive Simulated Map */}
          <div className="gps-modal__map-view">
            <div className="gps-modal__map-canvas">
              <svg viewBox="0 0 600 240" className="gps-modal__svg-map" fill="none">
                {/* Background map grid */}
                <rect width="600" height="240" fill="#e8f5e9" rx="12" />
                {/* City roads representation */}
                <path d="M0 60H600" stroke="#c8e6c9" strokeWidth="12" />
                <path d="M0 140H600" stroke="#c8e6c9" strokeWidth="14" />
                <path d="M0 190H600" stroke="#c8e6c9" strokeWidth="8" />
                <path d="M120 0V240" stroke="#c8e6c9" strokeWidth="10" />
                <path d="M300 0V240" stroke="#c8e6c9" strokeWidth="14" />
                <path d="M480 0V240" stroke="#c8e6c9" strokeWidth="10" />

                {/* Lake / Park */}
                <ellipse cx="210" cy="100" rx="45" ry="25" fill="#bbdefb" opacity="0.6" />
                <text x="210" y="103" fontSize="8" fill="#1976d2" textAnchor="middle">Hồ Ngọc Khánh</text>

                {/* Active Route Path */}
                <path
                  d="M80 140 H300 V70 H460"
                  stroke="#16a34a"
                  strokeWidth="4"
                  strokeDasharray="6 4"
                  strokeLinecap="round"
                />

                {/* Origin Point: Kho tổng lạnh Cầu Giấy */}
                <g transform="translate(80, 140)">
                  <circle r="12" fill="#15803d" />
                  <circle r="6" fill="#ffffff" />
                  <text y="24" fontSize="10" fontWeight="bold" fill="#166534" textAnchor="middle">
                    Kho chuỗi lạnh Cầu Giấy
                  </text>
                </g>

                {/* Destination Point: Nhà khách hàng Liễu Giai */}
                <g transform="translate(460, 70)">
                  <circle r="14" fill="#dc2626" />
                  <circle r="6" fill="#ffffff" />
                  <text y="-18" fontSize="10" fontWeight="bold" fill="#b91c1c" textAnchor="middle">
                    18 Ngõ 42 Liễu Giai, Ba Đình
                  </text>
                </g>

                {/* Current Truck Location */}
                <g transform="translate(300, 105)" className="gps-truck-marker">
                  <circle r="18" fill="#22c55e" opacity="0.3" className="gps-radar-ring" />
                  <circle r="14" fill="#15803d" />
                  <rect x="-6" y="-4" width="12" height="8" rx="2" fill="#ffffff" />
                  <text y="25" fontSize="10" fontWeight="bold" fill="#0f172a" textAnchor="middle">
                    Xe {coldData.truckPlate} (Đang di chuyển)
                  </text>
                </g>
              </svg>

              <div className="gps-modal__map-floating-tag">
                <ShieldCheck size={14} className="text-forest" />
                <span>Cảm biến IoT kết nối 5G vệ tinh &bull; Cập nhật cách đây 3 giây</span>
              </div>
            </div>
          </div>

          {/* Driver & Vehicle Details Card */}
          <div className="gps-modal__driver-card">
            <div className="gps-modal__driver-info">
              <div className="gps-modal__driver-avatar">
                <Truck size={20} />
              </div>
              <div>
                <h4 className="gps-modal__driver-name">
                  Tài xế: {coldData.driverName}
                </h4>
                <p className="gps-modal__driver-meta">
                  Biển số xe: <strong>{coldData.truckPlate}</strong> &bull; Xe thùng lạnh chuyên dụng
                </p>
              </div>
            </div>

            <button
              type="button"
              className="gps-modal__call-btn"
              onClick={() => onCallDriver ? onCallDriver(coldData.driverPhone) : alert(`Đang gọi tới tài xế: ${coldData.driverPhone}`)}
            >
              <Phone size={14} />
              <span>Gọi: {coldData.driverPhone}</span>
            </button>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="modal-footer">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Đóng cửa sổ
          </button>
        </div>
      </div>
    </div>
  );
};
