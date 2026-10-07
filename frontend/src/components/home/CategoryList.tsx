import type { FC } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import './CategoryList.css';

interface CategoryItem {
  id: string;
  name: string;
  description: string;
  count: string;
  iconBg: string;
  badgeColor: string;
  imageUrl: string;
}

const CATEGORIES: CategoryItem[] = [
  {
    id: 'rau-cu',
    name: 'Rau củ hữu cơ',
    description: 'Rau lá, củ quả Đà Lạt, nấm sạch chuẩn VietGAP',
    count: '120+ loại',
    iconBg: '#ecfdf5',
    badgeColor: '#059669',
    imageUrl: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&q=80',
  },
  {
    id: 'trai-cay',
    name: 'Trái cây nhiệt đới',
    description: 'Sầu riêng Ri6, bơ sáp 034, xoài cát Hòa Lộc',
    count: '70+ loại',
    iconBg: '#fffbeb',
    badgeColor: '#d97706',
    imageUrl: 'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?w=400&q=80',
  },
  {
    id: 'che-bien',
    name: 'Nông sản chế biến',
    description: 'Trái cây sấy, cà phê Cầu Đất, trà sen Tây Hồ',
    count: '45+ loại',
    iconBg: '#fef3c7',
    badgeColor: '#b45309',
    imageUrl: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=400&q=80',
  },
  {
    id: 'gao-ngu-coc',
    name: 'Gạo & ngũ cốc sạch',
    description: 'Gạo ST25 Ông Cua, nếp nương Tây Bắc, hạt chia',
    count: '30+ loại',
    iconBg: '#f1f5f9',
    badgeColor: '#475569',
    imageUrl: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&q=80',
  },
  {
    id: 'ocop',
    name: 'Đặc sản OCOP',
    description: 'Mật ong rừng Gia Lai, chè Shan tuyết cổ thụ',
    count: '60+ loại',
    iconBg: '#fff7ed',
    badgeColor: '#ea580c',
    imageUrl: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=400&q=80',
  },
];

export const CategoryList: FC = () => {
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
          {CATEGORIES.map((cat) => (
            <div key={cat.id} className="category-card">
              <div className="category-card__image-box">
                <img src={cat.imageUrl} alt={cat.name} className="category-card__image" />
                <span
                  className="category-card__badge"
                  style={{ backgroundColor: cat.badgeColor }}
                >
                  {cat.count}
                </span>
              </div>

              <div className="category-card__body">
                <h3 className="category-card__name">{cat.name}</h3>
                <p className="category-card__desc">{cat.description}</p>
                <a href={`#category-${cat.id}`} className="category-card__link">
                  <span>Khám phá</span>
                  <ArrowRight size={14} />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
