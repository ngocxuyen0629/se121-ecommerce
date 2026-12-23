import React, { useState } from 'react';
import {
  Users,
  MessageSquare,
  Star,
  Eye,
  EyeOff,
  Mail,
  Phone,
} from 'lucide-react';
import type { AdminUserItem, AdminReviewItem, UserRole, UserStatus } from '../../types/admin';
import './AdminCertReview.css';

// ===== Người dùng: nhãn hiển thị =====
const ROLE_LABEL: Record<UserRole, string> = {
  ADMIN: 'Quản trị viên',
  VENDOR: 'Nhà vườn',
  CUSTOMER: 'Khách mua hàng',
};
const ROLE_CLASS: Record<UserRole, string> = {
  ADMIN: 'bg-purple-100 text-purple-800',
  VENDOR: 'bg-amber-100 text-amber-800',
  CUSTOMER: 'bg-emerald-100 text-emerald-800',
};
const USER_STATUS: Record<UserStatus, { label: string; color: string }> = {
  ACTIVE: { label: 'Đang hoạt động', color: 'green' },
  BANNED: { label: 'Bị khóa', color: 'red' },
  INACTIVE: { label: 'Ngừng hoạt động', color: 'red' },
  PENDING: { label: 'Chờ kích hoạt', color: 'amber' },
};
const PROVIDER_LABEL: Record<string, string> = { LOCAL: 'Email', GOOGLE: 'Google', FACEBOOK: 'Facebook' };
const formatVnd = (v: number) => `${v.toLocaleString('vi-VN')}đ`;

interface AdminUserReviewSectionProps {
  users: AdminUserItem[];
  usersLoading?: boolean;
  usersError?: string | null;
  onReloadUsers?: () => void;
  /** Id admin đang đăng nhập: không hiện nút khóa cho chính mình */
  usersCurrentUserId?: number | null;
  reviews: AdminReviewItem[];
  onToggleUserStatus: (userId: number) => void;
  onToggleReviewStatus: (reviewId: number) => void | Promise<void>;
  /** Trạng thái tải danh sách đánh giá từ backend */
  reviewsLoading?: boolean;
  reviewsError?: string | null;
  onReloadReviews?: () => void;
}

