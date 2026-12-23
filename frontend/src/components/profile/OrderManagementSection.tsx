import { useState, useMemo, useEffect, type FC } from 'react';
import { Download, ChevronLeft, ChevronRight, Inbox, Loader2, RefreshCw } from 'lucide-react';
import type { Order, OrderStatus, MetricCardData, UserProfile } from '../../types/profile';
import { shoppingService, UNIT_LABELS, type Order as BackendOrder } from '../../services/shoppingService';
import { addItem } from '../../services/cartSync';
import { ProfileMetrics } from './ProfileMetrics';
import { OrderFilterTabs } from './OrderFilterTabs';
import { OrderCard } from './OrderCard';
import { GpsTrackingModal } from './modals/GpsTrackingModal';
import { TraceabilityModal } from './modals/TraceabilityModal';
import { InvoiceModal } from './modals/InvoiceModal';
import { ReviewModal } from './modals/ReviewModal';
import { DriverContactModal } from './modals/DriverContactModal';
import { ExportStatementModal } from './modals/ExportStatementModal';
import { CancelOrderModal } from './modals/CancelOrderModal';
import './OrderManagementSection.css';

interface OrderManagementSectionProps {
  user?: UserProfile;
  onShowToast: (msg: string) => void;
}

const mapStatusToProfile = (
  rawStatus: string
): {
  status: OrderStatus;
  statusBadgeText: string;
  statusBadgeVariant: 'cold_delivering' | 'success_verified' | 'completed' | 'cancelled' | 'pending';
} => {
  const s = (rawStatus || '').toUpperCase();
  switch (s) {
    case 'PENDING':
      return {
        status: 'pending',
        statusBadgeText: 'Chờ xác nhận',
        statusBadgeVariant: 'pending',
      };
    case 'CONFIRMED':
      return {
        status: 'cold_delivering',
        statusBadgeText: 'Đã xác nhận đơn',
        statusBadgeVariant: 'cold_delivering',
      };
    case 'PROCESSING':
      return {
        status: 'cold_delivering',
        statusBadgeText: 'Đang đóng gói nông sản',
        statusBadgeVariant: 'cold_delivering',
      };
    case 'SHIPPING':
      return {
        status: 'cold_delivering',
        statusBadgeText: 'Đang vận chuyển chuỗi lạnh',
        statusBadgeVariant: 'cold_delivering',
      };
    case 'DELIVERED':
      return {
        status: 'completed',
        statusBadgeText: 'Giao hàng thành công',
        statusBadgeVariant: 'success_verified',
      };
    case 'CANCELLED':
      return {
        status: 'cancelled',
        statusBadgeText: 'Đã hủy đơn',
        statusBadgeVariant: 'cancelled',
      };
    default:
      return {
        status: 'all',
        statusBadgeText: rawStatus || 'Đang xử lý',
        statusBadgeVariant: 'pending',
      };
  }
};

const formatPaymentMethod = (method: string): string => {
  switch (method) {
    case 'COD':
      return 'Thanh toán COD';
    case 'VNPAY':
      return 'VNPAY-QR';
    case 'MOMO':
      return 'Ví MoMo';
    case 'BANK_TRANSFER':
      return 'Chuyển khoản';
    case 'CARD':
      return 'Thẻ thanh toán';
    case 'MOCK_ONLINE':
      return 'Thanh toán trực tuyến';
    default:
      return method || 'COD';
  }
};

const formatOrderDate = (dateStr: string): string => {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const now = new Date();
    const isToday =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();
    const timeStr = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    if (isToday) {
      return `Hôm nay, ${timeStr}`;
    }
    const dateFormatted = d.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    return `${dateFormatted} lúc ${timeStr}`;
  } catch {
    return dateStr;
  }
};

const formatPaymentStatus = (paymentStatus: string | undefined, method: string, paymentLabel: string): string => {
  const isCod = method === 'COD';
  switch (paymentStatus) {
    case 'SUCCESS':
      return `Đã thanh toán (${paymentLabel})`;
    case 'PENDING':
      return isCod ? 'Thanh toán khi nhận hàng' : `Chờ thanh toán (${paymentLabel})`;
    case 'FAILED':
      return 'Thanh toán thất bại';
    case 'CANCELLED':
      return 'Đã hủy thanh toán';
    case 'REFUNDED':
      return 'Đã hoàn tiền';
    default:
      return isCod ? 'Thanh toán khi nhận hàng' : 'Chờ thanh toán';
  }
};

