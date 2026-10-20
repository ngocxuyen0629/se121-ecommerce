import { useState, type FC } from 'react';
import { Search, QrCode, CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react';
import './TraceabilitySection.css';

interface TraceabilitySectionProps {
  onLookup?: (code: string) => void;
}

export const TraceabilitySection: FC<TraceabilitySectionProps> = ({ onLookup }) => {
  const [lookupCode, setLookupCode] = useState('');
  const [lookupResult, setLookupResult] = useState<string | null>(null);

  const steps = [
    {
      num: 1,
      title: 'Nhà vườn hợp tác',
      desc: 'Hơn 450 nhà vườn đạt chuẩn VietGAP & OCOP.',
    },
    {
      num: 2,
      title: 'Nhật ký canh tác số',
      desc: 'Ghi nhận phân bón hữu cơ, nguồn nước tưới tự nhiên.',
    },
    {
      num: 3,
      title: 'Thu hoạch & chọn lọc',
      desc: 'Hái sáng sớm 5h, chọn loại 1 và đóng gói lạnh.',
    },
    {
      num: 4,
      title: 'Kiểm nghiệm an toàn',
      desc: 'Test nhanh dư lượng BVTV và vi sinh định kỳ.',
    },
    {
      num: 5,
      title: 'Chuỗi lạnh giao nhà',
      desc: 'Xe lạnh chuyên dụng giao tươi giòn 2h tận cửa.',
    },
  ];

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const code = lookupCode.trim();
    if (!code) {
      setLookupResult('Vui lòng nhập mã tem truy xuất (ví dụ: TRACE-LOT-XOAICATHOALOC).');
      return;
    }
    setLookupResult(null);
    // Mã QR luôn có tiền tố TRACE-; cho phép nhập thẳng mã lô (LOT-...)
    onLookup?.(code);
  };

  return (
    <section className="traceability-section" id="truy-xuat">
      <div className="traceability-section__container">
        {/* Section Header */}
        <div className="traceability-section__header">
          <div className="traceability-section__badge">
            <Sparkles size={13} />
            <span>Hệ thống truy xuất nguồn gốc</span>
          </div>
          <h2 className="traceability-section__title">
            Biết rõ nông sản bạn đang mua
          </h2>
          <p className="traceability-section__subtitle">
            Mỗi bó rau, quả trái bán trên Nông Sản Việt đều có nhật ký hành trình số hoá từ trồng,
            nguồn nước tưới đến quá trình kiểm nghiệm an toàn.
          </p>
        </div>

        {/* 5-Step Progress */}
        <div className="traceability-steps">
          {steps.map((st) => (
            <div key={st.num} className="traceability-step-card">
              <div className="traceability-step-circle">
                <span>{st.num}</span>
              </div>
              <h4 className="traceability-step-title">{st.title}</h4>
              <p className="traceability-step-desc">{st.desc}</p>
            </div>
          ))}
        </div>

        {/* Lookup Interactive Box */}
        <div className="traceability-lookup-card">
          <div className="traceability-lookup__sample">
            <div className="traceability-lookup__qr">
              <QrCode size={36} className="text-green" />
            </div>
            <div className="traceability-lookup__info">
              <span className="traceability-lookup__tag">MẪU TEM XÁC THỰC</span>
              <h4 className="traceability-lookup__item-title">
                Lô rau cải thìa canh chuẩn Lô M Xanh
              </h4>
              <p className="traceability-lookup__item-meta">
                Thu hoạch lúc <strong>06:10 sáng nay</strong> tại HTX Đơn Dương • Mã VietGAP: <strong>100%</strong>
              </p>
            </div>
          </div>

          <form className="traceability-lookup__form" onSubmit={handleLookup}>
            <div className="traceability-lookup__input-wrap">
              <Search size={18} className="traceability-lookup__icon" />
              <input
                type="text"
                placeholder="Nhập mã truy xuất (Ví dụ: TRACE-LOT-XOAICATHOALOC)"
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value)}
              />
            </div>
            <button type="submit" className="traceability-lookup__btn">
              <ShieldCheck size={18} />
              <span>Kiểm tra mã nguồn gốc</span>
            </button>
          </form>

          {lookupResult && (
            <div className="traceability-lookup__result" role="status">
              <CheckCircle2 size={18} />
              <span>{lookupResult}</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
