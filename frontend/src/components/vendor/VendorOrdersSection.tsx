import { useCallback, useEffect, useState, type FC } from 'react';
import {
  Ban,
  CheckCircle2,
  ClipboardList,
  ImageOff,
  LoaderCircle,
  MapPin,
  PackageOpen,
  Phone,
  RefreshCw,
  Truck,
  User,
} from 'lucide-react';
import { UNIT_LABELS, formatVnd, type OrderStatus } from '../../services/shoppingService';
import {
  ORDER_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
  vendorOrderService,
  type VendorOrder,
  type VendorOrderCounts,
} from '../../services/vendorOrderService';
import './VendorProducts.css';
import './VendorOrders.css';

type Filter = 'ALL' | OrderStatus;

const FILTERS: Filter[] = ['ALL', 'PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPING', 'DELIVERED', 'CANCELLED'];
const PAGE_SIZE = 10;

/** Bước tiếp theo nhà vườn có thể làm ở mỗi trạng thái */
const NEXT_STEP: Partial<Record<OrderStatus, { status: OrderStatus; label: string; toast: string }>> = {
  PENDING: { status: 'CONFIRMED', label: 'Xác nhận đơn', toast: 'Đã xác nhận đơn' },
  CONFIRMED: { status: 'PROCESSING', label: 'Bắt đầu chuẩn bị hàng', toast: 'Đơn đã chuyển sang đang chuẩn bị' },
  PROCESSING: { status: 'SHIPPING', label: 'Giao cho vận chuyển', toast: 'Đơn đã chuyển sang đang giao' },
  SHIPPING: { status: 'DELIVERED', label: 'Xác nhận đã giao', toast: 'Đơn đã giao thành công' },
};

const CANCELLABLE: OrderStatus[] = ['PENDING', 'CONFIRMED', 'PROCESSING'];
const NEEDS_PAYMENT: OrderStatus[] = ['PROCESSING', 'SHIPPING', 'DELIVERED'];

const QUICK_REASONS = ['Hết hàng', 'Nông sản không đạt chất lượng để giao', 'Không giao được đến khu vực này'];

const formatDateTime = (iso?: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
};

const formatQty = (q: number) => Number(q).toLocaleString('vi-VN', { maximumFractionDigits: 2 });

/** Đơn chuyển khoản chưa nhận tiền thì chưa được chuẩn bị / giao */
const waitingForPayment = (o: VendorOrder, next: OrderStatus) =>
  o.paymentMethod === 'BANK_TRANSFER' && o.paymentStatus !== 'SUCCESS' && NEEDS_PAYMENT.includes(next);