// Khớp quy tắc backend: chỉ hủy được khi mọi kiện còn hiệu lực đang chờ xác nhận / đã xác nhận
const CANCELLABLE_STATUSES = ['PENDING', 'CONFIRMED'];
const canCustomerCancel = (bo: BackendOrder): boolean => {
  const parts = bo.vendorOrders ?? [];
  if (parts.length === 0) return CANCELLABLE_STATUSES.includes(bo.status);
  const active = parts.filter((vo) => vo.status !== 'CANCELLED');
  return active.length > 0 && active.every((vo) => CANCELLABLE_STATUSES.includes(vo.status));
};

const mapBackendOrderToProfileOrder = (bo: BackendOrder): Order => {
  const { status, statusBadgeText, statusBadgeVariant } = mapStatusToProfile(bo.status);
  const paymentLabel = formatPaymentMethod(bo.paymentMethod);
  const isDelivering = status === 'cold_delivering';

  return {
    id: String(bo.id),
    orderCode: bo.orderCode || `#NSV-${bo.id}`,
    orderDateText: formatOrderDate(bo.createdAt),
    deliveryDateText: bo.status === 'DELIVERED' ? formatOrderDate(bo.createdAt) : undefined,
    deliveryAddress: bo.shippingAddress || 'Địa chỉ giao hàng',
    recipientName: bo.receiverName || '',
    recipientPhone: bo.receiverPhone || '',
    paymentMethod: paymentLabel,
    paymentStatusText: formatPaymentStatus(bo.paymentStatus ?? bo.payment?.status, bo.paymentMethod, paymentLabel),
    status,
    statusBadgeText,
    statusBadgeVariant,
    freshnessScore: bo.status === 'DELIVERED' ? 99.8 : undefined,
    coldChainData: isDelivering
      ? {
          tempCelsius: 3.6,
          humidityPercent: 92,
          truckPlate: '29C-891.24',
          driverName: 'Đỗ Văn Tuấn',
          driverPhone: '0912 345 678',
          eta: 'Trong ngày hôm nay',
          isOptimal: true,
          gpsCoordinates: { lat: 21.0333, lng: 105.8167 },
        }
      : undefined,
    items: (bo.items || []).map((it, idx) => ({
      id: `${it.productId}-${it.variantId ?? 0}-${idx}`,
      productId: Number(it.productId),
      quantity: Number(it.quantity) || 1,
      unitPrice: Number(it.unitPrice) || 0,
      unit: it.unit || 'Kg',
      variantId: it.variantId ?? null,
      variantName: it.variantName ?? null,
      name: it.variantName ? `${it.productName} (${it.variantName})` : it.productName || 'Nông sản sạch',
      farm: it.vendorName || 'Nông trại liên kết NSV',
      quantityText: `${it.quantity} ${UNIT_LABELS[it.unit] || it.unit || 'phần'}`,
      price: Number(it.lineTotal || Number(it.unitPrice) * Number(it.quantity)),
      pricePerUnitText: `${Number(it.unitPrice).toLocaleString('vi-VN')} đ/${UNIT_LABELS[it.unit] || it.unit || 'đv'}`,
      imageUrl: it.imageUrl || null,
      imageType: 'veggie_combo',
      certBadge: { text: 'VietGAP', variant: 'vietgap' },
      tags: [{ text: 'Đóng gói chuỗi lạnh', variant: 'green' }],
    })),
    shipments: (bo.vendorOrders || []).map((vo) => {
      const s = mapStatusToProfile(vo.status);
      return {
        id: String(vo.id),
        code: vo.code,
        vendorName: vo.vendorName,
        statusText: s.statusBadgeText,
        statusVariant: s.statusBadgeVariant,
        cancelReason: vo.cancelReason,
        cancelledBy: vo.cancelledBy,
        totalAmount: Number(vo.totalAmount || 0),
        itemIds: (bo.items || []).flatMap((it, idx) =>
          it.vendorOrderId === vo.id ? [`${it.productId}-${it.variantId ?? 0}-${idx}`] : [],
        ),
      };
    }),
    totalAmount: Number(bo.totalAmount || 0),
    canPay:
      bo.paymentMethod === 'BANK_TRANSFER' &&
      bo.status !== 'CANCELLED' &&
      (bo.paymentStatus ?? bo.payment?.status) === 'PENDING',
    discountNote: bo.voucherCode
      ? `Đã áp dụng mã ${bo.voucherCode} (-${Number(bo.discountAmount || 0).toLocaleString('vi-VN')}đ)`
      : undefined,
    pointsAccumulated: Math.floor(Number(bo.totalAmount || 0) / 10000),
    canCancel: canCustomerCancel(bo),
  };
};

