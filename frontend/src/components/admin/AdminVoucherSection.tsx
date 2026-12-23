import React, { useState } from 'react';
import {
  Plus,
  CheckCircle2,
  Tag,
  Sparkles,
  Percent,
  DollarSign,
  Calendar,
  Users,
  ShoppingBag,
  TicketPercent,
  X,
  Eye,
  Pencil,
  Trash2,
} from 'lucide-react';
import type { AdminVoucherItem, DiscountType } from '../../types/admin';
import './AdminCertReview.css';

interface AdminVoucherSectionProps {
  vouchers: AdminVoucherItem[];
  loading?: boolean;
  error?: string | null;
  onReload?: () => void;
  onCreateVoucher: (newVoucher: Omit<AdminVoucherItem, 'id' | 'usedCount'>) => void;
  onToggleVoucherStatus: (voucherId: number) => void;
  onUpdateVoucher: (voucherId: number, data: Omit<AdminVoucherItem, 'id' | 'usedCount'>) => void;
  onDeleteVoucher: (voucherId: number) => void;
}

// LocalDateTime của backend (giờ địa phương, không kèm múi giờ) → giá trị cho input datetime-local
const toLocalInput = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// Ngược lại: gửi đúng giờ địa phương, KHÔNG đổi sang UTC vì backend lưu LocalDateTime. Trống = không giới hạn.
// Không sửa ô thời gian thì giữ nguyên giá trị đã tải (input chỉ chính xác tới phút).
const toLocalDateTime = (input: string, loaded: string | null | undefined) => {
  if (!input) return null;
  if (loaded && toLocalInput(loaded) === input) return loaded;
  return input.length === 16 ? `${input}:00` : input;
};

// Dữ liệu cũ có thể lưu 0 cho ô bỏ trống: cũng là không giới hạn
const isUnlimited = (v: number | null) => v === null || v <= 0;

const formatPeriod = (start: string | null, end: string | null) => {
  const date = (v: string) => new Date(v).toLocaleDateString('vi-VN');
  if (!start && !end) return 'Không giới hạn';
  if (!start) return `Đến ${date(end!)}`;
  return `${date(start)} → ${end ? date(end) : 'Không giới hạn'}`;
};

