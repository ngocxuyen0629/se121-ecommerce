import type { FC } from 'react';
import { ArrowLeft, User, MapPin, Ticket, Heart, FileCheck2 } from 'lucide-react';
import type { UserProfile } from '../../../types/profile';

interface PlaceholderSectionProps {
  sectionId: string;
  user: UserProfile;
  onBackToOrders: () => void;
  onShowToast: (msg: string) => void;
}

export const PlaceholderSection: FC<PlaceholderSectionProps> = ({
  sectionId,
  user,
  onBackToOrders,
  onShowToast,
}) => {
  const getSectionContent = () => {
    switch (sectionId) {
      case 'personal_info':
        return {
          title: 'Thông tin cá nhân',
          subtitle: 'Quản lý thông tin tài khoản và xác thực hai lớp',
          icon: <User size={24} className="text-forest" />,
          body: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label style={{ fontSize: '12px', color: '#64748b', display: 'block', marginBottom: '4px' }}>Họ và tên</label>
                  <input type="text" readOnly value={user.name} style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc' }} />
                </div>
                <div>
                  <label style={{ fontSize: '12px', color: '#64748b', display: 'block', marginBottom: '4px' }}>Số điện thoại</label>
                  <input type="text" readOnly value={user.phone} style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc' }} />
                </div>
                <div>
                  <label style={{ fontSize: '12px', color: '#64748b', display: 'block', marginBottom: '4px' }}>Email</label>
                  <input type="text" readOnly value={user.email} style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc' }} />
                </div>
                <div>
                  <label style={{ fontSize: '12px', color: '#64748b', display: 'block', marginBottom: '4px' }}>Hạng hội viên</label>
                  <input type="text" readOnly value={`${user.tier} (${user.points} điểm)`} style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc' }} />
                </div>
              </div>
              <button
                type="button"
                className="btn-primary"
                style={{ width: 'fit-content' }}
                onClick={() => onShowToast('Cập nhật thông tin tài khoản thành công!')}
              >
                Lưu thay đổi
              </button>
            </div>
          ),
        };

      case 'addresses':
        return {
          title: 'Địa chỉ',
          subtitle: 'Địa chỉ giao hàng chuỗi lạnh mặc định của bạn',
          icon: <MapPin size={24} className="text-forest" />,
          body: (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ padding: '16px', border: '1px solid #86efac', borderRadius: '10px', background: '#f0fdf4' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <strong>{user.name} - {user.phone}</strong>
                  <span style={{ fontSize: '11px', background: '#15803d', color: '#ffffff', padding: '2px 8px', borderRadius: '9999px' }}>Mặc định</span>
                </div>
                <p style={{ margin: 0, fontSize: '13px', color: '#334155' }}>
                  18 Ngõ 42 Liễu Giai, Phường Liễu Giai, Quận Ba Đình, Hà Nội
                </p>
              </div>
            </div>
          ),
        };

      case 'vouchers':
        return {
          title: 'Ví voucher & Điểm thưởng',
          subtitle: 'Mã giảm giá chuỗi lạnh và ưu đãi thành viên Sen Vàng',
          icon: <Ticket size={24} className="text-forest" />,
          body: (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div style={{ padding: '14px', border: '1px dashed #f59e0b', borderRadius: '10px', background: '#fffbeb' }}>
                <strong style={{ display: 'block', color: '#b45309' }}>VIETCHUOILANH</strong>
                <p style={{ margin: '4px 0', fontSize: '12px' }}>Giảm 25.000đ phí vận chuyển chuỗi lạnh IoT</p>
                <span style={{ fontSize: '11px', color: '#78350f' }}>HSD: 31/12/2026</span>
              </div>
              <div style={{ padding: '14px', border: '1px dashed #16a34a', borderRadius: '10px', background: '#f0fdf4' }}>
                <strong style={{ display: 'block', color: '#15803d' }}>SENVANG15</strong>
                <p style={{ margin: '4px 0', fontSize: '12px' }}>Giảm 15% tối đa 50.000đ cho đơn rau củ VietGAP</p>
                <span style={{ fontSize: '11px', color: '#166534' }}>HSD: 15/11/2026</span>
              </div>
            </div>
          ),
        };

      case 'farms':
        return {
          title: 'Yêu thích',
          subtitle: 'Danh sách 6 Hợp tác xã liên kết trực tiếp bạn đang theo dõi',
          icon: <Heart size={24} className="text-forest" />,
          body: (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div style={{ padding: '14px', border: '1px solid #e2e8f0', borderRadius: '10px', background: '#ffffff' }}>
                <strong>HTX Rau Sạch Đa Quý</strong>
                <p style={{ margin: '4px 0', fontSize: '12px', color: '#64748b' }}>Đà Lạt, Lâm Đồng &bull; Chứng nhận VietGAP</p>
                <span style={{ fontSize: '11px', color: '#15803d', fontWeight: 600 }}>12 sản phẩm đang mở bán</span>
              </div>
              <div style={{ padding: '14px', border: '1px solid #e2e8f0', borderRadius: '10px', background: '#ffffff' }}>
                <strong>HTX Bưởi Da Xanh Mỏ Cày Bắc</strong>
                <p style={{ margin: '4px 0', fontSize: '12px', color: '#64748b' }}>Bến Tre &bull; Đạt chuẩn OCOP 4 sao</p>
                <span style={{ fontSize: '11px', color: '#15803d', fontWeight: 600 }}>8 sản phẩm đang mở bán</span>
              </div>
            </div>
          ),
        };

      default:
        return {
          title: 'Nhật ký truy xuất đã lưu',
          subtitle: 'Các lô hàng nông sản bạn đã quét mã QR kiểm định',
          icon: <FileCheck2 size={24} className="text-forest" />,
          body: (
            <p style={{ color: '#64748b', fontSize: '13px' }}>
              Bạn đang lưu 3 nhật ký nông vụ của đơn hàng #NSV-89428 và #NSV-87102.
            </p>
          ),
        };
    }
  };

  const content = getSectionContent();

  return (
    <div style={{
      background: '#ffffff',
      border: '1px solid #e5e7eb',
      borderRadius: '14px',
      padding: '24px',
      boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
      flex: 1,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {content.icon}
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 700, margin: 0, color: '#0f172a' }}>{content.title}</h2>
            <p style={{ fontSize: '12.5px', color: '#64748b', margin: '2px 0 0 0' }}>{content.subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          className="btn-secondary"
          onClick={onBackToOrders}
          style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <ArrowLeft size={14} />
          <span>Về lịch sử đơn hàng</span>
        </button>
      </div>

      <div>{content.body}</div>
    </div>
  );
};
