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
import type { AdminUserItem, AdminReviewItem } from '../../types/admin';

interface AdminUserReviewSectionProps {
  users: AdminUserItem[];
  reviews: AdminReviewItem[];
  onToggleUserStatus: (userId: number) => void;
  onToggleReviewStatus: (reviewId: number) => void;
}

export const AdminUserReviewSection: React.FC<AdminUserReviewSectionProps> = ({
  users,
  reviews,
  onToggleUserStatus,
  onToggleReviewStatus,
}) => {
  const [subTab, setSubTab] = useState<'users' | 'reviews'>('users');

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

      {subTab === 'users' && (
        <div className="admin-card">
          <div className="admin-table-responsive">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Người Dùng</th>
                  <th>Email & SĐT</th>
                  <th>Vai Trò</th>
                  <th>Phương Thức Đăng Nhập</th>
                  <th>Ngày Tham Gia</th>
                  <th>Trạng Thái</th>
                  <th>Hành Động</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-sand-light">
                    <td>
                      <div className="flex items-center gap-2">
                        {u.avatarUrl ? (
                          <img
                            src={u.avatarUrl}
                            alt={u.name}
                            className="w-8 h-8 rounded-full object-cover"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-leaf/20 flex items-center justify-center font-bold text-xs text-forest">
                            {u.name.charAt(0)}
                          </div>
                        )}
                        <span className="font-semibold text-ink text-sm">{u.name}</span>
                      </div>
                    </td>
                    <td>
                      <div className="text-xs text-ink flex items-center gap-1">
                        <Mail size={12} className="text-muted" /> {u.email}
                      </div>
                      <div className="text-xs text-muted flex items-center gap-1 mt-0.5">
                        <Phone size={12} className="text-muted" /> {u.phoneNumber}
                      </div>
                    </td>
                    <td>
                      <span
                        className={`admin-tag-pill font-bold ${
                          u.role === 'ADMIN'
                            ? 'bg-purple-100 text-purple-800'
                            : u.role === 'VENDOR'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {u.role === 'ADMIN' ? 'Quản trị viên' : u.role === 'VENDOR' ? 'Hộ nông dân' : 'Khách mua hàng'}
                      </span>
                    </td>
                    <td>
                      <span className="text-xs font-mono text-muted">{u.authProvider}</span>
                    </td>
                    <td>
                      <span className="text-xs text-muted">
                        {new Date(u.createdAt).toLocaleDateString('vi-VN')}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`admin-status-badge badge-${
                          u.status === 'ACTIVE' ? 'green' : 'red'
                        }`}
                      >
                        {u.status === 'ACTIVE' ? 'Đang hoạt động' : 'Bị khóa'}
                      </span>
                    </td>
                    <td>
                      {u.role !== 'ADMIN' && (
                        <button
                          className={`admin-btn admin-btn-xs ${
                            u.status === 'ACTIVE'
                              ? 'admin-btn-outline text-red-600'
                              : 'admin-btn-primary'
                          }`}
                          onClick={() => onToggleUserStatus(u.id)}
                        >
                          {u.status === 'ACTIVE' ? 'Khoá tài khoản' : 'Mở khoá'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'reviews' && (
        <div className="admin-reviews-list space-y-3">
          {reviews.map((r) => (
            <div key={r.id} className="admin-card p-4">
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
                    <div className="font-semibold text-ink text-sm">{r.customerName}</div>
                    <div className="text-xs text-muted">
                      Đánh giá cho sản phẩm: <span className="font-medium text-leaf">{r.productName}</span> ({r.vendorName})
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
                    onClick={() => onToggleReviewStatus(r.id)}
                  >
                    {r.status === 'VISIBLE' ? (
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

              <p className="mt-2 text-sm text-ink bg-sand-light p-3 rounded">
                "{r.comment}"
              </p>
              <div className="text-xs text-muted mt-1 text-right">
                {new Date(r.createdAt).toLocaleString('vi-VN')}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
