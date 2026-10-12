import type { FC } from 'react';
import { ShieldCheck, ArrowRight, X } from 'lucide-react';

interface ProductPolicyBannerProps {
  showModal: boolean;
  onOpenModal: () => void;
  onCloseModal: () => void;
}

export const ProductPolicyBanner: FC<ProductPolicyBannerProps> = ({
  showModal,
  onOpenModal,
  onCloseModal,
}) => {
  return (
    <>
      {/* 24h Middle Guarantee Policy Banner */}
      <div className="plist-policy-banner">
        <div className="plist-policy-banner__left">
          <div className="plist-policy-banner__icon">
            <ShieldCheck size={26} />
          </div>
          <div>
            <h4 className="plist-policy-banner__title">
              Chính sách bao đổi 100% trong 24h từ nhà vườn
            </h4>
            <p className="plist-policy-banner__desc">
              Nếu nông sản dập nát, héo úa hoặc không đạt chất lượng cam kết, quý khách chụp ảnh và liên hệ hotline 1900 6868. Chúng tôi hoàn tiền hoặc gửi lại nông sản mới ngay lập tức.
            </p>
          </div>
        </div>
        <button
          type="button"
          className="plist-policy-banner__btn"
          onClick={onOpenModal}
        >
          <span>Xem chính sách bảo trợ</span>
          <ArrowRight size={14} />
        </button>
      </div>

      {/* Policy Details Modal */}
      {showModal && (
        <div
          className="pmodal"
          role="dialog"
          aria-modal="true"
          onClick={onCloseModal}
        >
          <div
            className="pmodal__box"
            style={{ gridTemplateColumns: '1fr', maxWidth: 540 }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="pmodal__close"
              onClick={onCloseModal}
            >
              <X size={18} />
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
              <div
                style={{
                  background: '#dcfce7',
                  color: '#166534',
                  padding: 10,
                  borderRadius: '50%',
                }}
              >
                <ShieldCheck size={28} />
              </div>
              <h3 style={{ margin: 0, fontSize: 18, color: '#14532d' }}>
                Chính sách bảo trợ &amp; Cam kết chất lượng
              </h3>
            </div>

            <p style={{ color: '#4b5563', lineHeight: 1.6, fontSize: 14 }}>
              Nông Sản Việt cam kết 100% sản phẩm được thu hái đúng kỹ thuật, kiểm soát nhiệt độ nghiêm ngặt qua chuỗi lạnh từ nông trại đến bàn ăn.
            </p>

            <ul style={{ paddingLeft: 20, color: '#374151', lineHeight: 1.8, fontSize: 13.5 }}>
              <li>
                <strong>Bao đổi 1 đổi 1 trong 24h:</strong> Đối với sản phẩm dập nát, hỏng úng hoặc không đúng chất lượng.
              </li>
              <li>
                <strong>Hoàn tiền ngay:</strong> Khách hàng chỉ cần gửi ảnh chụp sản phẩm qua Zalo/Hotline 1900 6868.
              </li>
              <li>
                <strong>Miễn phí giao lại:</strong> Đơn bù sẽ được giao ưu tiên trong vòng 2-4h tiếp theo.
              </li>
            </ul>

            <button
              type="button"
              className="shop-btn"
              style={{ marginTop: 16 }}
              onClick={onCloseModal}
            >
              Đã hiểu
            </button>
          </div>
        </div>
      )}
    </>
  );
};
