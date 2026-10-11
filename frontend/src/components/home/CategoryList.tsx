import { useEffect, useState, type FC } from 'react';
import { shoppingService, type Category } from '../../services/shoppingService';
import { ArrowRight, Sparkles } from 'lucide-react';
import './CategoryList.css';

interface CategoryCard extends Category {
  count: number;
}

// Màu nhấn lần lượt cho các thẻ danh mục
const BADGE_COLORS = ['#059669', '#d97706', '#b45309', '#475569', '#ea580c', '#0891b2', '#7c3aed'];

interface CategoryListProps {
  onExplore?: (categoryId: number) => void;
}

export const CategoryList: FC<CategoryListProps> = ({ onExplore }) => {
  const [categories, setCategories] = useState<CategoryCard[]>([]);

  useEffect(() => {
    shoppingService
      .getCategories()
      .then((list) => setCategories(list.map((c) => ({ ...c, count: c.productCount ?? 0 }))))
      .catch(() => setCategories([]));
  }, []);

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

        {/* 5 Cards Grid */}
        <div className="category-section__grid">
          {categories.map((cat, i) => (
            <div key={cat.id} className="category-card">
              <div className="category-card__image-box">
                <img src={cat.imageUrl ?? ''} alt={cat.name} className="category-card__image" />
                <span
                  className="category-card__badge"
                  style={{ backgroundColor: BADGE_COLORS[i % BADGE_COLORS.length] }}
                >
                  {cat.count} sản phẩm
                </span>
              </div>

              <div className="category-card__body">
                <h3 className="category-card__name">{cat.name}</h3>
                <p className="category-card__desc">{cat.description}</p>
                <button type="button" className="category-card__link" onClick={() => onExplore?.(cat.id)}>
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
