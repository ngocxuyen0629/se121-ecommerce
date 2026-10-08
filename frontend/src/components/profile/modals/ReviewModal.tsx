import { useState, type FC } from 'react';
import { X, Star, Sparkles, CheckCircle2 } from 'lucide-react';
import type { Order } from '../../../types/profile';
import './ReviewModal.css';

interface ReviewModalProps {
  order: Order;
  onClose: () => void;
  onSubmitReview: (stars: number, feedback: string) => void;
}

export const ReviewModal: FC<ReviewModalProps> = ({ order, onClose, onSubmitReview }) => {
  const [rating, setRating] = useState(5);
  const [selectedTags, setSelectedTags] = useState<string[]>(['Rau quả rất tươi ngon', 'Giao lạnh chuẩn nhiệt']);
  const [comment, setComment] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);

  const tagsList = [
    'Rau quả rất tươi ngon',
    'Giao lạnh chuẩn nhiệt',
    'Đóng gói cẩn thận',
    'Tài xế thân thiện',
    'Chuẩn tiêu chuẩn OCOP/VietGAP',
  ];

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitted(true);
    setTimeout(() => {
      onSubmitReview(rating, comment);
      onClose();
    }, 1200);
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-container review-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="review-modal__title-group">
            <span className="review-modal__bonus-badge">
              <Sparkles size={12} />
              +20 ĐIỂM SEN XANH KHI ĐÁNH GIÁ
            </span>
            <h3 className="modal-title">Đánh giá chất lượng nông sản &bull; {order.orderCode}</h3>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        {isSubmitted ? (
          <div className="review-modal__success">
            <CheckCircle2 size={48} className="text-forest" />
            <h4>Cảm ơn bạn đã gửi đánh giá!</h4>
            <p>Bạn đã nhận được +20 điểm Sen Xanh vào tài khoản thành viên.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="modal-body">
              {/* Stars Selection */}
              <div className="review-stars-box">
                <p className="review-stars-lbl">Mức độ hài lòng của bạn:</p>
                <div className="review-stars-row">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className={`star-btn ${star <= rating ? 'star-btn--filled' : ''}`}
                      onClick={() => setRating(star)}
                    >
                      <Star size={28} />
                    </button>
                  ))}
                </div>
                <span className="rating-desc">
                  {rating === 5 && 'Tuyệt vời - Rất tươi ngon!'}
                  {rating === 4 && 'Hài lòng - Chất lượng tốt'}
                  {rating === 3 && 'Bình thường'}
                  {rating < 3 && 'Cần cải thiện chất lượng'}
                </span>
              </div>

              {/* Quick tags */}
              <div className="review-tags-section">
                <label className="field-lbl">Điểm bạn ấn tượng nhất:</label>
                <div className="review-tags-list">
                  {tagsList.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className={`review-tag-pill ${
                        selectedTags.includes(tag) ? 'review-tag-pill--active' : ''
                      }`}
                      onClick={() => toggleTag(tag)}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              {/* Comment text */}
              <div className="review-comment-section">
                <label className="field-lbl">Nhận xét chi tiết (không bắt buộc):</label>
                <textarea
                  className="review-textarea"
                  rows={3}
                  placeholder="Chia sẻ cảm nhận của bạn về độ tươi, hương vị nông sản hoặc trải nghiệm nhận hàng..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn-secondary" onClick={onClose}>
                Để sau
              </button>
              <button type="submit" className="btn-primary">
                Gửi đánh giá &amp; Nhận 20 điểm
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
