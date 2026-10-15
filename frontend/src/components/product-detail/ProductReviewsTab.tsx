import { useState, useEffect, useMemo, type FC, type FormEvent } from 'react';
import {
  Star,
  Camera,
  Plus,
  MessageSquare,
  CheckCircle2,
  ThumbsUp,
} from 'lucide-react';
import type {
  DetailedProduct,
  ProductReview,
  ProductSku,
} from '../../types/productDetail';

interface ProductReviewsTabProps {
  product: DetailedProduct;
  currentUser: { fullName?: string; email?: string } | null;
  currentSku: ProductSku | null;
  onOpenLightbox: (imageUrl: string) => void;
  showToast: (msg: string) => void;
}

export const ProductReviewsTab: FC<ProductReviewsTabProps> = ({
  product,
  currentUser,
  currentSku,
  onOpenLightbox,
  showToast,
}) => {
  const [reviewFilter, setReviewFilter] = useState<'all' | '5' | '4' | '3' | 'images'>('all');
  const [reviewList, setReviewList] = useState<ProductReview[]>(product.reviews || []);
  const [reviewPage, setReviewPage] = useState<number>(1);
  const [helpfulLiked, setHelpfulLiked] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setReviewList(product.reviews || []);
    setReviewPage(1);
  }, [product.id, product.reviews]);

  const filteredReviews = useMemo(() => {
    return reviewList.filter((rev) => {
      if (reviewFilter === '5') return rev.rating === 5;
      if (reviewFilter === '4') return rev.rating === 4;
      if (reviewFilter === '3') return rev.rating === 3;
      if (reviewFilter === 'images') return rev.images && rev.images.length > 0;
      return true;
    });
  }, [reviewList, reviewFilter]);

  const reviewsPerPage = 3;
  const totalReviewPages = Math.max(1, Math.ceil(filteredReviews.length / reviewsPerPage));
  const paginatedReviews = useMemo(() => {
    const start = (reviewPage - 1) * reviewsPerPage;
    return filteredReviews.slice(start, start + reviewsPerPage);
  }, [filteredReviews, reviewPage]);

  // Review Form
  const [showReviewForm, setShowReviewForm] = useState<boolean>(false);
  const [newRating, setNewRating] = useState<number>(5);
  const [newComment, setNewComment] = useState<string>('');
  const [newUserName, setNewUserName] = useState<string>(currentUser?.fullName || '');

  const handleSubmitReview = (e: FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) {
      showToast('Vui lòng nhập nội dung đánh giá của bạn.');
      return;
    }

    const createdReview: ProductReview = {
      id: Date.now(),
      userId: currentUser ? 999 : 0,
      userName: newUserName.trim() || 'Khách hàng thân thiết',
      userAvatar: `https://i.pravatar.cc/150?img=${Math.floor(Math.random() * 60) + 1}`,
      rating: newRating,
      createdAt: 'Vừa xong',
      skuVariationText: currentSku
        ? Object.entries(currentSku.attributes)
            .map(([k, v]) => `${k}: ${v}`)
            .join(' · ')
        : 'Sản phẩm tiêu chuẩn',
      comment: newComment.trim(),
      images: [],
      helpfulCount: 0,
      isVerifiedPurchase: true,
    };

    setReviewList((prev) => [createdReview, ...prev]);
    setNewComment('');
    setShowReviewForm(false);
    showToast('Cảm ơn bạn đã gửi đánh giá! Đánh giá đã được đăng.');
  };

  const handleHelpful = (reviewId: number) => {
    if (helpfulLiked[reviewId]) return;
    setHelpfulLiked((prev) => ({ ...prev, [reviewId]: true }));
    setReviewList((prev) =>
      prev.map((r) =>
        r.id === reviewId ? { ...r, helpfulCount: r.helpfulCount + 1 } : r,
      ),
    );
    showToast('Cảm ơn bạn đã ghi nhận đánh giá hữu ích!');
  };

  return (
    <div className="pdetail-tab-panel">
      {/* Review Header Stats Box & Filters */}
      <div className="pdetail-reviews-topbox">
        {/* Left: Summary score */}
        <div className="pdetail-review-scorecard">
          <div className="pdetail-scorecard-score">
            {product.averageRating.toFixed(1)}
            <span>/5</span>
          </div>
          <div className="pdetail-scorecard-stars">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star key={i} size={18} fill="#f59e0b" color="#f59e0b" />
            ))}
          </div>
          <div className="pdetail-scorecard-total">
            Tổng: <strong>{product.totalReviews}</strong> review
          </div>
        </div>

        {/* Right: Review Filters */}
        <div className="pdetail-review-filters">
          <span className="pdetail-review-filters__title">Lọc theo:</span>
          <div className="pdetail-review-filter-btns">
            <button
              type="button"
              className={`pdetail-rfilter-btn ${reviewFilter === 'all' ? 'pdetail-rfilter-btn--active' : ''}`}
              onClick={() => {
                setReviewFilter('all');
                setReviewPage(1);
              }}
            >
              Tất cả ({reviewList.length})
            </button>
            <button
              type="button"
              className={`pdetail-rfilter-btn ${reviewFilter === '5' ? 'pdetail-rfilter-btn--active' : ''}`}
              onClick={() => {
                setReviewFilter('5');
                setReviewPage(1);
              }}
            >
              5 Sao ({reviewList.filter((r) => r.rating === 5).length})
            </button>
            <button
              type="button"
              className={`pdetail-rfilter-btn ${reviewFilter === '4' ? 'pdetail-rfilter-btn--active' : ''}`}
              onClick={() => {
                setReviewFilter('4');
                setReviewPage(1);
              }}
            >
              4 Sao ({reviewList.filter((r) => r.rating === 4).length})
            </button>
            <button
              type="button"
              className={`pdetail-rfilter-btn ${reviewFilter === '3' ? 'pdetail-rfilter-btn--active' : ''}`}
              onClick={() => {
                setReviewFilter('3');
                setReviewPage(1);
              }}
            >
              3 Sao ({reviewList.filter((r) => r.rating === 3).length})
            </button>
            <button
              type="button"
              className={`pdetail-rfilter-btn ${reviewFilter === 'images' ? 'pdetail-rfilter-btn--active' : ''}`}
              onClick={() => {
                setReviewFilter('images');
                setReviewPage(1);
              }}
            >
              <Camera size={13} /> Có hình ảnh (
              {reviewList.filter((r) => r.images && r.images.length > 0).length}
              )
            </button>
          </div>

          <button
            type="button"
            className="pdetail-write-review-btn"
            onClick={() => setShowReviewForm((prev) => !prev)}
          >
            <Plus size={15} /> Viết đánh giá sản phẩm
          </button>
        </div>
      </div>

      {/* Inline Review Writing Form */}
      {showReviewForm && (
        <form className="pdetail-review-form" onSubmit={handleSubmitReview}>
          <h4>Đánh giá của bạn về sản phẩm này</h4>
          <div className="pdetail-form-row">
            <label>Chấm điểm số sao:</label>
            <div className="pdetail-star-picker">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setNewRating(star)}
                  className="pdetail-star-btn"
                >
                  <Star
                    size={22}
                    fill={star <= newRating ? '#f59e0b' : 'none'}
                    color="#f59e0b"
                  />
                </button>
              ))}
              <span className="pdetail-star-desc">
                {newRating === 5
                  ? 'Tuyệt vời (5 sao)'
                  : newRating === 4
                    ? 'Hài lòng (4 sao)'
                    : newRating === 3
                      ? 'Bình thường (3 sao)'
                      : 'Chưa ưng ý'}
              </span>
            </div>
          </div>

          <div className="pdetail-form-row">
            <label>Họ và tên của bạn:</label>
            <input
              type="text"
              placeholder="VD: Nguyễn Văn A"
              value={newUserName}
              onChange={(e) => setNewUserName(e.target.value)}
              className="pdetail-form-input"
            />
          </div>

          <div className="pdetail-form-row">
            <label>Nhận xét chi tiết về sản phẩm:</label>
            <textarea
              rows={3}
              placeholder="Hãy chia sẻ trải nghiệm về độ tươi, vị ngon, quy cách đóng gói và thời gian nhận hàng..."
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              className="pdetail-form-textarea"
              required
            />
          </div>

          <div className="pdetail-form-actions">
            <button
              type="button"
              className="pdetail-form-cancel"
              onClick={() => setShowReviewForm(false)}
            >
              Hủy
            </button>
            <button type="submit" className="pdetail-form-submit">
              Gửi nhận xét
            </button>
          </div>
        </form>
      )}

      {/* Reviews List */}
      <div className="pdetail-reviews-list">
        {paginatedReviews.length === 0 ? (
          <div className="pdetail-reviews-empty">
            <MessageSquare size={36} color="#9ca3af" />
            <p>Chưa có đánh giá nào phù hợp với bộ lọc đã chọn.</p>
          </div>
        ) : (
          paginatedReviews.map((rev) => (
            <article key={rev.id} className="pdetail-review-item">
              <div className="pdetail-review-item__user-bar">
                <img
                  src={rev.userAvatar || 'https://i.pravatar.cc/150?img=12'}
                  alt={rev.userName}
                  className="pdetail-review-avatar"
                />
                <div className="pdetail-review-user-info">
                  <div className="pdetail-review-name-row">
                    <strong>{rev.userName}</strong>
                    {rev.isVerifiedPurchase && (
                      <span className="pdetail-verified-badge">
                        <CheckCircle2 size={13} /> Đã mua hàng
                      </span>
                    )}
                  </div>
                  <div className="pdetail-review-meta-row">
                    <span className="pdetail-review-stars">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          size={14}
                          fill={i < rev.rating ? '#f59e0b' : '#e5e7eb'}
                          color={i < rev.rating ? '#f59e0b' : '#e5e7eb'}
                        />
                      ))}
                    </span>
                    <span className="pdetail-review-date">
                      {rev.createdAt}
                    </span>
                  </div>
                </div>
              </div>

              {rev.skuVariationText && (
                <div className="pdetail-review-sku-tag">
                  {rev.skuVariationText}
                </div>
              )}

              <div className="pdetail-review-comment">
                {rev.comment}
              </div>

              {/* Attached Review Images */}
              {rev.images && rev.images.length > 0 && (
                <div className="pdetail-review-images-row">
                  <div className="pdetail-review-images-thumbs">
                    {rev.images.map((imgUrl, i) => (
                      <button
                        key={i}
                        type="button"
                        className="pdetail-review-img-thumb"
                        onClick={() => onOpenLightbox(imgUrl)}
                        title="Xem ảnh phóng to"
                      >
                        <img src={imgUrl} alt={`Review ảnh ${i + 1}`} />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="pdetail-review-footer">
                <button
                  type="button"
                  className={`pdetail-review-helpful-btn ${helpfulLiked[rev.id] ? 'pdetail-review-helpful-btn--liked' : ''}`}
                  onClick={() => handleHelpful(rev.id)}
                >
                  <ThumbsUp size={13} /> Hữu ích ({rev.helpfulCount})
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Review Pagination */}
      {totalReviewPages > 1 && (
        <div className="pdetail-reviews-pagination">
          <button
            type="button"
            className="pdetail-rpage-btn"
            onClick={() => setReviewPage((p) => Math.max(1, p - 1))}
            disabled={reviewPage <= 1}
            aria-label="Trang trước"
          >
            &lt;
          </button>
          <span className="pdetail-rpage-info">
            Trang {reviewPage} / {totalReviewPages}
          </span>
          <button
            type="button"
            className="pdetail-rpage-btn"
            onClick={() =>
              setReviewPage((p) => Math.min(totalReviewPages, p + 1))
            }
            disabled={reviewPage >= totalReviewPages}
            aria-label="Trang sau"
          >
            &gt;
          </button>
        </div>
      )}
    </div>
  );
};
