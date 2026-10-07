import type { FC } from 'react';
import { ArrowRight, Sparkles, HeartHandshake, ShieldCheck, Clock } from 'lucide-react';
import farmerBaHung from '../../assets/farmer-ba-hung.jpg';
import './FarmerStories.css';

export const FarmerStories: FC = () => {
  return (
    <section className="farmer-stories" id="ve-chung-toi">
      <div className="farmer-stories__container">
        {/* Section Header */}
        <div className="farmer-stories__header">
          <div>
            <div className="farmer-stories__badge">
              <Sparkles size={13} />
              <span>Kết nối nông hộ 3 miền</span>
            </div>
            <h2 className="farmer-stories__title">Đồng hành cùng nhà vườn Việt</h2>
          </div>
          <p className="farmer-stories__subtitle">
            Mỗi đơn hàng của bạn là sự tiếp sức cho người nông dân Việt duy trì canh tác
            hữu cơ sạch, bền vững và bao tiêu đầu ra.
          </p>
        </div>

        {/* 2 Farmer Story Cards */}
        <div className="farmer-stories__grid">
          {/* Story 1 */}
          <div className="farmer-card">
            <div className="farmer-card__img-wrap">
              <img src={farmerBaHung} alt="Bác Ba Hùng" className="farmer-card__img" />
              <span className="farmer-card__tag">Bến Tre • Chuẩn GlobalGAP</span>
            </div>
            <div className="farmer-card__content">
              <h3 className="farmer-card__name">
                Bác Ba Hùng (HTX Bưởi Da Xanh Giồng Trôm)
              </h3>
              <p className="farmer-card__quote">
                “Hơn 25 năm gắn bó với cây bưởi da xanh quê nhà, từ ngày liên kết với Nông
                Sản Việt, từng trái bưởi xuất vườn đều có nguồn gốc rõ ràng, giá thu mua
                ổn định cho bà con yên tâm chăm sóc đất lành.”
              </p>
              <a href="#story-1" className="farmer-card__link">
                <span>Xem nhật ký nông trại nhà Bác Ba</span>
                <ArrowRight size={14} />
              </a>
            </div>
          </div>

          {/* Story 2 */}
          <div className="farmer-card">
            <div className="farmer-card__img-wrap">
              <img
                src="https://images.unsplash.com/photo-1595273670150-bd0c3c392e46?w=500&q=80"
                alt="Chị K'Phương"
                className="farmer-card__img"
              />
              <span className="farmer-card__tag">Lâm Đồng • Nông nghiệp tự nhiên</span>
            </div>
            <div className="farmer-card__content">
              <h3 className="farmer-card__name">
                Chị K'Phương (Tổ hợp tác rau hữu cơ Lạc Dương)
              </h3>
              <p className="farmer-card__quote">
                “Chúng mình canh tác không phân hóa học, giữ gìn đất và nguồn nước tự nhiên
                trên cao nguyên. Nông Sản Việt giúp rau sạch của đồng bào đến thẳng bữa cơm
                gia đình thành phố chỉ trong 24 giờ.”
              </p>
              <a href="#story-2" className="farmer-card__link">
                <span>Xem quy trình nông trại Chị K'Phương</span>
                <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </div>

        {/* 3 Large Stat Metrics */}
        <div className="farmer-stats">
          <div className="farmer-stat-item">
            <div className="farmer-stat-item__icon">
              <HeartHandshake size={24} />
            </div>
            <span className="farmer-stat-item__number">450+</span>
            <strong className="farmer-stat-item__label">Nhà vườn liên kết trực tiếp</strong>
            <span className="farmer-stat-item__desc">Hợp tác xã & nông hộ đạt chuẩn VietGAP/OCOP</span>
          </div>

          <div className="farmer-stat-item">
            <div className="farmer-stat-item__icon">
              <ShieldCheck size={24} />
            </div>
            <span className="farmer-stat-item__number">100%</span>
            <strong className="farmer-stat-item__label">Nông sản kiểm định an toàn</strong>
            <span className="farmer-stat-item__desc">Test định kỳ vi sinh & dư lượng BVTV khép kín</span>
          </div>

          <div className="farmer-stat-item">
            <div className="farmer-stat-item__icon">
              <Clock size={24} />
            </div>
            <span className="farmer-stat-item__number">24h</span>
            <strong className="farmer-stat-item__label">Tối đa từ vườn tới bàn ăn</strong>
            <span className="farmer-stat-item__desc">Giao xe lạnh chuyên dụng giữ trọn độ tươi giòn</span>
          </div>
        </div>
      </div>
    </section>
  );
};