export const AdminUserReviewSection: React.FC<AdminUserReviewSectionProps> = ({
  users,
  usersLoading = false,
  usersError = null,
  onReloadUsers,
  usersCurrentUserId = null,
  reviews,
  onToggleUserStatus,
  onToggleReviewStatus,
  reviewsLoading = false,
  reviewsError = null,
  onReloadReviews,
}) => {
  const [subTab, setSubTab] = useState<'users' | 'reviews'>('users');
  // Đánh giá đang gửi yêu cầu ẩn / hiện (chặn bấm lặp)
  const [togglingReviewId, setTogglingReviewId] = useState<number | null>(null);

  const handleToggleReview = async (reviewId: number) => {
    if (togglingReviewId !== null) return;
    setTogglingReviewId(reviewId);
    try {
      await onToggleReviewStatus(reviewId);
    } finally {
      setTogglingReviewId(null);
    }
  };

  return (
    <div className="admin-section-container">
      <div className="admin-section-header">
        <div>
          <h1 className="admin-page-title">Quản Trị Người Dùng & Kiểm Duyệt Đánh Giá</h1>
          <p className="admin-page-desc">
            Phân quyền tài khoản (Admin, Vendor, Customer) và kiểm duyệt phản hồi từ người tiêu dùng.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="admin-filter-bar">
        <div className="admin-tabs-list">
          <button
            className={`admin-tab-btn ${subTab === 'users' ? 'is-active' : ''}`}
            onClick={() => setSubTab('users')}
          >
            <Users size={15} className="mr-1 inline" />
            Tài Khoản Toàn Sàn ({users.length})
          </button>
          <button
            className={`admin-tab-btn ${subTab === 'reviews' ? 'is-active' : ''}`}
            onClick={() => setSubTab('reviews')}
          >
            <MessageSquare size={15} className="mr-1 inline" />
            Kiểm Duyệt Đánh Giá ({reviews.length})
          </button>
        </div>
      </div>

      {subTab === 'users' &&
        (usersLoading ? (
          <div className="acr-state">Đang tải danh sách người dùng...</div>
        ) : usersError ? (
          <div className="acr-state acr-state--error">
            {usersError}
            {onReloadUsers && (
              <div>
                <button type="button" className="admin-btn admin-btn-outline admin-btn-sm" onClick={onReloadUsers}>
                  Thử lại
                </button>
              </div>
            )}
          </div>
        ) : users.length === 0 ? (
          <div className="acr-state">Chưa có tài khoản nào.</div>
        ) : (
          <div className="admin-card">
            <div className="admin-table-responsive">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Người Dùng</th>
                    <th>Email & SĐT</th>
                    <th>Vai Trò</th>
                    <th>Đăng Nhập Bằng</th>
                    <th>Đơn Hàng / Chi Tiêu</th>
                    <th>Ngày Tham Gia</th>
                    <th>Trạng Thái</th>
                    <th>Hành Động</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const roles = u.roles && u.roles.length > 0 ? u.roles : [u.role];
                    const isAdmin = roles.includes('ADMIN');
                    const isSelf = usersCurrentUserId !== null && u.id === usersCurrentUserId;
                    const status = USER_STATUS[u.status] ?? { label: u.status, color: 'red' };
                    return (
                      <tr key={u.id} className="hover:bg-sand-light">
                        <td>
                          <div className="flex items-center gap-2">
                            {u.avatarUrl ? (
                              <img src={u.avatarUrl} alt={u.name} className="w-8 h-8 rounded-full object-cover" />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-leaf/20 flex items-center justify-center font-bold text-xs text-forest">
                                {u.name.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <div className="font-semibold text-ink text-sm">
                                {u.name}
                                {isSelf && <span className="text-xs text-muted font-normal"> (bạn)</span>}
                              </div>
                              {u.vendorName && u.vendorName !== u.name && (
                                <div className="text-xs text-muted">Gian hàng: {u.vendorName}</div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="text-xs text-ink flex items-center gap-1">
                            <Mail size={12} className="text-muted" /> {u.email || '—'}
                          </div>
                          <div className="text-xs text-muted flex items-center gap-1 mt-0.5">
                            <Phone size={12} className="text-muted" /> {u.phoneNumber || 'Chưa có SĐT'}
                          </div>
                        </td>
                        <td>
                          <div className="flex flex-wrap gap-1">
                            {roles.map((r) => (
                              <span key={r} className={`admin-tag-pill font-bold ${ROLE_CLASS[r]}`}>
                                {ROLE_LABEL[r]}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td>
                          <span className="text-xs text-muted">
                            {u.authProvider ? PROVIDER_LABEL[u.authProvider] ?? u.authProvider : '—'}
                          </span>
                        </td>
                        <td>
                          <div className="text-xs text-ink">{u.ordersCount ?? 0} đơn</div>
                          <div className="text-xs text-muted mt-0.5" title="Tiền hàng sau voucher của các đơn đã giao">
                            {formatVnd(u.totalSpent ?? 0)}
                          </div>
                        </td>
                        <td>
                          <span className="text-xs text-muted">
                            {u.createdAt ? new Date(u.createdAt).toLocaleDateString('vi-VN') : '—'}
                          </span>
                        </td>
                        <td>
                          <span className={`admin-status-badge badge-${status.color}`}>{status.label}</span>
                        </td>
                        <td>
                          {!isAdmin && !isSelf && (
                            <button
                              className={`admin-btn admin-btn-xs ${
                                u.status === 'ACTIVE' ? 'admin-btn-outline text-red-600' : 'admin-btn-primary'
                              }`}
                              onClick={() => onToggleUserStatus(u.id)}
                            >
                              {u.status === 'ACTIVE' ? 'Khoá tài khoản' : 'Mở khoá'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ))}

      {subTab === 'reviews' &&
        (reviewsLoading ? (
          <div className="acr-state">Đang tải danh sách đánh giá...</div>
        ) : reviewsError ? (
          <div className="acr-state acr-state--error">
            {reviewsError}
            {onReloadReviews && (
              <div>
                <button type="button" className="admin-btn admin-btn-outline admin-btn-sm" onClick={onReloadReviews}>
                  Thử lại
                </button>
              </div>
            )}
          </div>
        ) : reviews.length === 0 ? (
          <div className="acr-state">Chưa có đánh giá nào.</div>
        ) : (
          <div className="admin-reviews-list space-y-3">
            {reviews.map((r) => (
              <div key={r.id} className={`admin-card p-4 ${r.status === 'HIDDEN' ? 'opacity-70' : ''}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {r.customerAvatar ? (
                      <img
                        src={r.customerAvatar}
                        alt={r.customerName}
                        className="w-10 h-10 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-sand-light flex items-center justify-center font-bold text-sm">
                        {r.customerName.charAt(0)}
                      </div>
                    )}
                    <div>
                      <div className="font-semibold text-ink text-sm">
                        {r.customerName}
                        {r.status === 'HIDDEN' && (
                          <span className="admin-status-badge badge-red ml-2">Đã ẩn</span>
                        )}
                      </div>
                      <div className="text-xs text-muted">
                        Đánh giá cho sản phẩm: <span className="font-medium text-leaf">{r.productName}</span>
                        {r.vendorName ? ` (${r.vendorName})` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center text-amber-500">
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star
                          key={idx}
                          size={14}
                          fill={idx < r.rating ? 'currentColor' : 'none'}
                          className={idx < r.rating ? 'text-amber-500' : 'text-slate-300'}
                        />
                      ))}
                      <span className="text-xs font-bold text-ink ml-1">{r.rating}/5</span>
                    </div>

                    <button
                      className="admin-btn admin-btn-outline admin-btn-xs"
                      disabled={togglingReviewId !== null}
                      onClick={() => void handleToggleReview(r.id)}
                    >
                      {togglingReviewId === r.id ? (
                        'Đang lưu...'
                      ) : r.status === 'VISIBLE' ? (
                        <>
                          <EyeOff size={13} className="mr-1" />
                          Ẩn đánh giá
                        </>
                      ) : (
                        <>
                          <Eye size={13} className="mr-1" />
                          Hiện đánh giá
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {r.comment ? (
                  <p className="mt-2 text-sm text-ink bg-sand-light p-3 rounded">"{r.comment}"</p>
                ) : (
                  <p className="mt-2 text-sm text-muted italic bg-sand-light p-3 rounded">(Không có nhận xét)</p>
                )}
                {r.status === 'HIDDEN' && (
                  <div className="text-xs text-red-600 mt-1">
                    Đang ẩn khỏi trang sản phẩm và không tính vào điểm trung bình
                    {r.hiddenAt ? ` · từ ${new Date(r.hiddenAt).toLocaleString('vi-VN')}` : ''}
                    {r.hiddenReason ? ` · Lý do: ${r.hiddenReason}` : ''}
                  </div>
                )}
                <div className="text-xs text-muted mt-1 text-right">
                  {new Date(r.createdAt).toLocaleString('vi-VN')}
                </div>
              </div>
            ))}
          </div>
        ))}
    </div>
  );
};