export const OrderManagementSection: FC<OrderManagementSectionProps> = ({
  user,
  onShowToast,
}) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<OrderStatus>('all');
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
  const [cancelOrder, setCancelOrder] = useState<Order | null>(null);

  // Fetch real orders from Backend
  // Chỉ cập nhật state sau khi có kết quả; lần tải đầu đã có isLoading = true sẵn
  const loadOrders = () =>
    shoppingService
      .getMyOrders()
      .then((data) => {
        const mapped = (data || []).map(mapBackendOrderToProfileOrder);
        setOrders(mapped);
      })
      .catch((err: unknown) => {
        console.warn('Không thể tải đơn hàng từ API:', err);
        setOrders([]);
        setError((err instanceof Error && err.message) || 'Không thể kết nối đến máy chủ để lấy lịch sử đơn hàng.');
      })
      .finally(() => {
        setIsLoading(false);
        setIsRefreshing(false);
      });

  const fetchOrders = (isManual = false) => {
    if (isManual) setIsRefreshing(true);
    else setIsLoading(true);
    setError(null);
    return loadOrders();
  };

  useEffect(() => {
    loadOrders();
  }, []);

  // Compute dynamic 4 Metric Cards
  const metricCards = useMemo<MetricCardData[]>(() => {
    const coldCount = orders.filter((o) => o.status === 'cold_delivering').length;
    const completedCount = orders.filter((o) => o.status === 'completed').length;
    const userPoints = user?.points ?? user?.loyaltyPoints ?? 0;

    return [
      {
        id: 'orders',
        title: 'TỔNG ĐƠN HÀNG',
        value: String(orders.length).padStart(2, '0'),
        unit: 'đơn',
        subtext: '🌿 100% Nông sản sạch',
        icon: 'cart',
        colorTheme: 'blue',
      },
      {
        id: 'cold_chain',
        title: 'CHUỖI LẠNH IOT',
        value: String(coldCount).padStart(2, '0'),
        unit: 'đang giao',
        subtext: coldCount > 0 ? '🟢 Duy trì 3.6°C chuẩn tươi' : 'Chưa có đơn đang giao',
        icon: 'cold',
        colorTheme: 'green',
      },
      {
        id: 'points',
        title: 'ĐIỂM SEN XANH',
        value: userPoints.toLocaleString('vi-VN'),
        unit: 'điểm',
        subtext: `Quy đổi: ${(userPoints * 100).toLocaleString('vi-VN')} đ`,
        icon: 'lotus',
        colorTheme: 'amber',
      },
      {
        id: 'completed',
        title: 'ĐƠN HOÀN TẤT',
        value: String(completedCount).padStart(2, '0'),
        unit: 'thành công',
        subtext: 'Đã giao và kiểm tra độ tươi',
        icon: 'voucher',
        colorTheme: 'slate',
      },
    ];
  }, [orders, user]);

  // Calculate dynamic order counts for tabs
  const orderCounts = useMemo(() => {
    return {
      all: orders.length,
      cold_delivering: orders.filter((o) => o.status === 'cold_delivering').length,
      pending: orders.filter((o) => o.status === 'pending').length,
      completed: orders.filter((o) => o.status === 'completed').length,
      cancelled: orders.filter((o) => o.status === 'cancelled').length,
    };
  }, [orders]);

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

  // Pagination logic
  const PAGE_SIZE = 5;
  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedOrders = useMemo(() => {
    const start = (safeCurrentPage - 1) * PAGE_SIZE;
    return filteredOrders.slice(start, start + PAGE_SIZE);
  }, [filteredOrders, safeCurrentPage]);

  const handleReorder = (order: Order) => {
    if (!order.items || order.items.length === 0) {
      onShowToast('Đơn hàng không có sản phẩm nào để mua lại.');
      return;
    }

    // Thêm ngay vào giỏ local (cộng dồn), đồng bộ server chạy nền; dòng không còn bán sẽ được báo sau khi đồng bộ
    let added = 0;
    for (const item of order.items) {
      const pId = item.productId || Number(item.id);
      const qty = item.quantity && item.quantity > 0 ? item.quantity : 1;
      if (!pId || isNaN(pId)) continue;
      addItem(
        {
          productId: pId,
          variantId: item.variantId ?? null,
          productName: item.name,
          variantName: item.variantName ?? null,
          imageUrl: item.imageUrl ?? null,
          unit: item.unit,
          unitPrice: item.unitPrice,
        },
        qty,
      );
      added++;
    }

    if (added > 0) {
      onShowToast(`Đã thêm ${added} món từ đơn ${order.orderCode} vào giỏ hàng!`);
    } else {
      onShowToast('Không thể thêm sản phẩm vào giỏ hàng. Vui lòng thử lại!');
    }
  };

  const handleReviewSubmit = (count: number) => {
    onShowToast(`Đã gửi đánh giá cho ${count} sản phẩm. Cảm ơn bạn!`);
  };

  // Lỗi được ném lại để modal hiện thông báo; thành công thì đóng modal và tải lại danh sách
  const handleCancelConfirm = async (order: Order, reason: string) => {
    await shoppingService.cancelOrder(Number(order.id), reason);
    setCancelOrder(null);
    onShowToast(`Đã hủy đơn hàng ${order.orderCode}.`);
    fetchOrders(true);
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

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button
            type="button"
            className="order-mgmt__refresh-btn"
            onClick={() => fetchOrders(true)}
            disabled={isRefreshing || isLoading}
            title="Làm mới danh sách đơn hàng"
          >
            <RefreshCw size={14} className={isRefreshing ? 'spin-icon' : ''} />
            <span>Làm mới</span>
          </button>

          <button
            type="button"
            className="order-mgmt__export-btn"
            onClick={() => setShowExportModal(true)}
          >
            <Download size={15} />
            <span>Xuất sao kê mua sắm</span>
          </button>
        </div>
      </div>

      {/* 2. Top Summary 4 Metric Cards */}
      <ProfileMetrics metrics={metricCards} />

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
        {isLoading ? (
          <div className="order-mgmt__loading">
            <Loader2 size={32} className="spin-icon" />
            <p>Đang tải danh sách đơn hàng thực tế từ hệ thống...</p>
          </div>
        ) : error ? (
          <div className="order-mgmt__error">
            <p>{error}</p>
            <button
              type="button"
              className="order-mgmt__btn-reset"
              onClick={() => fetchOrders(true)}
            >
              Thử tải lại
            </button>
          </div>
        ) : paginatedOrders.length > 0 ? (
          paginatedOrders.map((order) => (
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
              onCancelOrder={(o) => setCancelOrder(o)}
              onPayOrder={(o) => window.location.assign(`/order-success?id=${o.id}`)}
            />
          ))
        ) : (
          <div className="order-mgmt__empty">
            <Inbox size={42} className="text-gray" />
            <p>
              {searchQuery.trim() || activeTab !== 'all'
                ? 'Không tìm thấy đơn hàng nào trong danh mục này.'
                : 'Bạn chưa có đơn hàng nào trong tài khoản.'}
            </p>
            {orders.length > 0 && activeTab !== 'all' ? (
              <button
                type="button"
                className="order-mgmt__btn-reset"
                onClick={() => {
                  setActiveTab('all');
                  setSearchQuery('');
                }}
              >
                Xem tất cả {orders.length} đơn hàng
              </button>
            ) : (
              <button
                type="button"
                className="order-mgmt__btn-reset"
                onClick={() => {
                  window.location.href = '/products';
                }}
              >
                Mua sắm nông sản sạch ngay
              </button>
            )}
          </div>
        )}
      </div>

      {/* 5. Dynamic Pagination Bar */}
      {filteredOrders.length > 0 && (
        <div className="order-mgmt__pagination">
          <span className="order-mgmt__pagination-count">
            Hiển thị {paginatedOrders.length} trong số {filteredOrders.length} đơn hàng
          </span>

          {totalPages > 1 && (
            <div className="order-mgmt__pagination-pages">
              <button
                type="button"
                className="order-mgmt__page-arrow"
                disabled={safeCurrentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                aria-label="Trang trước"
              >
                <ChevronLeft size={16} />
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  className={`order-mgmt__page-num ${
                    safeCurrentPage === pageNum ? 'order-mgmt__page-num--active' : ''
                  }`}
                  onClick={() => setCurrentPage(pageNum)}
                >
                  {pageNum}
                </button>
              ))}

              <button
                type="button"
                className="order-mgmt__page-arrow"
                disabled={safeCurrentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Trang sau"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
      )}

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

      {cancelOrder && (
        <CancelOrderModal
          order={cancelOrder}
          onClose={() => setCancelOrder(null)}
          onConfirm={(reason) => handleCancelConfirm(cancelOrder, reason)}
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
