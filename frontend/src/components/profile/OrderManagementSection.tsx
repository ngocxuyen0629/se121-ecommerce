import { useState, useMemo, useEffect, type FC } from 'react';
import { ChevronLeft, ChevronRight, Inbox, Loader2, RefreshCw } from 'lucide-react';
import type { Order, OrderStatus, MetricCardData } from '../../types/profile';
import { shoppingService, UNIT_LABELS, type Order as BackendOrder } from '../../services/shoppingService';
import { addItem } from '../../services/cartSync';
import { ProfileMetrics } from './ProfileMetrics';
import { OrderFilterTabs } from './OrderFilterTabs';
import { OrderCard } from './OrderCard';
import { ReviewModal } from './modals/ReviewModal';
import { CancelOrderModal } from './modals/CancelOrderModal';
import './OrderManagementSection.css';

interface OrderManagementSectionProps {
  onShowToast: (msg: string) => void;
  onPayOrder?: (orderId: number) => void;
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
        statusBadgeText: 'Đang giao hàng',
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
  const paymentStatus = bo.paymentStatus ?? bo.payment?.status;

  return {
    id: String(bo.id),
    orderCode: bo.orderCode || `#NSV-${bo.id}`,
    orderDateText: formatOrderDate(bo.createdAt),
    deliveryAddress: bo.shippingAddress || 'Địa chỉ giao hàng',
    recipientName: bo.receiverName || '',
    recipientPhone: bo.receiverPhone || '',
    paymentMethod: paymentLabel,
    paymentStatusText: formatPaymentStatus(paymentStatus, bo.paymentMethod, paymentLabel),
    status,
    statusBadgeText,
    statusBadgeVariant,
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
    discountNote: bo.voucherCode
      ? `Đã áp dụng mã ${bo.voucherCode} (-${Number(bo.discountAmount || 0).toLocaleString('vi-VN')}đ)`
      : undefined,
    canCancel: canCustomerCancel(bo),
    canPay: bo.paymentMethod === 'BANK_TRANSFER' && paymentStatus === 'PENDING' && bo.status !== 'CANCELLED',
  };
};

export const OrderManagementSection: FC<OrderManagementSectionProps> = ({
  onShowToast,
  onPayOrder,
}) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<OrderStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  // Modal states
  const [reviewOrder, setReviewOrder] = useState<Order | null>(null);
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

  // 4 thẻ tổng quan, tính hoàn toàn từ danh sách đơn thật
  const metricCards = useMemo<MetricCardData[]>(() => {
    const inProgressCount = orders.filter((o) => o.status === 'cold_delivering').length;
    const completedCount = orders.filter((o) => o.status === 'completed').length;
    const pendingCount = orders.filter((o) => o.status === 'pending').length;
    const totalSpent = orders
      .filter((o) => o.status === 'completed')
      .reduce((sum, o) => sum + o.totalAmount, 0);

    return [
      {
        id: 'orders',
        title: 'TỔNG ĐƠN HÀNG',
        value: String(orders.length).padStart(2, '0'),
        unit: 'đơn',
        subtext: pendingCount > 0 ? `${pendingCount} đơn chờ xác nhận` : 'Không có đơn chờ xác nhận',
        icon: 'cart',
        colorTheme: 'blue',
      },
      {
        id: 'in_progress',
        title: 'ĐANG XỬ LÝ & GIAO',
        value: String(inProgressCount).padStart(2, '0'),
        unit: 'đơn',
        subtext: inProgressCount > 0 ? 'Đã xác nhận, đóng gói hoặc đang giao' : 'Chưa có đơn đang giao',
        icon: 'cart',
        colorTheme: 'green',
      },
      {
        id: 'spent',
        title: 'ĐÃ CHI TIÊU',
        value: totalSpent.toLocaleString('vi-VN'),
        unit: 'đ',
        subtext: 'Tổng tiền các đơn đã giao',
        icon: 'voucher',
        colorTheme: 'amber',
      },
      {
        id: 'completed',
        title: 'ĐƠN HOÀN TẤT',
        value: String(completedCount).padStart(2, '0'),
        unit: 'thành công',
        subtext: 'Đã giao thành công',
        icon: 'voucher',
        colorTheme: 'slate',
      },
    ];
  }, [orders]);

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

  return (
    <section className="order-mgmt">
      {/* 1. Page Section Header & Export button */}
      <div className="order-mgmt__header">
        <div className="order-mgmt__title-area">
          <h1 className="order-mgmt__title">Quản lý đơn hàng &amp; Lịch sử mua sắm</h1>
          <p className="order-mgmt__subtitle">
            Theo dõi trạng thái các đơn hàng bạn đã đặt.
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
        orderCounts={orderCounts}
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
              onReviewOrder={(o) => setReviewOrder(o)}
              onReorder={handleReorder}
              onCancelOrder={(o) => setCancelOrder(o)}
              onPayOrder={onPayOrder && ((o) => onPayOrder(Number(o.id)))}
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
      {reviewOrder && (
        <ReviewModal
          order={reviewOrder}
          onClose={() => setReviewOrder(null)}
          onSubmitReview={handleReviewSubmit}
        />
      )}

      {cancelOrder && (
        <CancelOrderModal
          order={cancelOrder}
          onClose={() => setCancelOrder(null)}
          onConfirm={(reason) => handleCancelConfirm(cancelOrder, reason)}
        />
      )}
    </section>
  );
};
