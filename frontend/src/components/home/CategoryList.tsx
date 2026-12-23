import { type FC } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useStoreCategories } from '../../hooks/useStoreCategories';
import './CategoryList.css';

const BADGE_COLORS = ['#059669', '#d97706', '#b45309', '#0891b2', '#475569', '#ea580c'];

interface CategoryListProps {
  onExplore?: (categoryId: number) => void;
}

export const CategoryList: FC<CategoryListProps> = ({ onExplore }) => {
  // Danh mục thật từ backend: id khớp với bộ lọc ở trang danh sách sản phẩm
  const categories = useStoreCategories();
  return (
    <section className="category-section" id="san-pham">
      <div className="category-section__container">
        {/* Section Header */}
        <div className="category-section__header">
          <div className="category-section__badge">
            <Sparkles size={13} />
            <span>Nông sản chất lượng chứng nhận</span>
          </div>
          <h2 className="category-section__title">
            Danh mục nông sản tuyển chọn
          </h2>
        </div>

        {/* Danh mục đồng bộ với trang danh sách sản phẩm */}
        <div className="category-section__grid">
          {categories.map((cat, i) => (
            <div
              key={cat.id}
              className="category-card"
              onClick={() => onExplore?.(cat.id)}
              style={{ cursor: 'pointer' }}
            >
              <div className="category-card__image-box">
                <img src={cat.imageUrl || '/products/p2.jpg'} alt={cat.name} className="category-card__image" loading="lazy" />
                <span
                  className="category-card__badge"
                  style={{ backgroundColor: BADGE_COLORS[i % BADGE_COLORS.length] }}
                >
                  {cat.productCount ?? 0} sản phẩm
                </span>
              </div>

              <div className="category-card__body">
                <h3 className="category-card__name">{cat.name}</h3>
                {cat.description && <p className="category-card__desc">{cat.description}</p>}
                <button
                  type="button"
                  className="category-card__link"
                  onClick={(e) => {
                    e.stopPropagation();
                    onExplore?.(cat.id);
                  }}
                >
                  <span>Khám phá</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
