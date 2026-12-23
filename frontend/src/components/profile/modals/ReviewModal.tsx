import { useEffect, useMemo, useState, type FC } from 'react';
import { X, Star, CheckCircle2, Loader2 } from 'lucide-react';
import type { Order } from '../../../types/profile';
import { reviewService, type ReviewEligibility } from '../../../services/reviewService';
import './ReviewModal.css';

interface ReviewModalProps {
  order: Order;
  onClose: () => void;
  /** Gọi khi đã gửi thành công toàn bộ đánh giá; count = số sản phẩm đã đánh giá */
  onSubmitReview: (count: number) => void;
}

interface ReviewableProduct {
  productId: number;
  name: string;
  imageUrl?: string | null;
}

interface ProductDraft {
  rating: number; // 0 = chưa chấm
  comment: string;
}

// Trạng thái quyền đánh giá của từng sản phẩm: đang tải | kết quả từ API | lỗi khi kiểm tra
type EligibilityState = 'loading' | ReviewEligibility | 'error';

const MAX_COMMENT = 1000;

const ratingText = (rating: number) => {
  if (rating === 5) return 'Tuyệt vời - Rất tươi ngon!';
  if (rating === 4) return 'Hài lòng - Chất lượng tốt';
  if (rating === 3) return 'Bình thường';
  if (rating > 0) return 'Cần cải thiện chất lượng';
  return 'Chưa chấm điểm';
};

