import type { FC } from 'react';
import { X, Printer, Download, CheckCircle2 } from 'lucide-react';
import type { Order } from '../../../types/profile';
import './InvoiceModal.css';

interface InvoiceModalProps {
  order: Order;
  onClose: () => void;
}

export const InvoiceModal: FC<InvoiceModalProps> = ({ order, onClose }) => {
  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-container invoice-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">Hóa đơn điện tử VAT &bull; {order.orderCode}</h3>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body invoice-body">
          {/* Header of paper invoice */}
          <div className="invoice-paper">
            <div className="invoice-paper__header">
              <div>
                <h2 className="invoice-paper__brand">NÔNG SẢN VIỆT</h2>
                <p className="invoice-paper__brand-sub">Công ty Cổ phần Sàn Nông Sản Sạch Việt Nam</p>
                <p className="invoice-paper__meta">Mã số thuế: 0108928374</p>
              </div>
              <div className="invoice-paper__badge">
                <CheckCircle2 size={16} />
                <span>ĐÃ PHÁT HÀNH ĐIỆN TỬ</span>
              </div>
            </div>

            <div className="invoice-paper__info-grid">
              <div>
                <span className="lbl">Số hóa đơn:</span>
                <strong>HD-{order.orderCode.replace('#', '')}</strong>
              </div>
              <div>
                <span className="lbl">Ngày lập:</span>
                <span>{order.deliveryDateText || order.orderDateText}</span>
              </div>
              <div>
                <span className="lbl">Khách hàng:</span>
                <strong>{order.recipientName}</strong>
              </div>
              <div>
                <span className="lbl">Hình thức:</span>
                <span>{order.paymentMethod}</span>
              </div>
            </div>

            {/* Table */}
            <table className="invoice-table">
              <thead>
                <tr>
                  <th>Sản phẩm</th>
                  <th style={{ textAlign: 'center' }}>Số lượng</th>
                  <th style={{ textAlign: 'right' }}>Đơn giá</th>
                  <th style={{ textAlign: 'right' }}>Thành tiền</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="table-product-name">{item.name}</div>
                      <div className="table-farm">{item.farm}</div>
                    </td>
                    <td style={{ textAlign: 'center' }}>{item.quantityText}</td>
                    <td style={{ textAlign: 'right' }}>{item.pricePerUnitText || `${item.price.toLocaleString('vi-VN')} đ`}</td>
                    <td style={{ textAlign: 'right', fontWeight: 600 }}>{item.price.toLocaleString('vi-VN')} đ</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Totals */}
            <div className="invoice-paper__totals">
              <div className="invoice-row">
                <span>Cộng tiền hàng:</span>
                <span>{order.totalAmount.toLocaleString('vi-VN')} đ</span>
              </div>
              <div className="invoice-row">
                <span>Thuế GTGT (0% nông sản tươi sống):</span>
                <span>0 đ</span>
              </div>
              <div className="invoice-row invoice-row--total">
                <strong>Tổng thanh toán:</strong>
                <strong className="text-forest">{order.totalAmount.toLocaleString('vi-VN')} đ</strong>
              </div>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => window.print()}
          >
            <Printer size={15} />
            <span>In hóa đơn</span>
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              alert('Đã tải hóa đơn điện tử (PDF) về thiết bị thành công!');
              onClose();
            }}
          >
            <Download size={15} />
            <span>Tải hóa đơn (PDF)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
