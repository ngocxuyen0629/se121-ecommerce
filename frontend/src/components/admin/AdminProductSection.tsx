import React, { useState } from 'react';
import { Layers, Search, Trash2 } from 'lucide-react';
import type { AdminProductItem, AdminCategoryItem } from '../../types/admin';

interface AdminProductSectionProps {
  products: AdminProductItem[];
  categories: AdminCategoryItem[];
  onToggleProductStatus: (productId: number) => void;
  onDeleteProduct: (productId: number) => void;
}

const formatQty = (n: number) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(n);

const MAX_STOCK_LINES = 3;

/** Tồn kho: null = không giới hạn; có phân loại thì liệt kê từng phân loại (quy cách khác nhau nên không cộng dồn) */
const StockInfo: React.FC<{ product: AdminProductItem }> = ({ product: p }) => {
  if (p.variants.length === 0 || p.variants.every((v) => v.stockQuantity === null)) {
    const stock = p.variants.length === 0 ? p.stockQuantity : null;
    return (
      <div className="text-xs font-medium text-ink">
        Tồn: <span className="font-semibold">{stock === null ? 'Không giới hạn' : formatQty(stock)}</span>
      </div>
    );
  }
  return (
    <>
      {p.variants.slice(0, MAX_STOCK_LINES).map((v) => (
        <div key={v.id} className="text-xs font-medium text-ink">
          {v.name}:{' '}
          <span className="font-semibold">
            {v.stockQuantity === null ? 'Không giới hạn' : formatQty(v.stockQuantity)}
          </span>
        </div>
      ))}
      {p.variants.length > MAX_STOCK_LINES && (
        <div className="text-xs text-muted">+{p.variants.length - MAX_STOCK_LINES} phân loại khác</div>
      )}
    </>
  );
};

export const AdminProductSection: React.FC<AdminProductSectionProps> = ({
  products,
  categories,
  onToggleProductStatus,
  onDeleteProduct,
}) => {
  const [selectedCategoryId, setSelectedCategoryId] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const filteredProducts = products.filter((p) => {
    const matchesCategory = selectedCategoryId === 0 || p.categoryId === selectedCategoryId;
    const matchesStatus = statusFilter === 'ALL' || p.status === statusFilter;
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.vendorName.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesStatus && matchesSearch;
  });

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(val);
  };

  return (
    <div className="admin-section-container">
      {/* Header */}
      <div className="admin-section-header">
        <div>
          <h1 className="admin-page-title">Quản Lý Sản Phẩm Toàn Sàn</h1>
          <p className="admin-page-desc">
            Duyệt sản phẩm nông sản đăng bán từ các hộ nông dân & hợp tác xã, giá niêm yết, tồn kho và chứng nhận.
          </p>
        </div>
      </div>

      {/* Category Pills Filter */}
      <div className="admin-categories-pills">
        <button
          className={`admin-cat-pill ${selectedCategoryId === 0 ? 'is-active' : ''}`}
          onClick={() => setSelectedCategoryId(0)}
        >
          <Layers size={14} className="mr-1" />
          Tất cả sản phẩm ({products.length})
        </button>
        {categories.map((c) => {
          const count = products.filter((p) => p.categoryId === c.id).length;
          return (
            <button
              key={c.id}
              className={`admin-cat-pill ${selectedCategoryId === c.id ? 'is-active' : ''}`}
              onClick={() => setSelectedCategoryId(c.id)}
            >
              {c.name} ({count})
            </button>
          );
        })}
      </div>

      {/* Filter and Search */}
      <div className="admin-filter-bar">
        <div className="admin-tabs-list">
          <button
            className={`admin-tab-btn ${statusFilter === 'ALL' ? 'is-active' : ''}`}
            onClick={() => setStatusFilter('ALL')}
          >
            Tất cả ({products.length})
          </button>
          <button
            className={`admin-tab-btn ${statusFilter === 'ACTIVE' ? 'is-active' : ''}`}
            onClick={() => setStatusFilter('ACTIVE')}
          >
            Đang mở bán ({products.filter((p) => p.status === 'ACTIVE').length})
          </button>
          <button
            className={`admin-tab-btn ${statusFilter === 'PENDING' ? 'is-active' : ''}`}
            onClick={() => setStatusFilter('PENDING')}
          >
            Chờ duyệt ({products.filter((p) => p.status === 'PENDING').length})
          </button>
        </div>

        <div className="admin-filter-search">
          <Search size={15} className="admin-filter-search-icon" />
          <input
            type="text"
            placeholder="Tìm tên nông sản, nhà cung cấp..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="admin-input-sm"
          />
        </div>
      </div>

      {/* Products Table */}
      <div className="admin-card">
        <div className="admin-table-responsive">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Sản Phẩm Nông Sản</th>
                <th>Nông Hộ Cung Cấp</th>
                <th>Danh Mục</th>
                <th>Giá Bán / Đơn Vị</th>
                <th>Chứng Nhận Gắn Kèm</th>
                <th>Tồn Kho / Đã Bán</th>
                <th>Trạng Thái</th>
                <th>Hành Động</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((p) => (
                <tr key={p.id} className="hover:bg-sand-light">
                  <td>
                    <div className="flex items-center gap-3">
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        className="admin-table-product-thumb"
                      />
                      <div>
                        <div className="font-semibold text-ink line-clamp-1">{p.name}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="font-medium text-ink text-sm">{p.vendorName}</div>
                  </td>
                  <td>
                    <span className="admin-tag-pill">{p.categoryName}</span>
                  </td>
                  <td>
                    <div className="font-semibold text-leaf">
                      {formatCurrency(p.price)}
                    </div>
                    <div className="text-xs text-muted">/{p.unit}</div>
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      {p.certifications.map((cert, idx) => (
                        <span key={idx} className="admin-badge badge-green text-xs font-semibold">
                          {cert}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td>
                    <StockInfo product={p} />
                    <div className="text-xs text-muted">
                      Đã bán: {p.soldQuantity}
                    </div>
                  </td>
                  <td>
                    <span
                      className={`admin-status-badge badge-${
                        p.status === 'ACTIVE'
                          ? 'green'
                          : p.status === 'PENDING'
                          ? 'amber'
                          : 'red'
                      }`}
                    >
                      {p.status === 'ACTIVE' && 'Đang hiển thị'}
                      {p.status === 'PENDING' && 'Chờ kiểm duyệt'}
                      {p.status === 'INACTIVE' && 'Đã ẩn'}
                      {p.status === 'OUT_OF_STOCK' && 'Hết hàng'}
                    </span>
                  </td>
                  <td>
                    <div className="flex items-center gap-1.5">
                      <button
                        className={`admin-btn admin-btn-xs ${
                          p.status === 'ACTIVE' ? 'admin-btn-outline' : 'admin-btn-primary'
                        }`}
                        onClick={() => onToggleProductStatus(p.id)}
                      >
                        {p.status === 'ACTIVE' ? 'Tạm ẩn' : 'Duyệt bán'}
                      </button>
                      <button
                        className="admin-btn admin-btn-outline admin-btn-xs text-red-600"
                        onClick={() => onDeleteProduct(p.id)}
                        title="Xóa sản phẩm"
                      >
                        <Trash2 size={12} className="mr-1" />
                        Xóa
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredProducts.length === 0 && (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-muted">
                    Không tìm thấy sản phẩm phù hợp.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