export const ReviewModal: FC<ReviewModalProps> = ({ order, onClose, onSubmitReview }) => {
  // Mỗi sản phẩm chỉ đánh giá một lần (backend kiểm tra theo productId) nên gộp các dòng trùng sản phẩm
  const products = useMemo<ReviewableProduct[]>(() => {
    const seen = new Map<number, ReviewableProduct>();
    for (const it of order.items) {
      if (it.productId == null || seen.has(it.productId)) continue;
      // Tên dòng hàng có dạng "Sản phẩm (Phân loại)"; đánh giá áp dụng cho cả sản phẩm nên bỏ phần phân loại
      const suffix = it.variantName ? ` (${it.variantName})` : '';
      const name = suffix && it.name.endsWith(suffix) ? it.name.slice(0, -suffix.length) : it.name;
      seen.set(it.productId, { productId: it.productId, name, imageUrl: it.imageUrl });
    }
    return [...seen.values()];
  }, [order.items]);

  const [eligibility, setEligibility] = useState<Record<number, EligibilityState>>({});
  const [drafts, setDrafts] = useState<Record<number, ProductDraft>>({});
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [done, setDone] = useState<Record<number, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Khi mở modal: kiểm tra quyền đánh giá của từng sản phẩm trong đơn
  useEffect(() => {
    let cancelled = false;
    products.forEach((p) => {
      reviewService
        .eligibility(p.productId)
        .then((res) => {
          if (!cancelled) setEligibility((prev) => ({ ...prev, [p.productId]: res }));
        })
        .catch(() => {
          if (!cancelled) setEligibility((prev) => ({ ...prev, [p.productId]: 'error' }));
        });
    });
    return () => {
      cancelled = true;
    };
  }, [products]);

  const eligibilityOf = (productId: number): EligibilityState => eligibility[productId] ?? 'loading';

  const canReview = (productId: number) => {
    const e = eligibilityOf(productId);
    return typeof e === 'object' && e.canReview && !done[productId];
  };

  const updateDraft = (productId: number, patch: Partial<ProductDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [productId]: { ...(prev[productId] ?? { rating: 0, comment: '' }), ...patch },
    }));
    setErrors((prev) => {
      if (!prev[productId]) return prev;
      const next = { ...prev };
      delete next[productId];
      return next;
    });
    setFormError(null);
  };

  const ratedProducts = products.filter((p) => canReview(p.productId) && (drafts[p.productId]?.rating ?? 0) > 0);
  const anyReviewable = products.some((p) => canReview(p.productId));
  const stillLoading = products.some((p) => eligibilityOf(p.productId) === 'loading');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (ratedProducts.length === 0) {
      setFormError('Vui lòng chấm sao cho ít nhất một sản phẩm.');
      return;
    }
    setSubmitting(true);
    setFormError(null);

    // Gửi song song từng sản phẩm; sản phẩm lỗi giữ lại để người dùng sửa và gửi lại
    const results = await Promise.allSettled(
      ratedProducts.map((p) => {
        const d = drafts[p.productId];
        return reviewService.create(p.productId, d.rating, d.comment.trim());
      }),
    );

    const newErrors: Record<number, string> = {};
    const newDone: Record<number, boolean> = {};
    results.forEach((r, i) => {
      const pid = ratedProducts[i].productId;
      if (r.status === 'fulfilled') newDone[pid] = true;
      else newErrors[pid] = r.reason instanceof Error ? r.reason.message : 'Không thể gửi đánh giá';
    });

    setDone((prev) => ({ ...prev, ...newDone }));
    setErrors(newErrors);
    setSubmitting(false);

    const successCount = Object.keys(newDone).length;
    if (Object.keys(newErrors).length === 0) {
      onSubmitReview(successCount);
      onClose();
    } else if (successCount > 0) {
      setFormError(
        `Đã gửi ${successCount}/${ratedProducts.length} đánh giá. Một số sản phẩm chưa gửi được, vui lòng kiểm tra bên dưới.`,
      );
    } else {
      setFormError('Chưa gửi được đánh giá nào, vui lòng kiểm tra bên dưới.');
    }
  };

  const renderStatus = (productId: number) => {
    const e = eligibilityOf(productId);
    if (done[productId]) {
      return (
        <span className="review-item__status review-item__status--done">
          <CheckCircle2 size={14} /> Đã gửi đánh giá
        </span>
      );
    }
    if (e === 'loading') {
      return (
        <span className="review-item__status">
          <Loader2 size={14} className="review-item__spin" /> Đang kiểm tra...
        </span>
      );
    }
    if (e === 'error') {
      return <span className="review-item__status review-item__status--muted">Không kiểm tra được quyền đánh giá</span>;
    }
    if (e.reason === 'ALREADY_REVIEWED') {
      return (
        <span className="review-item__status review-item__status--done">
          <CheckCircle2 size={14} /> Đã đánh giá
        </span>
      );
    }
    if (!e.canReview) {
      return <span className="review-item__status review-item__status--muted">Chưa thể đánh giá</span>;
    }
    return null;
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-container review-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="review-modal__title-group">
            <h3 className="modal-title">Đánh giá sản phẩm &bull; {order.orderCode}</h3>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        <form className="review-modal__form" onSubmit={handleSubmit}>
          <div className="modal-body">
            {products.length === 0 && (
              <p className="review-modal__note">Đơn hàng này không có sản phẩm nào có thể đánh giá.</p>
            )}

            {products.map((p) => {
              const enabled = canReview(p.productId);
              const draft = drafts[p.productId] ?? { rating: 0, comment: '' };
              return (
                <div key={p.productId} className={`review-item ${enabled ? '' : 'review-item--disabled'}`}>
                  <div className="review-item__head">
                    {p.imageUrl && <img className="review-item__img" src={p.imageUrl} alt={p.name} />}
                    <div className="review-item__info">
                      <span className="review-item__name">{p.name}</span>
                    </div>
                    {renderStatus(p.productId)}
                  </div>

                  {enabled && (
                    <>
                      <div className="review-stars-box">
                        <div className="review-stars-row">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              className={`star-btn ${star <= draft.rating ? 'star-btn--filled' : ''}`}
                              onClick={() => updateDraft(p.productId, { rating: star })}
                              aria-label={`${star} sao`}
                              disabled={submitting}
                            >
                              <Star size={24} />
                            </button>
                          ))}
                        </div>
                        <span className="rating-desc">{ratingText(draft.rating)}</span>
                      </div>

                      {draft.rating > 0 && (
                        <div className="review-comment-section">
                          <label className="field-lbl" htmlFor={`review-comment-${p.productId}`}>
                            Nhận xét (không bắt buộc):
                          </label>
                          <textarea
                            id={`review-comment-${p.productId}`}
                            className="review-textarea"
                            rows={2}
                            maxLength={MAX_COMMENT}
                            placeholder="Chia sẻ cảm nhận về độ tươi, hương vị, đóng gói..."
                            value={draft.comment}
                            onChange={(e) => updateDraft(p.productId, { comment: e.target.value })}
                            disabled={submitting}
                          />
                        </div>
                      )}
                    </>
                  )}

                  {errors[p.productId] && <p className="review-item__error">{errors[p.productId]}</p>}
                </div>
              );
            })}

            {!stillLoading && products.length > 0 && !anyReviewable && Object.keys(done).length === 0 && (
              <p className="review-modal__note">Bạn đã đánh giá hoặc chưa thể đánh giá các sản phẩm trong đơn này.</p>
            )}

            {/* Backend lưu đánh giá ở trạng thái VISIBLE ngay; admin có thể ẩn sau (kiểm duyệt hậu kiểm) */}
            <p className="review-modal__note">
              Đánh giá sẽ hiển thị công khai trên trang sản phẩm. Đánh giá vi phạm tiêu chuẩn cộng đồng có thể bị
              quản trị viên ẩn.
            </p>

            {formError && <p className="review-item__error">{formError}</p>}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
              Để sau
            </button>
            <button type="submit" className="btn-primary" disabled={submitting || ratedProducts.length === 0}>
              {submitting
                ? 'Đang gửi...'
                : ratedProducts.length > 0
                  ? `Gửi đánh giá (${ratedProducts.length})`
                  : 'Gửi đánh giá'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