export const AdminVoucherSection: React.FC<AdminVoucherSectionProps> = ({
  vouchers,
  loading,
  error,
  onReload,
  onCreateVoucher,
  onToggleVoucherStatus,
  onUpdateVoucher,
  onDeleteVoucher,
}) => {
  const [showCreateModal, setShowCreateModal] = useState(false);
  // Voucher đang sửa (null = tạo mới)
  const [editingVoucher, setEditingVoucher] = useState<AdminVoucherItem | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [discountType, setDiscountType] = useState<DiscountType>('PERCENT');
  const [discountValue, setDiscountValue] = useState<number | ''>('');
  const [minOrderAmount, setMinOrderAmount] = useState<number | ''>('');
  const [maxDiscountAmount, setMaxDiscountAmount] = useState<number | ''>('');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [usageLimit, setUsageLimit] = useState<number | ''>('');
  const [voucherStatus, setVoucherStatus] = useState<'ACTIVE' | 'PAUSED'>('ACTIVE');

  const formatCurrency = (val: number | '' | undefined | null) => {
    if (!val || isNaN(Number(val))) return '0 ₫';
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(Number(val));
  };

  const handleOpenModal = () => {
    setCode('');
    setName('');
    setDiscountType('PERCENT');
    setDiscountValue('');
    setMinOrderAmount('');
    setMaxDiscountAmount('');
    setStartAt('');
    setEndAt('');
    setUsageLimit('');
    setVoucherStatus('ACTIVE');
    setEditingVoucher(null);
    setShowCreateModal(true);
  };

  // Mở lại modal tạo với dữ liệu voucher có sẵn để sửa
  const handleOpenEdit = (v: AdminVoucherItem) => {
    setCode(v.code);
    setName(v.name);
    setDiscountType(v.discountType);
    setDiscountValue(v.discountValue);
    setMinOrderAmount(v.minOrderAmount || '');
    setMaxDiscountAmount(v.maxDiscountAmount || '');
    setStartAt(toLocalInput(v.startAt));
    setEndAt(toLocalInput(v.endAt));
    setUsageLimit(v.usageLimit || '');
    setVoucherStatus(v.status === 'ACTIVE' ? 'ACTIVE' : 'PAUSED');
    setEditingVoucher(v);
    setShowCreateModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      alert('Vui lòng nhập đầy đủ mã và tên voucher!');
      return;
    }
    if (discountValue === '' || Number(discountValue) <= 0) {
      alert('Vui lòng nhập giá trị giảm giá hợp lệ!');
      return;
    }
    if (startAt && endAt && new Date(endAt) <= new Date(startAt)) {
      alert('Ngày hết hạn phải sau ngày bắt đầu!');
      return;
    }
    const payload = {
      code: code.trim().toUpperCase(),
      name: name.trim(),
      discountType,
      discountValue: Number(discountValue),
      // Bỏ trống = không giới hạn (null), không gửi 0
      minOrderAmount: Number(minOrderAmount) || null,
      maxDiscountAmount: Number(maxDiscountAmount) || null,
      startAt: toLocalDateTime(startAt, editingVoucher?.startAt),
      endAt: toLocalDateTime(endAt, editingVoucher?.endAt),
      usageLimit: Number(usageLimit) || null,
      status: voucherStatus,
    };
    if (editingVoucher) {
      onUpdateVoucher(editingVoucher.id, payload);
    } else {
      onCreateVoucher(payload);
    }
    setShowCreateModal(false);
  };

  return (
    <div className="admin-section-container">
      <div className="admin-section-header">
        <div>
          <h1 className="admin-page-title">Quản Lý Mã Giảm Giá</h1>
          <p className="admin-page-desc">
            Cấu hình mã ưu đãi kích cầu tiêu dùng nông sản sạch, ngân sách khuyến mãi và số lượt áp dụng.
          </p>
        </div>
        <button
          className="admin-btn admin-btn-primary"
          onClick={handleOpenModal}
        >
          <Plus size={16} className="mr-1" />
          Tạo Voucher Mới
        </button>
      </div>

      {/* Vouchers Grid */}
      {loading ? (
        <div className="acr-state">Đang tải danh sách mã giảm giá...</div>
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
      ) : vouchers.length === 0 ? (
        <div className="acr-state">Chưa có mã giảm giá nào. Bấm "Tạo Voucher Mới" để thêm.</div>
      ) : (
      <div className="admin-voucher-grid">
        {vouchers.map((v) => {
          const usedPct = v.usageLimit && v.usageLimit > 0 ? Math.round((v.usedCount / v.usageLimit) * 100) : 0;
          return (
            <div key={v.id} className="admin-voucher-card">
              <div className="admin-voucher-card-top">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="admin-voucher-code-badge">{v.code}</span>
                    <span
                      className={`admin-status-badge badge-${
                        v.status === 'ACTIVE'
                          ? 'green'
                          : v.status === 'EXPIRED'
                          ? 'red'
                          : 'amber'
                      }`}
                    >
                      {v.status === 'ACTIVE' && 'Đang chạy'}
                      {v.status === 'EXPIRED' && 'Hết hạn'}
                      {v.status === 'PAUSED' && 'Tạm dừng'}
                    </span>
                  </div>
                  <h3 className="font-bold text-ink mt-2 text-base">{v.name}</h3>
                </div>
              </div>

              <div className="admin-voucher-card-body">
                <div className="text-sm font-semibold text-leaf">
                  Giảm:{' '}
                  {v.discountType === 'PERCENT'
                    ? `${v.discountValue}% (Tối đa: ${isUnlimited(v.maxDiscountAmount) ? 'Không giới hạn' : formatCurrency(v.maxDiscountAmount)})`
                    : formatCurrency(v.discountValue)}
                </div>
                <div className="text-xs text-muted mt-1">
                  Đơn tối thiểu: <span className="font-medium text-ink">{formatCurrency(v.minOrderAmount)}</span>
                </div>
                <div className="text-xs text-muted mt-0.5">
                  Thời hạn: {formatPeriod(v.startAt, v.endAt)}
                </div>

                {/* Progress bar of usage */}
                <div className="mt-3">
                  <div className="flex justify-between text-xs text-muted mb-1">
                    <span>Đã dùng: {v.usedCount} / {isUnlimited(v.usageLimit) ? 'Không giới hạn' : v.usageLimit}</span>
                    {!isUnlimited(v.usageLimit) && <span className="font-semibold text-ink">{usedPct}%</span>}
                  </div>
                  <div className="admin-cat-progress-track">
                    <div
                      className="admin-cat-progress-fill bg-leaf"
                      style={{ width: `${Math.min(100, usedPct)}%` }}
                    ></div>
                  </div>
                </div>
              </div>

              <div className="admin-voucher-card-footer gap-1.5">
                <button
                  className="admin-btn admin-btn-outline admin-btn-xs"
                  onClick={() => handleOpenEdit(v)}
                  title="Sửa voucher"
                >
                  <Pencil size={12} className="mr-1" />
                  Sửa
                </button>
                <button
                  className="admin-btn admin-btn-outline admin-btn-xs text-red-600"
                  onClick={() => onDeleteVoucher(v.id)}
                  title="Xóa voucher"
                >
                  <Trash2 size={12} className="mr-1" />
                  Xóa
                </button>
                <button
                  className="admin-btn admin-btn-outline admin-btn-xs"
                  onClick={() => onToggleVoucherStatus(v.id)}
                >
                  {v.status === 'ACTIVE' ? 'Tạm Dừng Mã' : 'Kích Hoạt'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* MODAL TẠO VOUCHER MỚI (PREMIUM REDESIGNED WITH LIVE TICKET PREVIEW) */}
      {showCreateModal && (
        <div className="admin-modal-backdrop" onClick={() => setShowCreateModal(false)}>
          <div
            className="admin-modal-dialog admin-modal-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="admin-modal-header">
              <div className="flex items-center gap-3">
                <div className="admin-modal-header-icon">
                  <TicketPercent size={22} />
                </div>
                <div className="admin-modal-header-text">
                  <h2 className="admin-modal-title">
                    {editingVoucher ? 'Chỉnh Sửa Mã Giảm Giá' : 'Tạo Chương Trình Mã Giảm Giá'}
                  </h2>
                  <span className="admin-modal-subtitle">
                    {editingVoucher
                      ? `Cập nhật voucher ${editingVoucher.code} (đã dùng ${editingVoucher.usedCount} lượt)`
                      : 'Khởi tạo voucher ưu đãi mua sắm nông sản sạch toàn sàn'}
                  </span>
                </div>
              </div>
              <button
                className="admin-modal-close-btn"
                onClick={() => setShowCreateModal(false)}
                title="Đóng modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="admin-modal-body">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Left Column: Form Inputs (7 Cols) */}
                  <div className="lg:col-span-7 space-y-4">
                    {/* Row 1: Code and Discount Type */}
                    <div className="admin-form-grid-2">
                      <div className="admin-form-group">
                        <label className="admin-form-label">
                          <span>MÃ CODE VOUCHER</span>
                          <span className="admin-form-label-required">*</span>
                        </label>
                        <div className="admin-input-group">
                          <Tag size={16} className="admin-input-icon" />
                          <input
                            type="text"
                            className="admin-form-input font-mono uppercase font-bold"
                            placeholder="VD: AGRIFRESH50..."
                            value={code}
                            onChange={(e) => setCode(e.target.value.toUpperCase())}
                            readOnly={!!editingVoucher}
                            required
                          />
                        </div>
                        <span className="admin-form-hint">
                          {/* Đơn hàng lưu mã dạng chuỗi nên không cho đổi mã khi sửa */}
                          {editingVoucher ? 'Không thể đổi mã sau khi tạo' : 'Mã khách hàng nhập vào khi thanh toán'}
                        </span>
                      </div>

                      <div className="admin-form-group">
                        <label className="admin-form-label">HÌNH THỨC GIẢM GIÁ</label>
                        <div className="admin-pill-segmented">
                          <button
                            type="button"
                            className={`admin-pill-opt ${discountType === 'PERCENT' ? 'is-selected' : ''}`}
                            onClick={() => setDiscountType('PERCENT')}
                          >
                            <Percent size={14} />
                            <span>Theo %</span>
                          </button>
                          <button
                            type="button"
                            className={`admin-pill-opt ${discountType === 'FIXED' ? 'is-selected' : ''}`}
                            onClick={() => setDiscountType('FIXED')}
                          >
                            <DollarSign size={14} />
                            <span>Số Tiền (đ)</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Row 2: Program Name */}
                    <div className="admin-form-group">
                      <label className="admin-form-label">
                        <span>TÊN CHƯƠNG TRÌNH KHUYẾN MÃI</span>
                        <span className="admin-form-label-required">*</span>
                      </label>
                      <div className="admin-input-group">
                        <Sparkles size={16} className="admin-input-icon" />
                        <input
                          type="text"
                          className="admin-form-input"
                          placeholder="VD: Tuần lễ nông sản hữu cơ, Giảm giá đặc sản OCOP..."
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    {/* Row 3: Discount Value & Max Discount */}
                    <div className="admin-form-grid-2">
                      <div className="admin-form-group">
                        <label className="admin-form-label">
                          <span>GIÁ TRỊ GIẢM ({discountType === 'PERCENT' ? '%' : 'VNĐ'})</span>
                          <span className="admin-form-label-required">*</span>
                        </label>
                        <div className="admin-input-group">
                          {discountType === 'PERCENT' ? (
                            <Percent size={16} className="admin-input-icon" />
                          ) : (
                            <DollarSign size={16} className="admin-input-icon" />
                          )}
                          <input
                            type="number"
                            className="admin-form-input font-bold"
                            placeholder={discountType === 'PERCENT' ? 'VD: 15' : 'VD: 50000'}
                            value={discountValue}
                            onChange={(e) => setDiscountValue(e.target.value === '' ? '' : Number(e.target.value))}
                            min={1}
                            max={discountType === 'PERCENT' ? 100 : undefined}
                            required
                          />
                        </div>
                      </div>

                      <div className="admin-form-group">
                        <label className="admin-form-label">
                          <span>GIẢM TỐI ĐA (VNĐ)</span>
                        </label>
                        <div className="admin-input-group">
                          <DollarSign size={16} className="admin-input-icon" />
                          <input
                            type="number"
                            className="admin-form-input"
                            placeholder="VD: 50000"
                            value={maxDiscountAmount}
                            onChange={(e) => setMaxDiscountAmount(e.target.value === '' ? '' : Number(e.target.value))}
                            step={1000}
                            min={0}
                          />
                        </div>
                        <span className="admin-form-hint">Bỏ trống = không giới hạn</span>
                      </div>
                    </div>

                    {/* Row 4: Min Order & Usage Limit */}
                    <div className="admin-form-grid-2">
                      <div className="admin-form-group">
                        <label className="admin-form-label">
                          <span>ĐƠN HÀNG TỐI THIỂU (VNĐ)</span>
                        </label>
                        <div className="admin-input-group">
                          <ShoppingBag size={16} className="admin-input-icon" />
                          <input
                            type="number"
                            className="admin-form-input"
                            placeholder="VD: 200000"
                            value={minOrderAmount}
                            onChange={(e) => setMinOrderAmount(e.target.value === '' ? '' : Number(e.target.value))}
                            step={10000}
                            min={0}
                          />
                        </div>
                      </div>

                      <div className="admin-form-group">
                        <label className="admin-form-label">
                          <span>SỐ LƯỢT DÙNG TỐI ĐA</span>
                        </label>
                        <div className="admin-input-group">
                          <Users size={16} className="admin-input-icon" />
                          <input
                            type="number"
                            className="admin-form-input"
                            placeholder="VD: 500"
                            value={usageLimit}
                            onChange={(e) => setUsageLimit(e.target.value === '' ? '' : Number(e.target.value))}
                            min={1}
                          />
                        </div>
                        <span className="admin-form-hint">Bỏ trống = không giới hạn</span>
                      </div>
                    </div>

                    {/* Row 5: Start & End Date */}
                    <div className="admin-form-grid-2">
                      <div className="admin-form-group">
                        <label className="admin-form-label">NGÀY BẮT ĐẦU</label>
                        <div className="admin-input-group">
                          <Calendar size={16} className="admin-input-icon" />
                          <input
                            type="datetime-local"
                            className="admin-form-input text-xs"
                            value={startAt}
                            onChange={(e) => setStartAt(e.target.value)}
                          />
                        </div>
                        <span className="admin-form-hint">Bỏ trống = áp dụng ngay</span>
                      </div>

                      <div className="admin-form-group">
                        <label className="admin-form-label">NGÀY HẾT HẠN</label>
                        <div className="admin-input-group">
                          <Calendar size={16} className="admin-input-icon" />
                          <input
                            type="datetime-local"
                            className="admin-form-input text-xs"
                            value={endAt}
                            onChange={(e) => setEndAt(e.target.value)}
                          />
                        </div>
                        <span className="admin-form-hint">Bỏ trống = không hết hạn</span>
                      </div>
                    </div>

                    {/* Row 6: Status Selector Cards */}
                    <div className="admin-form-group">
                      <label className="admin-form-label">TRẠNG THÁI KHỞI TẠO</label>
                      <div className="admin-status-radio-grid">
                        <div
                          className={`admin-status-radio-card ${voucherStatus === 'ACTIVE' ? 'is-active' : ''}`}
                          onClick={() => setVoucherStatus('ACTIVE')}
                        >
                          <span className="admin-status-dot-active" />
                          <div>
                            <div className="font-semibold text-xs text-ink">Hoạt Động</div>
                            <div className="text-[11px] text-muted">Kích hoạt ngay trên sàn</div>
                          </div>
                        </div>

                        <div
                          className={`admin-status-radio-card ${voucherStatus === 'PAUSED' ? 'is-active' : ''}`}
                          onClick={() => setVoucherStatus('PAUSED')}
                        >
                          <span className="admin-status-dot-inactive" />
                          <div>
                            <div className="font-semibold text-xs text-ink">Tạm Dừng</div>
                            <div className="text-[11px] text-muted">Chưa áp dụng vào giỏ hàng</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Live Interactive Preview Ticket (5 Cols) */}
                  <div className="lg:col-span-5 flex flex-col justify-start">
                    <div className="admin-preview-container sticky top-4">
                      <div className="admin-preview-header">
                        <span className="flex items-center gap-1.5 text-leaf font-bold">
                          <Eye size={14} /> Bản Xem Trước Trực Quan
                        </span>
                        <span className="admin-tag-pill bg-white text-ink font-semibold">Khách Hàng Thấy</span>
                      </div>

                      {/* Live Coupon Ticket Card */}
                      <div className="admin-live-ticket">
                        <div className="flex items-center justify-between">
                          <span className="admin-live-ticket-code">
                            <Tag size={13} /> {code || 'CODE_VOUCHER'}
                          </span>
                          <span className="text-[11px] font-bold text-leaf bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                            {voucherStatus === 'ACTIVE' ? 'Đang Mở' : 'Tạm Dừng'}
                          </span>
                        </div>

                        <div className="admin-live-ticket-discount">
                          {discountType === 'PERCENT'
                            ? `GIẢM ${discountValue ? `${discountValue}%` : '--%'}`
                            : `GIẢM ${discountValue ? formatCurrency(discountValue) : '-- ₫'}`}
                        </div>

                        <div className="text-sm font-semibold text-ink line-clamp-1">
                          {name || 'Tên chương trình ưu đãi'}
                        </div>

                        <div className="admin-live-ticket-meta">
                          <div>
                            • Đơn tối thiểu:{' '}
                            <strong className="text-ink">{minOrderAmount ? formatCurrency(minOrderAmount) : '0 ₫'}</strong>
                          </div>
                          {discountType === 'PERCENT' && (
                            <div>
                              • Giảm tối đa:{' '}
                              <strong className="text-leaf">{maxDiscountAmount ? formatCurrency(maxDiscountAmount) : 'Không giới hạn'}</strong>
                            </div>
                          )}
                          <div>
                            • Hiệu lực:{' '}
                            <span className="font-mono text-xs">
                              {formatPeriod(startAt, endAt)}
                            </span>
                          </div>
                          <div>
                            • Ngân sách giới hạn: <strong>{usageLimit ? `${usageLimit} lượt sử dụng` : 'Không giới hạn'}</strong>
                          </div>
                        </div>
                      </div>

                      {/* Simulation calculation box */}
                      <div className="p-3 bg-white rounded-xl border border-dashed border-leaf/40 text-xs text-muted space-y-1">
                        <div className="font-bold text-ink flex items-center gap-1">
                          <Sparkles size={12} className="text-leaf" /> Ví dụ áp dụng:
                        </div>
                        <div>
                          Nếu khách mua đơn hàng <strong>{formatCurrency((Number(minOrderAmount) || 0) + 100000)}</strong>:
                        </div>
                        <div className="text-leaf font-semibold">
                          Khách được giảm:{' '}
                          {discountType === 'PERCENT'
                            ? formatCurrency(
                                maxDiscountAmount
                                  ? Math.min(
                                      Number(maxDiscountAmount),
                                      (((Number(minOrderAmount) || 0) + 100000) * (Number(discountValue) || 0)) / 100
                                    )
                                  : (((Number(minOrderAmount) || 0) + 100000) * (Number(discountValue) || 0)) / 100
                              )
                            : formatCurrency(Number(discountValue) || 0)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="admin-modal-footer">
                <button
                  type="button"
                  className="admin-btn admin-btn-outline"
                  onClick={() => setShowCreateModal(false)}
                >
                  Hủy bỏ
                </button>
                <button type="submit" className="admin-btn admin-btn-primary">
                  <CheckCircle2 size={16} className="mr-1.5" />
                  {editingVoucher ? 'Lưu Thay Đổi' : 'Kích Hoạt & Lưu Voucher'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