export const VendorOrdersSection: FC = () => {
  const [filter, setFilter] = useState<Filter>('ALL');
  const [orders, setOrders] = useState<VendorOrder[]>([]);
  const [counts, setCounts] = useState<VendorOrderCounts | null>(null);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [cancelTarget, setCancelTarget] = useState<VendorOrder | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const refreshCounts = useCallback(() => {
    vendorOrderService.counts().then(setCounts).catch(() => undefined);
  }, []);

  // Tải lại trang đầu mỗi khi đổi tab hoặc bấm Làm mới; bỏ kết quả cũ nếu người dùng đã chuyển tab khác
  useEffect(() => {
    let active = true;
    vendorOrderService
      .list(filter === 'ALL' ? null : filter, 0, PAGE_SIZE)
      .then((res) => {
        if (!active) return;
        setOrders(res.content);
        setPage(0);
        setTotalPages(res.totalPages);
        setLoadError(null);
      })
      .catch((err) => active && setLoadError(err instanceof Error ? err.message : 'Không tải được đơn hàng'))
      .finally(() => active && setLoading(false));
    vendorOrderService
      .counts()
      .then((c) => active && setCounts(c))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [filter, reloadKey]);

  const reload = (f: Filter) => {
    setLoading(true);
    setFilter(f);
    setReloadKey((k) => k + 1);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const res = await vendorOrderService.list(filter === 'ALL' ? null : filter, page + 1, PAGE_SIZE);
      setOrders((list) => [...list, ...res.content.filter((o) => !list.some((x) => x.id === o.id))]);
      setPage(res.page);
      setTotalPages(res.totalPages);
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Không tải thêm được đơn hàng');
    } finally {
      setLoadingMore(false);
    }
  };

  const changeStatus = async (o: VendorOrder, status: OrderStatus, reason?: string) => {
    setBusyId(o.id);
    try {
      const updated = await vendorOrderService.updateStatus(o.id, status, reason);
      // Giữ đơn trong danh sách hiện tại (kể cả khi đang lọc) để thấy ngay trạng thái mới
      setOrders((list) => list.map((x) => (x.id === updated.id ? updated : x)));
      refreshCounts();
      return updated;
    } finally {
      setBusyId(null);
    }
  };

  const advance = async (o: VendorOrder) => {
    const step = NEXT_STEP[o.status];
    if (!step) return;
    try {
      await changeStatus(o, step.status);
      setToast(step.toast);
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Cập nhật thất bại');
    }
  };

  const openCancel = (o: VendorOrder) => {
    setCancelTarget(o);
    setCancelReason('');
    setCancelError(null);
  };

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    const reason = cancelReason.trim();
    if (!reason) {
      setCancelError('Vui lòng nhập lý do để báo cho khách hàng');
      return;
    }
    try {
      await changeStatus(cancelTarget, 'CANCELLED', reason);
      setToast(
        cancelTarget.paymentStatus === 'SUCCESS'
          ? 'Đã hủy đơn, hệ thống đã tạo yêu cầu hoàn tiền cho khách'
          : 'Đã hủy đơn',
      );
      setCancelTarget(null);
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : 'Hủy đơn thất bại');
    }
  };

  const countOf = (f: Filter) => (counts ? (f === 'ALL' ? counts.all : counts.byStatus[f] ?? 0) : null);

  return (
    <>
      <header className="vendor-channel__page-head">
        <div>
          <h1 className="vendor-channel__page-title">Đơn hàng</h1>
          <p className="vendor-channel__page-desc">
            Đơn của khách được tách theo từng nhà vườn. Bạn chỉ xử lý phần nông sản của gian hàng mình.
          </p>
        </div>
        <button
          type="button"
          className="vendor-channel__btn vendor-channel__btn--ghost"
          onClick={() => reload(filter)}
          disabled={loading}
        >
          <RefreshCw size={16} /> Làm mới
        </button>
      </header>

      <section className="vendor-channel__panel vprod-list">
        <div className="vprod-tabs" role="tablist" aria-label="Lọc theo trạng thái">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={filter === f}
              className={`vprod-tab ${filter === f ? 'vprod-tab--on' : ''}`}
              onClick={() => reload(f)}
            >
              {f === 'ALL' ? 'Tất cả' : ORDER_STATUS_LABEL[f]}
              {countOf(f) !== null && <span className="vprod-tab__count">{countOf(f)}</span>}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="vprod-state">
            <LoaderCircle size={26} className="vendor-channel__spinner" />
            <span>Đang tải đơn hàng...</span>
          </div>
        ) : loadError ? (
          <div className="vprod-state vprod-state--error">{loadError}</div>
        ) : orders.length === 0 ? (
          <div className="vprod-state">
            <span className="vendor-channel__center-icon">
              <ClipboardList size={26} />
            </span>
            <strong>{filter === 'ALL' ? 'Gian hàng chưa có đơn hàng' : 'Không có đơn ở trạng thái này'}</strong>
            {filter === 'ALL' && <span>Khi khách đặt nông sản của bạn, đơn sẽ hiện ở đây.</span>}
          </div>
        ) : (
          <div className="vord-list">
            {orders.map((o) => {
              const step = NEXT_STEP[o.status];
              const busy = busyId === o.id;
              const blocked = step ? waitingForPayment(o, step.status) : false;
              return (
                <article key={o.id} className={`vord-card vord-card--${o.status.toLowerCase()}`}>
                  <header className="vord-card__head">
                    <div className="vord-card__code">
                      <strong>{o.code}</strong>
                      <span className="vord-meta">Đặt lúc {formatDateTime(o.createdAt)}</span>
                    </div>
                    <span className={`vord-status vord-status--${o.status.toLowerCase()}`}>
                      {ORDER_STATUS_LABEL[o.status]}
                    </span>
                  </header>

                  <div className="vord-card__body">
                    <ul className="vord-items">
                      {o.items.map((it, idx) => (
                        <li key={`${it.productId}-${it.variantId ?? 0}-${idx}`} className="vord-item">
                          {it.imageUrl ? (
                            <img className="vprod-thumb" src={it.imageUrl} alt="" />
                          ) : (
                            <span className="vprod-thumb vprod-thumb--empty" aria-hidden="true">
                              <ImageOff size={18} />
                            </span>
                          )}
                          <div className="vord-item__info">
                            <span className="vord-item__name">
                              {it.productName}
                              {it.variantName ? <span className="vord-meta"> · {it.variantName}</span> : null}
                            </span>
                            <span className="vord-meta">
                              {formatQty(it.quantity)} {UNIT_LABELS[it.unit] ?? it.unit} × {formatVnd(it.unitPrice)}
                            </span>
                          </div>
                          <span className="vord-item__total">{formatVnd(it.lineTotal)}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="vord-side">
                      <div className="vord-receiver">
                        <span>
                          <User size={14} /> {o.receiverName}
                        </span>
                        <span>
                          <Phone size={14} /> <a href={`tel:${o.receiverPhone}`}>{o.receiverPhone}</a>
                        </span>
                        <span>
                          <MapPin size={14} /> {o.shippingAddress}
                        </span>
                        {o.note && <span className="vord-note">Ghi chú: {o.note}</span>}
                      </div>

                      <dl className="vord-sum">
                        <div>
                          <dt>Tiền hàng</dt>
                          <dd>{formatVnd(o.subtotal)}</dd>
                        </div>
                        {o.discountAmount > 0 && (
                          <div>
                            <dt>Voucher sàn</dt>
                            <dd>-{formatVnd(o.discountAmount)}</dd>
                          </div>
                        )}
                        <div>
                          <dt>Phí vận chuyển</dt>
                          <dd>{o.shippingFee > 0 ? formatVnd(o.shippingFee) : 'Miễn phí'}</dd>
                        </div>
                        <div className="vord-sum__total">
                          <dt>Khách trả</dt>
                          <dd>{formatVnd(o.totalAmount)}</dd>
                        </div>
                      </dl>
                      <span className={`vord-pay ${o.paymentStatus === 'SUCCESS' ? 'vord-pay--paid' : ''}`}>
                        {PAYMENT_METHOD_LABEL[o.paymentMethod] ?? o.paymentMethod} ·{' '}
                        {o.paymentStatus === 'SUCCESS'
                          ? 'Đã thanh toán'
                          : o.paymentStatus === 'REFUNDED'
                            ? 'Đã hoàn tiền'
                            : 'Chưa thanh toán'}
                      </span>
                    </div>
                  </div>

                  {o.status === 'CANCELLED' ? (
                    <footer className="vord-card__foot vord-card__foot--cancelled">
                      <Ban size={15} />
                      <span>
                        {o.cancelledBy === 'ADMIN' ? 'Sàn đã hủy đơn' : o.cancelledBy === 'CUSTOMER' ? 'Khách hàng đã hủy đơn' : 'Bạn đã hủy đơn'}
                        {o.cancelledAt ? ` lúc ${formatDateTime(o.cancelledAt)}` : ''}
                        {o.cancelReason ? `. Lý do: ${o.cancelReason}` : ''}
                      </span>
                    </footer>
                  ) : o.status === 'DELIVERED' ? (
                    <footer className="vord-card__foot vord-card__foot--done">
                      <CheckCircle2 size={15} />
                      <span>Đã giao lúc {formatDateTime(o.deliveredAt)}</span>
                    </footer>
                  ) : (
                    <footer className="vord-card__foot">
                      {blocked && <span className="vord-hint">Đơn chuyển khoản, chờ khách thanh toán trước khi chuẩn bị hàng.</span>}
                      <div className="vord-actions">
                        {CANCELLABLE.includes(o.status) && (
                          <button
                            type="button"
                            className="vendor-channel__btn vendor-channel__btn--ghost vord-btn"
                            disabled={busy}
                            onClick={() => openCancel(o)}
                          >
                            Hủy đơn
                          </button>
                        )}
                        {step && (
                          <button
                            type="button"
                            className="vendor-channel__btn vendor-channel__btn--primary vord-btn"
                            disabled={busy || blocked}
                            onClick={() => void advance(o)}
                          >
                            {busy ? (
                              <LoaderCircle size={16} className="vendor-channel__spinner" />
                            ) : step.status === 'SHIPPING' ? (
                              <Truck size={16} />
                            ) : step.status === 'PROCESSING' ? (
                              <PackageOpen size={16} />
                            ) : (
                              <CheckCircle2 size={16} />
                            )}
                            {step.label}
                          </button>
                        )}
                      </div>
                    </footer>
                  )}
                </article>
              );
            })}

            {page + 1 < totalPages && (
              <div className="vord-more">
                <button
                  type="button"
                  className="vendor-channel__btn vendor-channel__btn--ghost"
                  disabled={loadingMore}
                  onClick={() => void loadMore()}
                >
                  {loadingMore ? 'Đang tải...' : 'Xem thêm đơn'}
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {cancelTarget && (
        <div className="vprod-modal-backdrop" onClick={() => setCancelTarget(null)}>
          <div
            className="vprod-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="vord-cancel-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="vord-cancel-title" className="vprod-group__title">
              Hủy đơn {cancelTarget.code}?
            </h2>
            <p className="vendor-channel__card-text">
              Chỉ phần nông sản của gian hàng bạn bị hủy, phần của nhà vườn khác vẫn giao bình thường.
              {cancelTarget.paymentStatus === 'SUCCESS'
                ? ` Khách đã thanh toán nên sẽ được hoàn ${formatVnd(cancelTarget.totalAmount)}.`
                : ''}
            </p>
            <div className="vord-reasons">
              {QUICK_REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`vord-reason ${cancelReason === r ? 'vord-reason--on' : ''}`}
                  onClick={() => {
                    setCancelReason(r);
                    setCancelError(null);
                  }}
                >
                  {r}
                </button>
              ))}
            </div>
            <label className="vord-label" htmlFor="vord-cancel-reason">
              Lý do hủy (khách hàng sẽ thấy)
            </label>
            <textarea
              id="vord-cancel-reason"
              className={`vprod-input ${cancelError ? 'vprod-input--error' : ''}`}
              rows={3}
              maxLength={500}
              value={cancelReason}
              onChange={(e) => {
                setCancelReason(e.target.value);
                setCancelError(null);
              }}
            />
            {cancelError && <span className="vprod-field-error">{cancelError}</span>}
            <div className="vprod-modal__actions">
              <button
                type="button"
                className="vendor-channel__btn vendor-channel__btn--ghost"
                onClick={() => setCancelTarget(null)}
              >
                Quay lại
              </button>
              <button
                type="button"
                className="vendor-channel__btn vprod-btn-danger"
                disabled={busyId === cancelTarget.id}
                onClick={() => void confirmCancel()}
              >
                <Ban size={16} /> Hủy đơn
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="vprod-toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
};

export default VendorOrdersSection;
