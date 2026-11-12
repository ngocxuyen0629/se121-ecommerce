import type { FC, FormEvent } from 'react';
import {
  SlidersHorizontal,
  LayoutGrid,
  Info,
  MapPin,
  Tag,
  Calendar,
  Package,
} from 'lucide-react';
export interface SidebarOption {
  id: string;
  name: string;
  count?: number;
}

const CERT_OPTIONS = [
  { id: 'VIETGAP', label: 'VietGAP an toàn' },
  { id: 'OCOP', label: 'OCOP 3–5 Sao ⭐' },
  { id: 'GLOBALGAP', label: 'GlobalGAP Quốc tế' },
  { id: 'ORGANIC', label: 'Hữu cơ' },
];

const PRICE_OPTIONS = [
  { id: 'under50k', label: 'Dưới 50.000đ' },
  { id: '50k-150k', label: '50.000đ – 150.000đ' },
  { id: '150k-300k', label: '150.000đ – 300.000đ' },
  { id: 'over300k', label: 'Trên 300.000đ' },
];

const HARVEST_OPTIONS = [
  { id: 'today', label: 'Thu hái sáng nay (Giao tươi)' },
  { id: 'season', label: 'Đang vào chính vụ (Giá tốt)' },
  { id: 'preorder', label: 'Đặt trước nông trại (Pre-order)' },
];

const PACKAGING_OPTIONS = [
  { id: 'Túi phân hủy Eco-bag', label: 'Túi phân hủy Eco-bag' },
  { id: 'Khay hút chân không an toàn', label: 'Khay hút chân không an toàn' },
  { id: 'Thùng carton giữ nhiệt', label: 'Thùng carton giữ nhiệt' },
];

interface ProductSidebarFilterProps {
  /** Danh mục thật (id = id danh mục backend, 'all' = tất cả) */
  categories: SidebarOption[];
  /** Vùng trồng có trong dữ liệu sản phẩm */
  regions: SidebarOption[];
  /** Số sản phẩm theo từng loại chứng nhận */
  certCounts?: Record<string, number>;
  /** Lọc theo tình trạng thu hoạch / đóng gói: backend chưa có dữ liệu nên mặc định ẩn */
  showFarmFilters?: boolean;
  selectedCatId: string;
  onSelectCategory: (id: string) => void;
  selectedCerts: string[];
  onToggleCert: (id: string) => void;
  selectedRegions: string[];
  onToggleRegion: (id: string) => void;
  priceRadio: string;
  onSelectPriceRadio: (id: string) => void;
  minPriceInput: string;
  maxPriceInput: string;
  onMinPriceChange: (val: string) => void;
  onMaxPriceChange: (val: string) => void;
  onApplyCustomPrice: (e: FormEvent) => void;
  selectedHarvests: string[];
  onToggleHarvest: (id: string) => void;
  selectedPackagings: string[];
  onTogglePackaging: (id: string) => void;
  onResetFilters: () => void;
}

