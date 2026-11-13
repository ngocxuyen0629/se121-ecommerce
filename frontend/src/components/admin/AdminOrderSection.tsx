import React, { useState } from 'react';
import {
  CreditCard,
  MapPin,
  Phone,
  Calendar,
  Eye,
  Search,
} from 'lucide-react';
import type { AdminOrderItem, OrderStatus } from '../../types/admin';
import './AdminCertReview.css';

interface AdminOrderSectionProps {
  orders: AdminOrderItem[];
  loading?: boolean;
  error?: string | null;
  onReload?: () => void;
  selectedOrder: AdminOrderItem | null;
  onSelectOrder: (order: AdminOrderItem | null) => void;
  onUpdateOrderStatus: (orderId: number, newStatus: OrderStatus) => void;
}

export const AdminOrderSection: React.FC<AdminOrderSectionProps> = ({
  orders,
  loading,
  error,
  onReload,
  selectedOrder,
  onSelectOrder,
  onUpdateOrderStatus,
}) => {
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(val);
  };

  const filteredOrders = orders.filter((o) => {
    const matchesStatus = filterStatus === 'ALL' || o.status === filterStatus;
    const matchesSearch =
      o.orderCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      o.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      o.customerPhone.includes(searchQuery) ||
      o.payment.transactionCode.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const getOrderStatusPill = (status: OrderStatus) => {
    switch (status) {
      case 'PENDING':
        return <span className="admin-order-status-pill status-pending">Chờ xác nhận</span>;
      case 'CONFIRMED':
        return <span className="admin-order-status-pill status-processing">Đã xác nhận</span>;
      case 'PROCESSING':
        return <span className="admin-order-status-pill status-processing">Đang chuẩn bị</span>;
      case 'SHIPPING':
        return <span className="admin-order-status-pill status-shipping">Đang vận chuyển</span>;
      case 'DELIVERED':
        return <span className="admin-order-status-pill status-delivered">Đã giao thành công</span>;
      case 'CANCELLED':
        return <span className="admin-order-status-pill status-cancelled">Đã hủy</span>;
      default:
        return <span className="admin-order-status-pill">{status}</span>;
    }
  };

  return (
    <div className="admin-section-container">
      <div className="admin-section-header">
        <div>
          <h1 className="admin-page-title">Quản Lý Đơn Hàng Toàn Hệ Thống</h1>
          <p className="admin-page-desc">
            Theo dõi trạng thái giao hàng từ các nhà vườn, đối soát thanh toán VNPAY, MOMO, COD và mã voucher giảm giá.
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="admin-filter-bar">
        <div className="admin-tabs-list">
          <button
            className={`admin-tab-btn ${filterStatus === 'ALL' ? 'is-active' : ''}`}
            onClick={() => setFilterStatus('ALL')}
          >
            Tất cả ({orders.length})
          </button>
          <button
            className={`admin-tab-btn ${filterStatus === 'PENDING' ? 'is-active' : ''}`}
            onClick={() => setFilterStatus('PENDING')}
          >
            Chờ xác nhận ({orders.filter((o) => o.status === 'PENDING').length})
          </button>
          <button
            className={`admin-tab-btn ${filterStatus === 'PROCESSING' ? 'is-active' : ''}`}
            onClick={() => setFilterStatus('PROCESSING')}
          >
            Đang chuẩn bị ({orders.filter((o) => o.status === 'PROCESSING').length})
          </button>
          <button
            className={`admin-tab-btn ${filterStatus === 'SHIPPING' ? 'is-active' : ''}`}
            onClick={() => setFilterStatus('SHIPPING')}
          >
            Đang giao ({orders.filter((o) => o.status === 'SHIPPING').length})
          </button>
          <button
            className={`admin-tab-btn ${filterStatus === 'DELIVERED' ? 'is-active' : ''}`}
            onClick={() => setFilterStatus('DELIVERED')}
          >
            Đã hoàn thành ({orders.filter((o) => o.status === 'DELIVERED').length})
          </button>
        </div>

        <div className="admin-filter-search">
          <Search size={15} className="admin-filter-search-icon" />
          <input
            type="text"
            placeholder="Tìm theo mã đơn, SĐT, mã giao dịch..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="admin-input-sm"
          />
        </div>
      </div>

      {/* Orders Table */}
      {loading ? (
        <div className="acr-state">Đang tải danh sách đơn hàng...</div>
      ) : error ? (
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
      ) : orders.length === 0 ? (
        <div className="acr-state">Chưa có đơn hàng nào.</div>
      ) : (
      <div className="admin-card">
        <div className="admin-table-responsive">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Mã Đơn Hàng</th>
                <th>Khách Hàng Đặt</th>
                <th>Thời Gian</th>
                <th>Số Lượng Món</th>
                <th>Tổng Thanh Toán</th>
                <th>Cổng & Trạng Thái TT</th>
                <th>Trạng Thái Giao Hàng</th>
                <th>Thao Tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((order) => (
                <tr key={order.id} className="hover:bg-sand-light">
                  <td>
                    <span className="font-mono font-bold text-ink text-sm">
                      {order.orderCode}
                    </span>
                  </td>
                  <td>
                    <div className="font-semibold text-ink">{order.customerName}</div>
                    <div className="text-xs text-muted flex items-center gap-1">
                      <Phone size={11} /> {order.customerPhone}
                    </div>
                  </td>
                  <td>
                    <div className="text-xs font-mono text-muted flex items-center gap-1">
                      <Calendar size={11} />
                      {new Date(order.date).toLocaleString('vi-VN')}
                    </div>
                  </td>
                  <td>
                    <span className="text-sm font-medium text-ink">
                      {order.items.length} món
                    </span>
                  </td>
                  <td>
                    <div className="font-bold text-leaf text-sm">
                      {formatCurrency(order.totalAmount)}
                    </div>
                    {order.voucher && (
                      <span className="text-xs text-amber-700 bg-amber-50 px-1 py-0.5 rounded font-mono">
                        Voucher: -{formatCurrency(order.voucher.discountAmount)}
                      </span>
                    )}
                  </td>
                  <td>
                    <span
                      className={`admin-status-badge badge-${
                        order.payment.status === 'PAID' ? 'green' : 'amber'
                      }`}
                    >
                      {order.payment.paymentMethod} •{' '}
                      {order.payment.status === 'PAID' ? 'Đã Thanh Toán' : 'Chờ Thanh Toán'}
                    </span>
                    <div className="text-xs font-mono text-muted mt-0.5">
                      {order.payment.transactionCode}
                    </div>
                  </td>
                  <td>{getOrderStatusPill(order.status)}</td>
                  <td>
                    <button
                      className="admin-btn admin-btn-outline admin-btn-xs"
                      onClick={() => onSelectOrder(order)}
                    >
                      <Eye size={13} className="mr-1" />
                      Chi tiết
                    </button>
                  </td>
                </tr>
              ))}
              {filteredOrders.length === 0 && (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-muted">
                    Không tìm thấy đơn hàng nào.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* DRAWER / MODAL CHI TIẾT ĐƠN HÀNG */}
      {selectedOrder && (
        <div className="admin-modal-backdrop" onClick={() => onSelectOrder(null)}>
          <div
            className="admin-modal-dialog admin-modal-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-modal-header">
              <div>
                <span className="admin-badge badge-green font-mono font-bold text-xs">
                  {selectedOrder.orderCode}
                </span>
                <h2 className="admin-modal-title mt-1">
                  Đơn Hàng: {selectedOrder.orderCode}
                </h2>
                <div className="text-xs text-muted mt-0.5">
                  Thời gian đặt: {new Date(selectedOrder.date).toLocaleString('vi-VN')}
                </div>
              </div>
              <button
                className="admin-modal-close"
                onClick={() => onSelectOrder(null)}
              >
                ✕
              </button>
            </div>

            <div className="admin-modal-body">
              {/* Row 1: Shipping Address & Payment info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div className="admin-doc-card">
                  <div className="admin-doc-header">
                    <span className="font-semibold text-sm flex items-center gap-1">
                      <MapPin size={14} className="text-leaf" /> Địa Chỉ Giao Hàng
                    </span>
                  </div>
                  <div className="p-3 text-sm text-ink space-y-1">
                    <div>Người nhận: <span className="font-semibold">{selectedOrder.receiverName}</span></div>
                    <div>Số điện thoại: <span className="font-mono">{selectedOrder.receiverPhone}</span></div>
                    <div className="text-muted text-xs">{selectedOrder.detailAddress}</div>
                  </div>
                </div>

                <div className="admin-doc-card">
                  <div className="admin-doc-header">
                    <span className="font-semibold text-sm flex items-center gap-1">
                      <CreditCard size={14} className="text-leaf" /> Giao Dịch Thanh Toán
                    </span>
                  </div>
                  <div className="p-3 text-sm text-ink space-y-1">
                    <div>Phương thức: <span className="font-semibold">{selectedOrder.payment.paymentMethod}</span></div>
                    <div>Mã GD: <span className="font-mono text-xs">{selectedOrder.payment.transactionCode}</span></div>
                    <div>Trạng thái: <span className="admin-badge badge-green text-xs font-bold">{selectedOrder.payment.status === 'PAID' ? 'Đã thanh toán' : 'Chờ thanh toán'}</span></div>
                    {selectedOrder.payment.paidAt && (
                      <div className="text-xs text-muted">
                        Thời gian: {new Date(selectedOrder.payment.paidAt).toLocaleString('vi-VN')}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Row 2: Items Table */}
              <div className="admin-card">
                <div className="admin-card-header pb-2">
                  <h3 className="admin-card-title text-sm">Danh Sách Nông Sản</h3>
                </div>
                <div className="admin-table-responsive">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Sản Phẩm</th>
                        <th>Nông Hộ Cung Cấp</th>
                        <th>Đơn Giá</th>
                        <th>Số Lượng</th>
                        <th>Thành Tiền</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedOrder.items.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <div className="flex items-center gap-2">
                              <img
                                src={item.productImage}
                                alt={item.productName}
                                className="w-10 h-10 rounded object-cover"
                              />
                              <span className="font-medium text-ink text-sm">{item.productName}</span>
                            </div>
                          </td>
                          <td className="text-xs text-muted">{item.vendorName}</td>
                          <td className="text-sm font-medium">{formatCurrency(item.price)}</td>
                          <td className="text-sm font-semibold">{item.quantity} {item.unit}</td>
                          <td className="text-sm font-bold text-leaf">
                            {formatCurrency(item.price * item.quantity)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Financial Summary */}
                <div className="p-4 bg-sand-light border-t space-y-1.5 text-sm text-right">
                  <div className="text-muted">
                    Phí vận chuyển:{' '}
                    <span className="font-semibold text-ink">+{formatCurrency(selectedOrder.shippingFee)}</span>
                  </div>
                  {selectedOrder.voucher && (
                    <div className="text-amber-700">
                      Voucher giảm giá ({selectedOrder.voucher.code}):{' '}
                      <span className="font-semibold">-{formatCurrency(selectedOrder.voucher.discountAmount)}</span>
                    </div>
                  )}
                  <div className="text-base font-bold text-leaf pt-1 border-t">
                    Khách Hàng Thanh Toán: {formatCurrency(selectedOrder.totalAmount)}
                  </div>
                </div>
              </div>

              {/* Đơn con theo nhà vườn */}
              {(selectedOrder.vendorOrders?.length ?? 0) > 0 && (
                <div className="admin-card mt-4">
                  <div className="admin-card-header pb-2">
                    <h3 className="admin-card-title text-sm">
                      Giao Hàng Theo Nhà Vườn ({selectedOrder.vendorOrders?.length} kiện)
                    </h3>
                  </div>
                  <div className="admin-table-responsive">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Mã Kiện</th>
                          <th>Nhà Vườn</th>
                          <th>Số Món</th>
                          <th>Tiền Kiện (gồm ship)</th>
                          <th>Trạng Thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(selectedOrder.vendorOrders ?? []).map((vo) => (
                          <tr key={vo.id}>
                            <td className="font-mono text-xs">{vo.code}</td>
                            <td className="text-sm font-medium text-ink">{vo.vendorName}</td>
                            <td className="text-sm">{vo.itemCount}</td>
                            <td className="text-sm font-semibold">{formatCurrency(vo.totalAmount)}</td>
                            <td>
                              {getOrderStatusPill(vo.status)}
                              {vo.cancelReason && (
                                <div className="text-xs text-muted mt-0.5">
                                  {vo.cancelledBy === 'VENDOR' ? 'Nhà vườn hủy' : 'Sàn hủy'}: {vo.cancelReason}
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Status Update Control */}
              <div className="mt-4 flex items-center justify-between p-3 bg-white rounded border">
                <span className="text-sm font-semibold text-ink">
                  Cập nhật trạng thái đơn hàng
                  {(selectedOrder.vendorOrders?.length ?? 0) > 1 ? ' (áp cho mọi kiện chuyển được)' : ''}:
                </span>
                <div className="flex gap-2">
                  {([
                    { key: 'PENDING', label: 'Chờ xác nhận' },
                    { key: 'CONFIRMED', label: 'Đã xác nhận' },
                    { key: 'PROCESSING', label: 'Đang chuẩn bị' },
                    { key: 'SHIPPING', label: 'Đang giao' },
                    { key: 'DELIVERED', label: 'Đã hoàn thành' },
                    { key: 'CANCELLED', label: 'Hủy đơn' },
                  ] as { key: OrderStatus; label: string }[]).map((st) => (
                    <button
                      key={st.key}
                      className={`admin-btn admin-btn-xs ${
                        selectedOrder.status === st.key ? 'admin-btn-primary' : 'admin-btn-outline'
                      }`}
                      onClick={() => onUpdateOrderStatus(selectedOrder.id, st.key)}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="admin-modal-footer">
              <button
                className="admin-btn admin-btn-outline"
                onClick={() => onSelectOrder(null)}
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
