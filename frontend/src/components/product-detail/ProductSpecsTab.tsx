import type { FC } from 'react';
import { Award, Leaf, MessageSquare } from 'lucide-react';
import type { DetailedProduct } from '../../types/productDetail';

interface ProductSpecsTabProps {
  product: DetailedProduct;
  onOpenTrace?: () => void;
}

export const ProductSpecsTab: FC<ProductSpecsTabProps> = ({ product, onOpenTrace }) => {
  return (
    <div className="pdetail-tab-panel">
      {/* Specifications & Origin Table */}
      <div className="pdetail-specs-card">
        <h3 className="pdetail-panel-title">
          <Award size={18} /> Thông số &amp; Nguồn gốc sản phẩm
        </h3>
        <table className="pdetail-specs-table">
          <tbody>
            <tr>
              <th>Xuất xứ / Thương hiệu</th>
              <td>
                <strong>{product.brandName}</strong>
                {product.brandOrigin && ` - ${product.brandOrigin}`}
              </td>
            </tr>
            <tr>
              <th>Danh mục</th>
              <td>{product.categoryName}</td>
            </tr>
            <tr>
              <th>Vùng miền canh tác</th>
              <td>{product.region}</td>
            </tr>
            <tr>
              <th>Mùa vụ thu hoạch</th>
              <td>{product.season}</td>
            </tr>
            <tr>
              <th>Tiêu chuẩn chứng nhận</th>
              <td>
                <span className="pdetail-spec-badge">
                  <Leaf size={12} /> {product.certBadge}
                </span>
              </td>
            </tr>
            <tr>
              <th>Quy cách đóng gói</th>
              <td>{product.packaging}</td>
            </tr>
            <tr>
              <th>Mã định danh vùng trồng</th>
              <td>
                {product.qrCode ? (
                  <button type="button" className="pdetail-spec-code" onClick={onOpenTrace} style={{ border: 0, cursor: 'pointer' }}>
                    {product.qrCode} →
                  </button>
                ) : (
                  <span className="pdetail-spec-code">Chưa có mã truy xuất</span>
                )}
              </td>
            </tr>
            <tr>
              <th>Độ tươi &amp; Bảo quản</th>
              <td>{product.freshnessNote}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Description & Narrative */}
      <div className="pdetail-desc-card">
        <h3 className="pdetail-panel-title">
          <MessageSquare size={18} /> Mô tả chi tiết sản phẩm
        </h3>
        <div className="pdetail-desc-body">
          <p className="pdetail-desc-lead">{product.description}</p>
          {product.longDescription && (
            <div className="pdetail-desc-paragraphs">
              {product.longDescription.split('\n\n').map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
          )}

          {/* Nutrition Info */}
          {product.nutritionInfo && product.nutritionInfo.length > 0 && (
            <div className="pdetail-nutrition-block">
              <h4>🌱 Giá trị dinh dưỡng tiêu biểu (Trong 100g)</h4>
              <div className="pdetail-nutrition-grid">
                {product.nutritionInfo.map((nut, idx) => (
                  <div key={idx} className="pdetail-nutrition-item">
                    <span className="pdetail-nutrition-name">{nut.name}</span>
                    <span className="pdetail-nutrition-val">{nut.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Storage Guide */}
          {product.storageGuide && (
            <div className="pdetail-storage-block">
              <h4>❄️ Hướng dẫn bảo quản chuỗi lạnh</h4>
              <p>{product.storageGuide}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