export const ProductSidebarFilter: FC<ProductSidebarFilterProps> = ({
  categories,
  regions,
  certCounts = {},
  showFarmFilters = false,
  selectedCatId,
  onSelectCategory,
  selectedCerts,
  onToggleCert,
  selectedRegions,
  onToggleRegion,
  priceRadio,
  onSelectPriceRadio,
  minPriceInput,
  maxPriceInput,
  onMinPriceChange,
  onMaxPriceChange,
  onApplyCustomPrice,
  selectedHarvests,
  onToggleHarvest,
  selectedPackagings,
  onTogglePackaging,
  onResetFilters,
}) => {
  return (
    <aside className="plist-sidebar">
      {/* Sidebar Head */}
      <div className="plist-sidebar__head">
        <h3 className="plist-sidebar__title">
          <SlidersHorizontal size={16} /> Bộ lọc tìm kiếm
        </h3>
        <button
          type="button"
          className="plist-sidebar__reset-btn"
          onClick={onResetFilters}
        >
          Xóa tất cả
        </button>
      </div>

      {/* Filter 1: Danh mục sản phẩm */}
      <div className="plist-filter-group">
        <div className="plist-filter-group__header">
          <span>Danh mục sản phẩm</span>
          <LayoutGrid size={14} />
        </div>
        <div className="plist-filter-group__list">
          {categories.map((cat) => (
            <label key={cat.id} className="plist-filter-item">
              <span className="plist-filter-item__left">
                <input
                  type="radio"
                  name="sidebarCategoryFilter"
                  checked={selectedCatId === cat.id}
                  onChange={() => {}}
                  onClick={() => onSelectCategory(cat.id)}
                />
                <span>{cat.name}</span>
              </span>
              {cat.count != null && <span className="plist-filter-item__count">{cat.count}</span>}
            </label>
          ))}
        </div>
      </div>

      {/* Filter 2: Tiêu chuẩn & Chứng nhận */}
      <div className="plist-filter-group">
        <div className="plist-filter-group__header">
          <span>Tiêu chuẩn &amp; Chứng nhận</span>
          <Info size={14} />
        </div>
        <div className="plist-filter-group__list">
          {CERT_OPTIONS.map((item) => (
            <label key={item.id} className="plist-filter-item">
              <span className="plist-filter-item__left">
                <input
                  type="checkbox"
                  checked={selectedCerts.includes(item.id)}
                  onChange={() => onToggleCert(item.id)}
                />
                <span>{item.label}</span>
              </span>
              <span className="plist-filter-item__count">{certCounts[item.id] ?? 0}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Filter 3: Vùng canh tác & Nguồn gốc */}
      <div className="plist-filter-group">
        <div className="plist-filter-group__header">
          <span>Vùng canh tác &amp; Nguồn gốc</span>
          <MapPin size={14} />
        </div>
        <div className="plist-filter-group__list">
          {regions.length === 0 && <span className="plist-filter-item__count">Chưa có dữ liệu</span>}
          {regions.map((item) => (
            <label key={item.id} className="plist-filter-item">
              <span className="plist-filter-item__left">
                <input
                  type="checkbox"
                  checked={selectedRegions.includes(item.id)}
                  onChange={() => onToggleRegion(item.id)}
                />
                <span>{item.name}</span>
              </span>
              {item.count != null && <span className="plist-filter-item__count">{item.count}</span>}
            </label>
          ))}
        </div>
      </div>

      {/* Filter 4: Khoảng giá */}
      <div className="plist-filter-group">
        <div className="plist-filter-group__header">
          <span>Khoảng giá</span>
          <Tag size={14} />
        </div>
        <div className="plist-filter-group__list">
          {PRICE_OPTIONS.map((item) => (
            <label key={item.id} className="plist-filter-item">
              <span className="plist-filter-item__left">
                <input
                  type="radio"
                  name="priceFilter"
                  checked={priceRadio === item.id}
                  onChange={() => {}}
                  onClick={() => onSelectPriceRadio(item.id)}
                />
                <span>{item.label}</span>
              </span>
            </label>
          ))}
        </div>

        {/* Custom Price Form */}
        <form onSubmit={onApplyCustomPrice} className="plist-price-inputs">
          <input
            type="text"
            className="plist-price-input"
            placeholder="Từ..."
            value={minPriceInput}
            onChange={(e) => onMinPriceChange(e.target.value.replace(/\D/g, ''))}
          />
          <span>–</span>
          <input
            type="text"
            className="plist-price-input"
            placeholder="Đến..."
            value={maxPriceInput}
            onChange={(e) => onMaxPriceChange(e.target.value.replace(/\D/g, ''))}
          />
          <button type="submit" className="plist-price-btn">
            Áp dụng
          </button>
        </form>
      </div>

      {showFarmFilters && (
        <>
      {/* Filter 5: Tình trạng thu hoạch */}
      <div className="plist-filter-group">
        <div className="plist-filter-group__header">
          <span>Tình trạng thu hoạch</span>
          <Calendar size={14} />
        </div>
        <div className="plist-filter-group__list">
          {HARVEST_OPTIONS.map((item) => (
            <label key={item.id} className="plist-filter-item">
              <span className="plist-filter-item__left">
                <input
                  type="checkbox"
                  checked={selectedHarvests.includes(item.id)}
                  onChange={() => onToggleHarvest(item.id)}
                />
                <span>{item.label}</span>
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Filter 6: Đóng gói & Bảo quản */}
      <div className="plist-filter-group">
        <div className="plist-filter-group__header">
          <span>Đóng gói &amp; Bảo quản</span>
          <Package size={14} />
        </div>
        <div className="plist-filter-group__list">
          {PACKAGING_OPTIONS.map((item) => (
            <label key={item.id} className="plist-filter-item">
              <span className="plist-filter-item__left">
                <input
                  type="checkbox"
                  checked={selectedPackagings.includes(item.id)}
                  onChange={() => onTogglePackaging(item.id)}
                />
                <span>{item.label}</span>
              </span>
            </label>
          ))}
        </div>
      </div>
        </>
      )}
    </aside>
  );
};
