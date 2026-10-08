import { useState, useMemo, type FC } from 'react';
import { Download, ChevronLeft, ChevronRight, Inbox } from 'lucide-react';
import type { Order, OrderStatus } from '../../types/profile';
import { mockMetricCards, mockOrders } from '../../data/mockProfileData';
import { ProfileMetrics } from './ProfileMetrics';
import { OrderFilterTabs } from './OrderFilterTabs';
import { OrderCard } from './OrderCard';
import { GpsTrackingModal } from './modals/GpsTrackingModal';
import { TraceabilityModal } from './modals/TraceabilityModal';
import { InvoiceModal } from './modals/InvoiceModal';
import { ReviewModal } from './modals/ReviewModal';
import { DriverContactModal } from './modals/DriverContactModal';
import { ExportStatementModal } from './modals/ExportStatementModal';
import './OrderManagementSection.css';

interface OrderManagementSectionProps {
  onShowToast: (msg: string) => void;
  onAddToCartCount: (count: number) => void;
}

export const OrderManagementSection: FC<OrderManagementSectionProps> = ({
  onShowToast,
  onAddToCartCount,
}) => {
  const [orders] = useState<Order[]>(mockOrders);
  const [activeTab, setActiveTab] = useState<OrderStatus>('cold_delivering');
  const [searchQuery, setSearchQuery] = useState('');
  const [timeRange, setTimeRange] = useState('30d');
  const [currentPage, setCurrentPage] = useState(1);

  // Modal states
  const [gpsOrder, setGpsOrder] = useState<Order | null>(null);
  const [traceabilityOrder, setTraceabilityOrder] = useState<Order | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [reviewOrder, setReviewOrder] = useState<Order | null>(null);
  const [driverContactOrder, setDriverContactOrder] = useState<Order | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);

  // Calculate order counts for tabs
  const orderCounts = useMemo(() => {
    return {
      all: 28,
      cold_delivering: 1,
      pending: 0,
      completed: 25,
      cancelled: 2,
    };
  }, []);

  // Filter orders
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      // Filter by tab
      if (activeTab === 'cold_delivering' && order.status !== 'cold_delivering') return false;
      if (activeTab === 'completed' && order.status !== 'completed') return false;
      if (activeTab === 'pending' && order.status !== 'pending') return false;
      if (activeTab === 'cancelled' && order.status !== 'cancelled') return false;

      // Filter by search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesCode = order.orderCode.toLowerCase().includes(q);
        const matchesItems = order.items.some(
          (item) => item.name.toLowerCase().includes(q) || item.farm.toLowerCase().includes(q)
        );
        if (!matchesCode && !matchesItems) return false;
      }

      return true;
    });
  }, [orders, activeTab, searchQuery]);

  const handleReorder = (order: Order) => {
    onAddToCartCount(order.items.length);
    onShowToast(`Đã thêm ${order.items.length} món từ đơn ${order.orderCode} vào giỏ hàng!`);
  };

  const handleReviewSubmit = (stars: number) => {
    onShowToast(`Đã gửi đánh giá ${stars} sao thành công! Nhận +20 điểm Sen Xanh.`);
  };

  const handleDriverMessage = (msg: string) => {
    onShowToast(`Đã chuyển lời nhắn: "${msg}" tới tài xế.`);
  };

  return (
    <section className="order-mgmt">
      {/* 1. Page Section Header & Export button */}
      <div className="order-mgmt__header">
        <div className="order-mgmt__title-area">
          <h1 className="order-mgmt__title">Quản lý đơn hàng &amp; Lịch sử mua sắm</h1>
          <p className="order-mgmt__subtitle">
            Theo dõi thời gian thực quy trình thu hoạch, đóng gói và vận chuyển chuỗi lạnh.
          </p>
        </div>

        <button
          type="button"
          className="order-mgmt__export-btn"
          onClick={() => setShowExportModal(true)}
        >
          <Download size={15} />
          <span>Xuất sao kê mua sắm</span>
        </button>
      </div>

      {/* 2. Top Summary 4 Metric Cards */}
      <ProfileMetrics metrics={mockMetricCards} />

      {/* 3. Filter Tabs & Search Bar */}
      <OrderFilterTabs
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
          setCurrentPage(1);
        }}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        timeRange={timeRange}
        onTimeRangeChange={setTimeRange}
        orderCounts={orderCounts}
        onOpenFilterModal={() => onShowToast('Bộ lọc nâng cao: Đã hiển thị tất cả tùy chọn lọc.')}
      />

      {/* 4. Orders List */}
      <div className="order-mgmt__list">
        {filteredOrders.length > 0 ? (
          filteredOrders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              onTrackGPS={(o) => setGpsOrder(o)}
              onContactDriver={(o) => setDriverContactOrder(o)}
              onViewTraceability={(o) => setTraceabilityOrder(o)}
              onViewInvoice={(o) => setInvoiceOrder(o)}
              onReviewOrder={(o) => setReviewOrder(o)}
              onReorder={handleReorder}
              onViewDetails={(o) => onShowToast(`Chi tiết đơn hàng ${o.orderCode}`)}
            />
          ))
        ) : (
          <div className="order-mgmt__empty">
            <Inbox size={42} className="text-gray" />
            <p>Không tìm thấy đơn hàng nào trong danh mục này.</p>
            <button
              type="button"
              className="order-mgmt__btn-reset"
              onClick={() => {
                setActiveTab('all');
                setSearchQuery('');
              }}
            >
              Xem tất cả 28 đơn hàng
            </button>
          </div>
        )}
      </div>

      {/* 5. Pagination Bar */}
      <div className="order-mgmt__pagination">
        <span className="order-mgmt__pagination-count">
          Hiển thị {filteredOrders.length} trong số 28 đơn hàng nông sản
        </span>

        <div className="order-mgmt__pagination-pages">
          <button
            type="button"
            className="order-mgmt__page-arrow"
            disabled={currentPage === 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            aria-label="Trang trước"
          >
            <ChevronLeft size={16} />
          </button>

          <button
            type="button"
            className={`order-mgmt__page-num ${currentPage === 1 ? 'order-mgmt__page-num--active' : ''}`}
            onClick={() => setCurrentPage(1)}
          >
            1
          </button>
          <button
            type="button"
            className={`order-mgmt__page-num ${currentPage === 2 ? 'order-mgmt__page-num--active' : ''}`}
            onClick={() => setCurrentPage(2)}
          >
            2
          </button>
          <button
            type="button"
            className={`order-mgmt__page-num ${currentPage === 3 ? 'order-mgmt__page-num--active' : ''}`}
            onClick={() => setCurrentPage(3)}
          >
            3
          </button>

          <button
            type="button"
            className="order-mgmt__page-arrow"
            disabled={currentPage === 3}
            onClick={() => setCurrentPage((p) => Math.min(3, p + 1))}
            aria-label="Trang sau"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Modals */}
      {gpsOrder && (
        <GpsTrackingModal
          order={gpsOrder}
          onClose={() => setGpsOrder(null)}
          onCallDriver={(phone) => onShowToast(`Đang kết nối cuộc gọi tới tài xế: ${phone}`)}
        />
      )}

      {traceabilityOrder && (
        <TraceabilityModal
          order={traceabilityOrder}
          onClose={() => setTraceabilityOrder(null)}
        />
      )}

      {invoiceOrder && (
        <InvoiceModal
          order={invoiceOrder}
          onClose={() => setInvoiceOrder(null)}
        />
      )}

      {reviewOrder && (
        <ReviewModal
          order={reviewOrder}
          onClose={() => setReviewOrder(null)}
          onSubmitReview={handleReviewSubmit}
        />
      )}

      {driverContactOrder && (
        <DriverContactModal
          order={driverContactOrder}
          onClose={() => setDriverContactOrder(null)}
          onSendMessage={handleDriverMessage}
        />
      )}

      {showExportModal && (
        <ExportStatementModal
          onClose={() => setShowExportModal(false)}
          onExport={(fmt, range) =>
            onShowToast(`Đã xuất báo cáo sao kê ${fmt.toUpperCase()} (${range}) thành công!`)
          }
        />
      )}
    </section>
  );
};
