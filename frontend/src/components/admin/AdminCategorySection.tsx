import React, { useState } from 'react';
import {
  Layers,
  Plus,
  CheckCircle2,
  FolderPlus,
  Edit2,
  Tag,
  Eye,
  X,
  Sparkles,
  Search,
  Trash2,
} from 'lucide-react';
import type { AdminCategoryItem, AdminProductItem } from '../../types/admin';

interface AdminCategorySectionProps {
  categories: AdminCategoryItem[];
  products: AdminProductItem[];
  onCreateCategory: (cat: Omit<AdminCategoryItem, 'id' | 'productsCount'>) => void;
  onUpdateCategory: (id: number, updated: Partial<AdminCategoryItem>) => void;
  onToggleCategoryStatus: (categoryId: number) => void;
  onDeleteCategory: (categoryId: number) => void;
}

export const AdminCategorySection: React.FC<AdminCategorySectionProps> = ({
  categories,
  products,
  onCreateCategory,
  onUpdateCategory,
  onToggleCategoryStatus,
  onDeleteCategory,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<AdminCategoryItem | null>(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catStatus, setCatStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');

  const filteredCategories = categories.filter((c) => {
    const matchesStatus = filterStatus === 'ALL' || c.status === filterStatus;
    const matchesSearch =
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const handleOpenCreate = () => {
    setEditingCategory(null);
    setCatName('');
    setCatDesc('');
    setCatStatus('ACTIVE');
    setShowModal(true);
  };

  const handleOpenEdit = (cat: AdminCategoryItem) => {
    setEditingCategory(cat);
    setCatName(cat.name);
    setCatDesc(cat.description);
    setCatStatus(cat.status);
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) {
      alert('Vui lòng nhập tên danh mục!');
      return;
    }

    if (editingCategory) {
      onUpdateCategory(editingCategory.id, {
        name: catName.trim(),
        description: catDesc.trim(),
        imageUrl: editingCategory.imageUrl, // form không sửa ảnh: gửi lại ảnh đang có
        status: catStatus,
      });
    } else {
      onCreateCategory({
        name: catName.trim(),
        description: catDesc.trim() || 'Nhóm nông sản tươi ngon, nguồn gốc an toàn',
        status: catStatus,
      });
    }

    setShowModal(false);
    setEditingCategory(null);
    setCatName('');
    setCatDesc('');
    setCatStatus('ACTIVE');
  };

  return (
    <div className="admin-section-container">
      {/* Header */}
      <div className="admin-section-header">
        <div>
          <h1 className="admin-page-title">Quản Lý Danh Mục Nông Sản</h1>
          <p className="admin-page-desc">
            Thiết lập cấu trúc phân loại sản phẩm toàn sàn: Rau củ quả, trái cây OCOP, nông dược và gạo hữu cơ.
          </p>
        </div>
        <button className="admin-btn admin-btn-primary" onClick={handleOpenCreate}>
          <FolderPlus size={16} className="mr-1.5" />
          Tạo Danh Mục Mới
        </button>
      </div>

      {/* Summary KPI Cards for Categories */}
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">TỔNG DANH MỤC</span>
            <div className="admin-kpi-icon-box bg-emerald">
              <Layers size={20} />
            </div>
          </div>
          <div className="admin-kpi-value">{categories.length}</div>
          <div className="admin-kpi-subtext neutral">
            Nhóm sản phẩm đang cấu hình
          </div>
        </div>

        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">ĐANG MỞ HIỂN THỊ</span>
            <div className="admin-kpi-icon-box bg-blue">
              <CheckCircle2 size={20} />
            </div>
          </div>
          <div className="admin-kpi-value text-leaf">
            {categories.filter((c) => c.status === 'ACTIVE').length}
          </div>
          <div className="admin-kpi-subtext positive">
            Hiển thị trên menu mua hàng của khách
          </div>
        </div>

        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">TẠM ẨN / CHUẨN BỊ</span>
            <div className="admin-kpi-icon-box bg-amber">
              <Layers size={20} />
            </div>
          </div>
          <div className="admin-kpi-value text-amber-700">
            {categories.filter((c) => c.status === 'INACTIVE').length}
          </div>
          <div className="admin-kpi-subtext neutral">
            Đang ẩn khỏi khách hàng
          </div>
        </div>

        <div className="admin-kpi-card">
          <div className="admin-kpi-top">
            <span className="admin-kpi-label">SẢN PHẨM LIÊN KẾT</span>
            <div className="admin-kpi-icon-box bg-purple">
              <Plus size={20} />
            </div>
          </div>
          <div className="admin-kpi-value">{products.length}</div>
          <div className="admin-kpi-subtext neutral">
            Tổng số nông sản đang thuộc các danh mục
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="admin-filter-bar">
        <div className="admin-tabs-list">
          <button
            className={`admin-tab-btn ${filterStatus === 'ALL' ? 'is-active' : ''}`}
            onClick={() => setFilterStatus('ALL')}
          >
            Tất cả ({categories.length})
          </button>
          <button
            className={`admin-tab-btn ${filterStatus === 'ACTIVE' ? 'is-active' : ''}`}
            onClick={() => setFilterStatus('ACTIVE')}
          >
            Đang hoạt động ({categories.filter((c) => c.status === 'ACTIVE').length})
          </button>
          <button
            className={`admin-tab-btn ${filterStatus === 'INACTIVE' ? 'is-active' : ''}`}
            onClick={() => setFilterStatus('INACTIVE')}
          >
            Tạm ẩn ({categories.filter((c) => c.status === 'INACTIVE').length})
          </button>
        </div>

        <div className="admin-filter-search">
          <Search size={15} className="admin-filter-search-icon" />
          <input
            type="text"
            placeholder="Tìm theo tên danh mục, mô tả..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="admin-input-sm"
          />
        </div>
      </div>

      {/* Categories Table */}
      <div className="admin-card">
        <div className="admin-table-responsive">
          <table className="admin-table">
            <thead>
              <tr>
                <th style={{ width: '80px' }}>ID</th>
                <th>Tên Danh Mục</th>
                <th>Mô Tả Danh Mục</th>
                <th>Số Nông Sản Thuộc Nhóm</th>
                <th>Trạng Thái</th>
                <th>Thao Tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredCategories.map((cat) => {
                const linkedCount = products.filter((p) => p.categoryId === cat.id).length;
                return (
                  <tr key={cat.id} className="hover:bg-sand-light">
                    <td className="font-mono text-xs text-muted">#{cat.id}</td>
                    <td>
                      <div className="font-bold text-ink flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 text-leaf flex items-center justify-center font-bold">
                          <Layers size={16} />
                        </div>
                        <span className="text-sm font-semibold">{cat.name}</span>
                      </div>
                    </td>
                    <td>
                      <div className="text-sm text-muted max-w-md line-clamp-2">
                        {cat.description || 'Chưa có mô tả chi tiết'}
                      </div>
                    </td>
                    <td>
                      <span className="admin-tag-pill font-semibold text-leaf bg-emerald-50">
                        {linkedCount} sản phẩm
                      </span>
                    </td>
                    <td>
                      <span
                        className={`admin-status-badge badge-${
                          cat.status === 'ACTIVE' ? 'green' : 'amber'
                        }`}
                      >
                        {cat.status === 'ACTIVE' ? 'Đang Hoạt Động' : 'Tạm Ẩn'}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <button
                          className="admin-btn admin-btn-outline admin-btn-xs"
                          onClick={() => handleOpenEdit(cat)}
                          title="Sửa danh mục"
                        >
                          <Edit2 size={12} className="mr-1" />
                          Sửa
                        </button>
                        <button
                          className={`admin-btn admin-btn-xs ${
                            cat.status === 'ACTIVE'
                              ? 'admin-btn-outline text-amber-700'
                              : 'admin-btn-primary'
                          }`}
                          onClick={() => onToggleCategoryStatus(cat.id)}
                        >
                          {cat.status === 'ACTIVE' ? 'Tạm Ẩn' : 'Kích Hoạt'}
                        </button>
                        <button
                          className="admin-btn admin-btn-outline admin-btn-xs text-red-600"
                          onClick={() => onDeleteCategory(cat.id)}
                          title="Xóa danh mục"
                        >
                          <Trash2 size={12} className="mr-1" />
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredCategories.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-muted">
                    Không tìm thấy danh mục nào phù hợp.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL TẠO / SỬA DANH MỤC (PREMIUM REDESIGNED WITH LIVE PREVIEW) */}
      {showModal && (
        <div className="admin-modal-backdrop" onClick={() => setShowModal(false)}>
          <div
            className="admin-modal-dialog admin-modal-lg"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="admin-modal-header">
              <div className="flex items-center gap-3">
                <div className="admin-modal-header-icon">
                  <FolderPlus size={22} />
                </div>
                <div className="admin-modal-header-text">
                  <h2 className="admin-modal-title">
                    {editingCategory ? 'Chỉnh Sửa Danh Mục' : 'Tạo Danh Mục Mới'}
                  </h2>
                </div>
              </div>
              <button
                className="admin-modal-close-btn"
                onClick={() => setShowModal(false)}
                title="Đóng modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="admin-modal-body space-y-5">
                {/* 2-Column: Left Form, Right Live Category Card Preview */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                  {/* Left Column: Form Fields (7 Cols) */}
                  <div className="md:col-span-7 space-y-4">
                    {/* Category Name */}
                    <div className="admin-form-group">
                      <label className="admin-form-label">
                        <span>TÊN DANH MỤC NÔNG SẢN</span>
                        <span className="admin-form-label-required">*</span>
                      </label>
                      <div className="admin-input-group">
                        <Tag size={16} className="admin-input-icon" />
                        <input
                          type="text"
                          className="admin-form-input font-semibold"
                          placeholder="VD: Trái Cây OCOP Đặc Sản, Rau Củ Thủy Canh..."
                          value={catName}
                          onChange={(e) => setCatName(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    {/* Category Description */}
                    <div className="admin-form-group">
                      <label className="admin-form-label">
                        <span>MÔ TẢ DANH MỤC</span>
                      </label>
                      <textarea
                        className="admin-form-textarea"
                        rows={3}
                        placeholder="Mô tả nhóm nông sản này để khách hàng dễ dàng tìm kiếm..."
                        value={catDesc}
                        onChange={(e) => setCatDesc(e.target.value)}
                      />
                    </div>

                    {/* Status Radio Cards */}
                    <div className="admin-form-group">
                      <label className="admin-form-label">TRẠNG THÁI HIỂN THỊ</label>
                      <div className="admin-status-radio-grid">
                        <div
                          className={`admin-status-radio-card ${catStatus === 'ACTIVE' ? 'is-active' : ''}`}
                          onClick={() => setCatStatus('ACTIVE')}
                        >
                          <span className="admin-status-dot-active" />
                          <div>
                            <div className="font-semibold text-xs text-ink">Hoạt Động</div>
                            <div className="text-[11px] text-muted">Hiển thị trên sàn</div>
                          </div>
                        </div>

                        <div
                          className={`admin-status-radio-card ${catStatus === 'INACTIVE' ? 'is-active' : ''}`}
                          onClick={() => setCatStatus('INACTIVE')}
                        >
                          <span className="admin-status-dot-inactive" />
                          <div>
                            <div className="font-semibold text-xs text-ink">Tạm Ẩn</div>
                            <div className="text-[11px] text-muted">Chưa hiển thị</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Live Customer Preview (5 Cols) */}
                  <div className="md:col-span-5 flex flex-col justify-start">
                    <div className="admin-preview-container">
                      <div className="admin-preview-header">
                        <span className="flex items-center gap-1.5 text-leaf font-bold">
                          <Eye size={14} /> Bản Xem Trước Trực Quan
                        </span>
                        <span className="admin-tag-pill bg-white text-ink font-semibold">Khách Hàng Thấy</span>
                      </div>

                      {/* Live Category Card */}
                      <div className="admin-live-category-card">
                        <div className="admin-live-category-icon">
                          <Layers size={24} />
                        </div>
                        <div className="admin-live-category-content">
                          <div className="admin-live-category-title">
                            {catName || 'Tên danh mục mới'}
                          </div>
                          <div className="admin-live-category-desc">
                            {catDesc || 'Mô tả tóm tắt nông sản sạch chuẩn VietGAP & OCOP...'}
                          </div>
                          <div className="mt-2.5 flex items-center">
                            <span className="text-xs text-muted font-medium">0 sản phẩm</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-xs text-muted mt-2 flex items-center gap-1.5 p-2.5 bg-white rounded-lg border border-slate-100">
                        <Sparkles size={14} className="text-leaf flex-shrink-0" />
                        <span>Danh mục sẽ tự động xuất hiện ở bộ lọc trang cửa hàng sau khi lưu.</span>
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
                  onClick={() => setShowModal(false)}
                >
                  Hủy bỏ
                </button>
                <button type="submit" className="admin-btn admin-btn-primary">
                  <CheckCircle2 size={16} className="mr-1.5" />
                  {editingCategory ? 'Lưu Thay Đổi Danh Mục' : 'Lưu & Khởi Tạo Danh Mục'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
