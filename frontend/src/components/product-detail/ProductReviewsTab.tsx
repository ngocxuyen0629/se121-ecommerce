import { useCallback, useEffect, useState, type FC, type FormEvent } from 'react';
import { Star, Plus, MessageSquare, CheckCircle2, Lock } from 'lucide-react';
import { isLoggedIn } from '../../services/shoppingService';
import {
  reviewService,
  type Review,
  type ReviewEligibility,
  type ReviewSummary,
} from '../../services/reviewService';

interface ProductReviewsTabProps {
  productId: number;
  currentUser: { fullName?: string; email?: string } | null;
  showToast: (msg: string) => void;
  onReviewSummaryChange?: (average: number, total: number) => void;
}

const PAGE_SIZE = 5;
const STAR_LABELS = ['', 'Rất tệ', 'Chưa ưng ý', 'Bình thường', 'Hài lòng', 'Tuyệt vời'];

const fmtDateTime = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

export const ProductReviewsTab: FC<ProductReviewsTabProps> = ({
  productId,
  currentUser,
  showToast,
  onReviewSummaryChange,
}) => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [summary, setSummary] = useState<ReviewSummary | null>(null);
  const [filter, setFilter] = useState<number | null>(null);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [eligibility, setEligibility] = useState<ReviewEligibility | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Chỉ gọi API và cập nhật state khi có kết quả (không set state đồng bộ)
  const fetchReviews = useCallback(
    (nextPage: number, nextFilter: number | null) =>
      reviewService
        .list(productId, {
          rating: nextFilter ?? undefined,
          page: nextPage,
          size: PAGE_SIZE,
        })
        .then((res) => {
          setReviews(res.reviews.content);
          setTotalPages(Math.max(1, res.reviews.totalPages));
          setSummary(res.summary);
          onReviewSummaryChange?.(res.summary.average, res.summary.total);
        })
        .catch((e: unknown) => {
          setError(e instanceof Error ? e.message : 'Không thể tải đánh giá');
        })
        .finally(() => {
          setLoading(false);
        }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [productId],
  );

  const load = (nextPage: number, nextFilter: number | null) => {
    setLoading(true);
    setError(null);
    return fetchReviews(nextPage, nextFilter);
  };

  // Đổi sản phẩm: reset bộ lọc, trang và form ngay trong lúc render
  const [prevProductId, setPrevProductId] = useState(productId);
  if (productId !== prevProductId) {
    setPrevProductId(productId);
    setFilter(null);
    setPage(0);
    setShowForm(false);
    setLoading(true);
    setError(null);
  }

  useEffect(() => {
    fetchReviews(0, null);
  }, [fetchReviews]);

  // Chưa đăng nhập thì bỏ quyền đánh giá cũ (điều chỉnh state ngay trong lúc render)
  const [eligibilitySource, setEligibilitySource] = useState({ productId, currentUser });
  if (eligibilitySource.productId !== productId || eligibilitySource.currentUser !== currentUser) {
    setEligibilitySource({ productId, currentUser });
    if (!isLoggedIn()) setEligibility(null);
  }

  useEffect(() => {
    if (!isLoggedIn()) return;
    reviewService
      .eligibility(productId)
      .then(setEligibility)
      .catch(() => setEligibility(null));
  }, [productId, currentUser]);

  const changeFilter = (f: number | null) => {
    setFilter(f);
    setPage(0);
    load(0, f);
  };

  const changePage = (p: number) => {
    setPage(p);
    load(p, filter);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await reviewService.create(productId, rating, comment.trim());
      showToast('Cảm ơn bạn! Đánh giá đã được đăng.');
      setComment('');
      setRating(5);
      setShowForm(false);
      setEligibility({ canReview: false, reason: 'ALREADY_REVIEWED' });
      setFilter(null);
      setPage(0);
      await load(0, null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể gửi đánh giá');
    } finally {
      setSubmitting(false);
    }
  };

  const total = summary?.total ?? 0;
  const average = summary?.average ?? 0;

  const writeArea = () => {
    if (!isLoggedIn()) {
      return (
        <p className="pdetail-review-hint">
          <Lock size={14} /> Đăng nhập và nhận hàng thành công để viết đánh giá.
        </p>
      );
    }
    if (!eligibility) return null;
    if (eligibility.canReview) {
      return (
        <button type="button" className="pdetail-write-review-btn" onClick={() => setShowForm((v) => !v)}>
          <Plus size={15} /> Viết đánh giá sản phẩm
        </button>
      );
    }
    return (
      <p className="pdetail-review-hint">
        <Lock size={14} />{' '}
        {eligibility.reason === 'ALREADY_REVIEWED'
          ? 'Bạn đã đánh giá sản phẩm này.'
          : 'Bạn có thể đánh giá sau khi đơn hàng chứa sản phẩm này được giao thành công.'}
      </p>
    );
  };

  return (
    <div className="pdetail-tab-panel">
      <div className="pdetail-reviews-topbox rv-top">
        <div className="rv-score">
          <div className="rv-score__num">
            {average.toFixed(1)}
            <span>/5</span>
          </div>
          <div className="rv-score__stars" aria-label={`Điểm trung bình ${average.toFixed(1)} trên 5`}>
            {Array.from({ length: 5 }).map((_, i) => (
              <Star
                key={i}
                size={20}
                fill={i < Math.round(average) ? '#f59e0b' : 'none'}
                color="#f59e0b"
              />
            ))}
          </div>
          <div className="rv-score__total">
            <strong>{total}</strong> đánh giá từ khách đã mua
          </div>
        </div>

        <div className="rv-bars" role="group" aria-label="Lọc đánh giá theo số sao">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = summary?.distribution?.[String(star)] ?? 0;
            const pct = total > 0 ? Math.round((count / total) * 100) : 0;
            return (
              <button
                key={star}
                type="button"
                className={`rv-bar ${filter === star ? 'rv-bar--active' : ''}`}
                onClick={() => changeFilter(filter === star ? null : star)}
                aria-pressed={filter === star}
              >
                <span className="rv-bar__label">
                  {star} <Star size={12} fill="#f59e0b" color="#f59e0b" />
                </span>
                <span className="rv-bar__track">
                  <span className="rv-bar__fill" style={{ width: `${pct}%` }} />
                </span>
                <span className="rv-bar__count">{count}</span>
              </button>
            );
          })}
          {filter !== null && (
            <button type="button" className="rv-clear" onClick={() => changeFilter(null)}>
              Bỏ lọc, xem tất cả
            </button>
          )}
        </div>

        <div className="rv-write">{writeArea()}</div>
      </div>

      {showForm && (
        <form className="pdetail-review-form" onSubmit={handleSubmit}>
          <h4>Đánh giá của bạn về sản phẩm này</h4>
          <div className="pdetail-form-row">
            <label>Chấm điểm số sao:</label>
            <div className="pdetail-star-picker">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="pdetail-star-btn"
                  aria-label={`${star} sao`}
                >
                  <Star size={22} fill={star <= rating ? '#f59e0b' : 'none'} color="#f59e0b" />
                </button>
              ))}
              <span className="pdetail-star-desc">
                {STAR_LABELS[rating]} ({rating} sao)
              </span>
            </div>
          </div>

          <div className="pdetail-form-row">
            <label htmlFor="review-comment">Nhận xét chi tiết (không bắt buộc):</label>
            <textarea
              id="review-comment"
              rows={3}
              maxLength={1000}
              placeholder="Chia sẻ trải nghiệm về độ tươi, vị ngon, quy cách đóng gói và thời gian nhận hàng..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="pdetail-form-textarea"
            />
          </div>

          <div className="pdetail-form-actions">
            <button type="button" className="pdetail-form-cancel" onClick={() => setShowForm(false)}>
              Hủy
            </button>
            <button type="submit" className="pdetail-form-submit" disabled={submitting}>
              {submitting ? 'Đang gửi…' : 'Gửi đánh giá'}
            </button>
          </div>
        </form>
      )}

      <div className="pdetail-reviews-list" aria-busy={loading}>
        {error ? (
          <div className="pdetail-reviews-empty" role="alert">
            <MessageSquare size={36} color="#8a9684" />
            <p>{error}</p>
            <button type="button" className="pdetail-rfilter-btn" onClick={() => load(page, filter)}>
              Thử lại
            </button>
          </div>
        ) : loading && reviews.length === 0 ? (
          <div className="pdetail-reviews-empty">
            <p>Đang tải đánh giá…</p>
          </div>
        ) : reviews.length === 0 ? (
          <div className="pdetail-reviews-empty">
            <MessageSquare size={36} color="#8a9684" />
            <p>{filter ? 'Chưa có đánh giá nào với số sao này.' : 'Sản phẩm chưa có đánh giá nào.'}</p>
          </div>
        ) : (
          reviews.map((rev) => (
            <article key={rev.id} className="pdetail-review-item rv-card">
              <div className="pdetail-review-item__user-bar">
                <img
                  src={rev.userAvatar || `https://ui-avatars.com/api/?background=C7D9B5&color=385723&name=${encodeURIComponent(rev.userName)}`}
                  alt={rev.userName}
                  className="pdetail-review-avatar"
                />
                <div className="pdetail-review-user-info">
                  <div className="pdetail-review-name-row">
                    <strong>{rev.userName}</strong>
                    {rev.verifiedPurchase && (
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
                          fill={i < rev.rating ? '#f59e0b' : '#E9E3D3'}
                          color={i < rev.rating ? '#f59e0b' : '#E9E3D3'}
                        />
                      ))}
                    </span>
                    <span className="pdetail-review-date">{fmtDateTime(rev.createdAt)}</span>
                  </div>
                </div>
              </div>
              {rev.comment && <div className="pdetail-review-comment">{rev.comment}</div>}
            </article>
          ))
        )}
      </div>

      {totalPages > 1 && (
        <div className="pdetail-reviews-pagination">
          <button
            type="button"
            className="pdetail-rpage-btn"
            onClick={() => changePage(page - 1)}
            disabled={page <= 0}
            aria-label="Trang trước"
          >
            &lt;
          </button>
          <span className="pdetail-rpage-info">
            Trang {page + 1} / {totalPages}
          </span>
          <button
            type="button"
            className="pdetail-rpage-btn"
            onClick={() => changePage(page + 1)}
            disabled={page >= totalPages - 1}
            aria-label="Trang sau"
          >
            &gt;
          </button>
        </div>
      )}
    </div>
  );
};
