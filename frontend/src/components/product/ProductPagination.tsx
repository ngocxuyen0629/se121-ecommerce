import type { FC } from 'react';

interface ProductPaginationProps {
  currentPage: number;
  totalPages?: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

export const ProductPagination: FC<ProductPaginationProps> = ({
  currentPage,
  totalPages = 12,
  pageSize,
  onPageChange,
  onPageSizeChange,
}) => {
  return (
    <div className="plist-pagination">
      <div className="plist-pagination__size">
        <span>Hiển thị</span>
        <select
          className="plist-pagination__select"
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
        >
          <option value={16}>16 sản phẩm</option>
          <option value={32}>32 sản phẩm</option>
          <option value={48}>48 sản phẩm</option>
        </select>
        <span>trên mỗi trang</span>
      </div>

      <div className="plist-pagination__pages">
        <button
          type="button"
          className="plist-page-btn"
          disabled={currentPage === 1}
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
        >
          ‹ Trước
        </button>
        {[1, 2, 3, 4].map((p) => (
          <button
            key={p}
            type="button"
            className={`plist-page-btn ${currentPage === p ? 'plist-page-btn--active' : ''}`}
            onClick={() => onPageChange(p)}
          >
            {p}
          </button>
        ))}
        <span style={{ padding: '0 4px', color: '#9ca3af' }}>…</span>
        <button
          type="button"
          className={`plist-page-btn ${currentPage === totalPages ? 'plist-page-btn--active' : ''}`}
          onClick={() => onPageChange(totalPages)}
        >
          {totalPages}
        </button>
        <button
          type="button"
          className="plist-page-btn"
          disabled={currentPage === totalPages}
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
        >
          Sau ›
        </button>
      </div>
    </div>
  );
};
