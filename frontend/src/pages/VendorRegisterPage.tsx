import { useEffect, useState, type FC, type ReactNode } from 'react';
import {
  BadgeCheck,
  CircleCheck,
  CircleX,
  ClipboardCheck,
  Clock,
  Factory,
  FileText,
  Headphones,
  Hourglass,
  Info,
  LoaderCircle,
  LocateFixed,
  Lock,
  MapPin,
  PhoneCall,
  QrCode,
  Save,
  Send,
  ShieldCheck,
  Sprout,
  Store,
  Truck,
  User,
  Users,
} from 'lucide-react';
import { HomeHeader } from '../components/home/HomeHeader';
import { ProfileBreadcrumb } from '../components/profile/ProfileBreadcrumb';
import { ProfileFooter } from '../components/profile/ProfileFooter';
import { FileUploadSlot, type DocValue } from '../components/vendor-register/FileUploadSlot';
import { vendorService } from '../services/vendorService';
import { navigateToVendorChannel } from '../utils/navigation';
import { uploadService } from '../services/uploadService';
import { getStoredCartCount, subscribeCartCount } from '../services/cartStorage';
import type { BusinessType, VendorApplicationPayload, VendorProfile } from '../types/vendor';
import farmBanner from '../assets/farm-banner.jpg';
import './VendorRegisterPage.css';

interface VendorRegisterPageProps {
  onNavigateHome: () => void;
  onNavigateAuth: (tab?: 'login' | 'register') => void;
  onNavigateProfile: (tab?: string) => void;
  onNavigateCart?: () => void;
  onNavigateProducts?: (categoryId?: number, keyword?: string) => void;
  currentUser?: { fullName?: string; email?: string } | null;
  onLogout?: () => void;
}

// ===== Cấu hình hiển thị =====

const BUSINESS_TYPES: { value: BusinessType; title: string; desc: string; icon: ReactNode }[] = [
  { value: 'INDIVIDUAL', title: 'Nông hộ / Cá nhân', desc: 'Sản xuất cá nhân, quy mô vườn hộ gia đình.', icon: <User size={18} /> },
  { value: 'COOPERATIVE', title: 'Hợp tác xã (HTX)', desc: 'Đại diện HTX nông nghiệp, liên minh sản xuất.', icon: <Users size={18} /> },
  { value: 'ENTERPRISE', title: 'Trang trại / Công ty', desc: 'Trang trại quy mô lớn hoặc công ty nông nghiệp.', icon: <Factory size={18} /> },
];

const BUSINESS_TYPE_LABEL: Record<BusinessType, string> = {
  INDIVIDUAL: 'Nông hộ / Cá nhân',
  COOPERATIVE: 'Hợp tác xã',
  ENTERPRISE: 'Trang trại / Công ty',
};

const STEPS = ['Thông tin chung', 'Giấy tờ xác minh', 'Xác nhận gửi'];

const PROCESS_STEPS = [
  { title: 'Tiếp nhận hồ sơ', desc: 'Hồ sơ được đưa vào hàng đợi thẩm định của hệ thống.', tag: 'Đã tiếp nhận' },
  { title: 'Kiểm tra pháp lý', desc: 'Quản trị viên đối chiếu giấy tờ pháp lý và thông tin nhà vườn.', tag: 'Kiểm tra giấy tờ' },
  { title: 'Kích hoạt gian hàng', desc: 'Hồ sơ hợp lệ, tài khoản được cấp quyền nhà cung cấp.', tag: 'Cấp quyền bán hàng' },
  { title: 'Khai báo chứng nhận', desc: 'Tải lên chứng nhận VietGAP / OCOP / hữu cơ để quản trị viên xác thực.', tag: 'Xác thực chất lượng' },
  { title: 'Đăng bán nông sản', desc: 'Tạo sản phẩm, gắn chứng nhận và gửi duyệt để lên sàn.', tag: 'Bắt đầu bán hàng' },
];

const BENEFITS = [
  { icon: <ShieldCheck size={16} />, title: 'Nguồn gốc minh bạch', desc: 'Kết nối trực tiếp tới người tiêu dùng, loại bỏ trung gian ép giá.' },
  { icon: <Truck size={16} />, title: 'Tiếp cận toàn quốc', desc: 'Hệ thống đơn hàng và giao nhận đến khách hàng trên cả nước.' },
  { icon: <BadgeCheck size={16} />, title: 'Tôn vinh chứng nhận', desc: 'VietGAP, OCOP, hữu cơ được gắn huy hiệu trực tiếp lên sản phẩm.' },
  { icon: <QrCode size={16} />, title: 'Mã QR truy xuất', desc: 'Mỗi lô hàng có nhật ký canh tác và mã QR truy xuất riêng.' },
];

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const PHONE_REGEX = /^(0|\+84)\d{9}$/;

// ===== Kiểu dữ liệu form =====

type DocKey = 'businessLicenseUrl' | 'idCardFrontUrl' | 'idCardBackUrl' | 'landUseCertUrl';

interface InfoForm {
  representativeName: string;
  phoneNumber: string;
  businessType: BusinessType | '';
  name: string;
  province: string;
  district: string;
  ward: string;
  address: string;
  description: string;
  latitude: number | null;
  longitude: number | null;
}

interface Draft {
  info: InfoForm;
  docs: Partial<Record<DocKey, DocValue>>;
}

const EMPTY_INFO: InfoForm = {
  representativeName: '',
  phoneNumber: '',
  businessType: '',
  name: '',
  province: '',
  district: '',
  ward: '',
  address: '',
  description: '',
  latitude: null,
  longitude: null,
};

// ===== Helpers =====

const fileNameFromUrl = (url: string) => decodeURIComponent(url.split('/').pop() || 'tai-lieu');

const toDoc = (url?: string | null): DocValue | undefined => (url ? { url, fileName: fileNameFromUrl(url) } : undefined);

const formatDate = (value?: string | null) => {
  if (!value) return '';
  const d = new Date(value.replace(' ', 'T'));
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('vi-VN');
};

const formatCoords = (lat: number, lng: number) =>
  `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lng).toFixed(4)}° ${lng >= 0 ? 'E' : 'W'}`;

const getAccountEmail = (fallback?: string) => {
  try {
    const raw = localStorage.getItem('user') || sessionStorage.getItem('user');
    return (raw ? JSON.parse(raw).email : '') || fallback || '';
  } catch {
    return fallback || '';
  }
};

const isLoggedIn = () => Boolean(localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken'));

export const VendorRegisterPage: FC<VendorRegisterPageProps> = ({
  onNavigateHome,
  onNavigateAuth,
  onNavigateProfile,
  onNavigateCart,
  onNavigateProducts,
  currentUser,
  onLogout,
}) => {
  const email = getAccountEmail(currentUser?.email);
  const draftKey = `vendorApplicationDraft:${email || 'guest'}`;

  const [mode, setMode] = useState<'loading' | 'guest' | 'form' | 'status'>(isLoggedIn() ? 'loading' : 'guest');
  const [existing, setExisting] = useState<VendorProfile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [info, setInfo] = useState<InfoForm>(EMPTY_INFO);
  const [docs, setDocs] = useState<Partial<Record<DocKey, DocValue>>>({});
  const [agreed, setAgreed] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [cartCount, setCartCount] = useState(() => getStoredCartCount());

  useEffect(() => subscribeCartCount(setCartCount), []);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 3200);
  };

  const fillFromProfile = (p: VendorProfile) => {
    setInfo({
      representativeName: p.representativeName || '',
      phoneNumber: p.phoneNumber || '',
      businessType: p.businessType || '',
      name: p.name || '',
      province: p.province || '',
      district: p.district || '',
      ward: p.ward || '',
      address: p.address || '',
      description: p.description || '',
      latitude: p.latitude ?? null,
      longitude: p.longitude ?? null,
    });
    setDocs({
      businessLicenseUrl: toDoc(p.businessLicenseUrl),
      idCardFrontUrl: toDoc(p.idCardFrontUrl),
      idCardBackUrl: toDoc(p.idCardBackUrl),
      landUseCertUrl: toDoc(p.landUseCertUrl),
    });
  };

  const loadDraft = () => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const draft: Draft = JSON.parse(raw);
      setInfo({ ...EMPTY_INFO, ...draft.info });
      setDocs(draft.docs || {});
    } catch {
      // bỏ qua bản nháp hỏng
    }
  };

  // Tải hồ sơ hiện có (nếu đã từng nộp)
  useEffect(() => {
    if (!isLoggedIn()) return;
    vendorService
      .getMyApplication()
      .then((profile) => {
        setExisting(profile);
        if (!profile) {
          loadDraft();
          setMode('form');
        } else if (profile.status === 'REJECTED') {
          fillFromProfile(profile);
          setMode('form');
        } else {
          setMode('status');
        }
      })
      .catch((err: Error) => {
        setLoadError(err.message);
        loadDraft();
        setMode('form');
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ===== Cập nhật form =====

  const clearError = (key: string) => {
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const updateInfo = <K extends keyof InfoForm>(key: K, value: InfoForm[K]) => {
    setInfo((prev) => ({ ...prev, [key]: value }));
    clearError(key);
  };

  const uploadFile = async (slotKey: string, file: File): Promise<DocValue | null> => {
    if (file.size > MAX_FILE_SIZE) {
      showToast('File vượt quá 10MB, vui lòng chọn file nhỏ hơn', 'error');
      return null;
    }
    setUploading(slotKey);
    try {
      const res = await uploadService.upload(file, 'VENDOR_DOCUMENT');
      return { url: res.url, fileName: res.fileName || file.name, size: res.size || file.size };
    } catch (err) {
      showToast((err as Error).message || 'Tải tệp lên thất bại', 'error');
      return null;
    } finally {
      setUploading(null);
    }
  };

  const handleDocSelect = async (key: DocKey, file: File) => {
    const doc = await uploadFile(key, file);
    if (!doc) return;
    setDocs((prev) => ({ ...prev, [key]: doc }));
    clearError(key);
  };

  const removeDoc = (key: DocKey) => setDocs((prev) => ({ ...prev, [key]: undefined }));

  const handleLocate = () => {
    if (!navigator.geolocation) {
      showToast('Trình duyệt không hỗ trợ định vị', 'error');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setInfo((prev) => ({
          ...prev,
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        }));
        setLocating(false);
      },
      () => {
        setLocating(false);
        showToast('Không lấy được vị trí. Hãy cho phép quyền định vị và thử lại', 'error');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // ===== Kiểm tra dữ liệu =====

  const needsBusinessLicense = info.businessType !== '' && info.businessType !== 'INDIVIDUAL';

  const validateInfo = (): Record<string, string> => {
    const e: Record<string, string> = {};
    if (!info.representativeName.trim()) e.representativeName = 'Vui lòng nhập họ tên người đại diện';
    if (!info.phoneNumber.trim()) e.phoneNumber = 'Vui lòng nhập số điện thoại';
    else if (!PHONE_REGEX.test(info.phoneNumber.replace(/\s/g, ''))) e.phoneNumber = 'Số điện thoại không hợp lệ';
    if (!info.businessType) e.businessType = 'Vui lòng chọn loại hình tổ chức';
    if (!info.name.trim()) e.name = 'Vui lòng nhập tên nhà cung cấp';
    if (!info.province.trim()) e.province = 'Vui lòng nhập Tỉnh/Thành phố';
    if (!info.district.trim()) e.district = 'Vui lòng nhập Quận/Huyện';
    if (!info.ward.trim()) e.ward = 'Vui lòng nhập Phường/Xã';
    if (!info.address.trim()) e.address = 'Vui lòng nhập địa chỉ khu vực sản xuất';
    return e;
  };

  const validateDocs = (): Record<string, string> => {
    const e: Record<string, string> = {};
    if (needsBusinessLicense && !docs.businessLicenseUrl) e.businessLicenseUrl = 'Vui lòng tải lên giấy chứng nhận đăng ký';
    if (!docs.idCardFrontUrl) e.idCardFrontUrl = 'Vui lòng tải lên mặt trước CCCD';
    if (!docs.idCardBackUrl) e.idCardBackUrl = 'Vui lòng tải lên mặt sau CCCD';
    return e;
  };

  const infoDone = Object.keys(validateInfo()).length === 0;
  const docsDone = Object.keys(validateDocs()).length === 0;
  const stepDone = [infoDone, docsDone, agreed];
  const currentStep = stepDone.findIndex((d) => !d);

  const requiredDocCount = needsBusinessLicense ? 3 : 2;
  const uploadedRequiredDocs =
    (needsBusinessLicense && docs.businessLicenseUrl ? 1 : 0) + (docs.idCardFrontUrl ? 1 : 0) + (docs.idCardBackUrl ? 1 : 0);

  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' });

  // ===== Lưu nháp & Gửi hồ sơ =====

  const handleSaveDraft = () => {
    const draft: Draft = { info, docs };
    localStorage.setItem(draftKey, JSON.stringify(draft));
    showToast('Đã lưu bản nháp trên thiết bị này');
  };

  const handleSubmit = async () => {
    const allErrors: Record<string, string> = { ...validateInfo(), ...validateDocs() };
    if (!agreed) allErrors.agreed = 'Vui lòng xác nhận cam kết trước khi gửi hồ sơ';
    setErrors(allErrors);

    const firstKey = Object.keys(allErrors)[0];
    if (firstKey) {
      scrollTo(`field-${firstKey}`);
      showToast('Vui lòng hoàn thiện các thông tin còn thiếu', 'error');
      return;
    }

    const payload: VendorApplicationPayload = {
      representativeName: info.representativeName.trim(),
      phoneNumber: info.phoneNumber.replace(/\s/g, ''),
      businessType: info.businessType as BusinessType,
      name: info.name.trim(),
      province: info.province.trim(),
      district: info.district.trim(),
      ward: info.ward.trim(),
      address: info.address.trim(),
      latitude: info.latitude,
      longitude: info.longitude,
      description: info.description.trim() || undefined,
      businessLicenseUrl: docs.businessLicenseUrl?.url,
      idCardFrontUrl: docs.idCardFrontUrl?.url,
      idCardBackUrl: docs.idCardBackUrl?.url,
      landUseCertUrl: docs.landUseCertUrl?.url,
    };

    setSubmitting(true);
    try {
      const res = await vendorService.submitApplication(payload);
      localStorage.removeItem(draftKey);
      setExisting(res);
      setMode('status');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast('Gửi hồ sơ thành công! Vui lòng chờ quản trị viên thẩm định');
    } catch (err) {
      showToast((err as Error).message || 'Gửi hồ sơ thất bại', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // ===== Render helpers =====

  const fieldError = (key: string) => (errors[key] ? <p className="vreg-error">{errors[key]}</p> : null);
  const inputClass = (key: string) => `vreg-input ${errors[key] ? 'vreg-input--error' : ''}`;

  const textField = (
    key: 'representativeName' | 'phoneNumber' | 'name' | 'province' | 'district' | 'ward' | 'address',
    label: string,
    placeholder: string,
    type = 'text'
  ) => (
    <div className="vreg-field" id={`field-${key}`}>
      <label className="vreg-label" htmlFor={`vreg-${key}`}>
        {label} <span className="vreg-required">*</span>
      </label>
      <input
        id={`vreg-${key}`}
        type={type}
        className={inputClass(key)}
        placeholder={placeholder}
        value={info[key]}
        onChange={(e) => updateInfo(key, e.target.value)}
      />
      {fieldError(key)}
    </div>
  );

  const renderAside = () => (
    <aside className="vreg-aside">
      <div className="vreg-aside__card">
        <div className="vreg-aside__hero" style={{ backgroundImage: `url(${farmBanner})` }}>
          <span className="vreg-aside__badge">
            <Sprout size={12} /> Nông nghiệp bền vững
          </span>
          <h2 className="vreg-aside__title">Trở thành nhà cung cấp</h2>
          <p className="vreg-aside__subtitle">Đưa nông sản của bạn đến gần hơn với hàng triệu gia đình Việt.</p>
        </div>
        <div className="vreg-aside__body">
          <h3 className="vreg-aside__heading">Đặc quyền khi tham gia sàn Nông Sản Việt</h3>
          <ul className="vreg-benefits">
            {BENEFITS.map((b) => (
              <li key={b.title} className="vreg-benefits__item">
                <span className="vreg-benefits__icon">{b.icon}</span>
                <p>
                  <strong>{b.title}:</strong> {b.desc}
                </p>
              </li>
            ))}
          </ul>
          <div className="vreg-aside__network">
            <Users size={20} />
            <div>
              <strong>Mạng lưới HTX & nhà vườn</strong>
              <span>Hợp tác cùng các nhà vườn đạt chuẩn VietGAP, OCOP trên cả nước.</span>
            </div>
          </div>
        </div>
      </div>

      <div className="vreg-aside__support">
        <div className="vreg-aside__support-text">
          <span className="vreg-aside__support-label">
            <Headphones size={13} /> Hỗ trợ kỹ thuật
          </span>
          <strong>Cần trợ giúp điền hồ sơ?</strong>
          <span>Gọi kỹ sư nông nghiệp: 1900 6868</span>
        </div>
        <a href="tel:19006868" className="vreg-aside__call" aria-label="Gọi tổng đài hỗ trợ 1900 6868">
          <PhoneCall size={18} />
        </a>
      </div>
    </aside>
  );

  const renderProcess = (activeIndex: number) => (
    <section className="vreg-process">
      <span className="vreg-process__eyebrow">Minh bạch & bảo mật</span>
      <h2 className="vreg-process__title">Điều gì xảy ra sau khi bạn gửi hồ sơ?</h2>
      <p className="vreg-process__desc">
        Để bảo vệ người tiêu dùng và uy tín của người nông dân chân chính, mỗi tài khoản bán hàng đều trải qua quy
        trình thẩm định 5 bước.
      </p>
      <ol className="vreg-process__list">
        {PROCESS_STEPS.map((s, i) => (
          <li
            key={s.title}
            className={`vreg-process__step ${i < activeIndex ? 'vreg-process__step--done' : ''} ${
              i === activeIndex ? 'vreg-process__step--active' : ''
            }`}
          >
            <span className="vreg-process__num">{i < activeIndex ? <CircleCheck size={16} /> : i + 1}</span>
            <h4>{s.title}</h4>
            <p>{s.desc}</p>
            <span className="vreg-process__tag">{s.tag}</span>
          </li>
        ))}
      </ol>
      <div className="vreg-process__note">
        <Clock size={15} />
        <span>
          <strong>Thời gian xử lý dự kiến:</strong> từ 24h – 48h làm việc. Kết quả sẽ hiển thị tại trang này.
        </span>
      </div>
    </section>
  );

  const renderStatus = () => {
    if (!existing) return null;
    const statusConfig = {
      PENDING_APPROVAL: {
        icon: <Hourglass size={26} />,
        tone: 'pending',
        title: 'Hồ sơ đang chờ thẩm định',
        desc: `Chúng tôi đã nhận hồ sơ của ${existing.name}${
          existing.createdAt ? ` (tạo ngày ${formatDate(existing.createdAt)})` : ''
        }. Quản trị viên sẽ kiểm tra và phản hồi trong 24h – 48h làm việc.`,
      },
      APPROVED: {
        icon: <BadgeCheck size={26} />,
        tone: 'approved',
        title: 'Gian hàng đã được duyệt',
        desc: 'Chúc mừng! Bạn đã trở thành nhà cung cấp của Nông Sản Việt. Hãy vào Kênh người bán để bắt đầu đăng sản phẩm.',
      },
      LOCKED: {
        icon: <Lock size={26} />,
        tone: 'danger',
        title: 'Gian hàng đang tạm khóa',
        desc: 'Gian hàng của bạn đã bị tạm khóa. Vui lòng liên hệ tổng đài 1900 6868 để được hỗ trợ.',
      },
      REJECTED: {
        icon: <CircleX size={26} />,
        tone: 'danger',
        title: 'Hồ sơ bị từ chối',
        desc: existing.rejectionReason || '',
      },
    }[existing.status];

    const docLinks = [
      { label: 'Giấy chứng nhận đăng ký', url: existing.businessLicenseUrl },
      { label: 'CCCD mặt trước', url: existing.idCardFrontUrl },
      { label: 'CCCD mặt sau', url: existing.idCardBackUrl },
      { label: 'Quyền sử dụng đất', url: existing.landUseCertUrl },
    ].filter((d): d is { label: string; url: string } => Boolean(d.url));

    return (
      <div className="vreg-card">
        <div className={`vreg-status vreg-status--${statusConfig.tone}`}>
          <div className="vreg-status__icon">{statusConfig.icon}</div>
          <div>
            <h1 className="vreg-status__title">{statusConfig.title}</h1>
            <p className="vreg-status__desc">{statusConfig.desc}</p>
          </div>
        </div>

        <h3 className="vreg-section__title">
          <Store size={18} /> Hồ sơ đã gửi
        </h3>
        <dl className="vreg-summary-grid">
          <div>
            <dt>Tên nhà cung cấp</dt>
            <dd>{existing.name}</dd>
          </div>
          <div>
            <dt>Loại hình</dt>
            <dd>{existing.businessType ? BUSINESS_TYPE_LABEL[existing.businessType] : '—'}</dd>
          </div>
          <div>
            <dt>Người đại diện</dt>
            <dd>{existing.representativeName || '—'}</dd>
          </div>
          <div>
            <dt>Số điện thoại</dt>
            <dd>{existing.phoneNumber || '—'}</dd>
          </div>
          <div className="vreg-summary-grid__wide">
            <dt>Khu vực sản xuất</dt>
            <dd>
              {[existing.address, existing.ward, existing.district, existing.province].filter(Boolean).join(', ') || '—'}
            </dd>
          </div>
          {docLinks.length > 0 && (
            <div className="vreg-summary-grid__wide">
              <dt>Giấy tờ pháp lý</dt>
              <dd className="vreg-doc-links">
                {docLinks.map((d) => (
                  <a key={d.label} href={d.url} target="_blank" rel="noreferrer">
                    <FileText size={13} /> {d.label}
                  </a>
                ))}
              </dd>
            </div>
          )}
        </dl>

        <div className="vreg-actions">
          {existing.status === 'PENDING_APPROVAL' && (
            <button
              type="button"
              className="vreg-btn vreg-btn--primary"
              onClick={() => {
                fillFromProfile(existing);
                setAgreed(false);
                setErrors({});
                setMode('form');
              }}
            >
              Cập nhật hồ sơ
            </button>
          )}
          {existing.status === 'APPROVED' && (
            <button type="button" className="vreg-btn vreg-btn--primary" onClick={navigateToVendorChannel}>
              <Store size={16} /> Vào kênh người bán
            </button>
          )}
          <button type="button" className="vreg-btn vreg-btn--ghost" onClick={() => onNavigateProfile('personal_info')}>
            Về trang tài khoản
          </button>
        </div>
      </div>
    );
  };

  const renderForm = () => (
    <div className="vreg-card">
      <h1 className="vreg-card__title">Đăng ký nhà cung cấp</h1>
      <p className="vreg-card__subtitle">
        Vui lòng cung cấp thông tin để chúng tôi xác minh hồ sơ và kích hoạt tài khoản nhà vườn của bạn.
      </p>

      {existing?.status === 'REJECTED' && (
        <div className="vreg-alert vreg-alert--danger">
          <CircleX size={18} />
          <div>
            <strong>Hồ sơ trước đã bị từ chối</strong>
            <p>Lý do: {existing.rejectionReason || 'Vui lòng kiểm tra lại thông tin và giấy tờ.'}</p>
            <p>Hãy cập nhật theo góp ý và gửi lại hồ sơ.</p>
          </div>
        </div>
      )}
      {loadError && (
        <div className="vreg-alert vreg-alert--warning">
          <Info size={18} />
          <div>
            <strong>Chưa tải được hồ sơ hiện có</strong>
            <p>{loadError}</p>
          </div>
        </div>
      )}

      {/* Stepper */}
      <ol className="vreg-stepper">
        {STEPS.map((label, i) => {
          const done = stepDone[i];
          const active = i === currentStep;
          return (
            <li
              key={label}
              className={`vreg-stepper__item ${done ? 'vreg-stepper__item--done' : ''} ${
                active ? 'vreg-stepper__item--active' : ''
              }`}
            >
              <button type="button" onClick={() => scrollTo(`section-${i + 1}`)}>
                <span className="vreg-stepper__dot">{done ? <CircleCheck size={15} /> : i + 1}</span>
                <span className="vreg-stepper__label">
                  {i + 1}. {label}
                  {active && <em>(Đang làm)</em>}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {/* Phần 1 */}
      <section id="section-1" className="vreg-section">
        <h3 className="vreg-section__title">
          <User size={18} /> Phần 1: Thông tin nhà cung cấp
        </h3>

        <div className="vreg-grid vreg-grid--2-1">
          {textField('representativeName', 'Họ và tên người đại diện / chủ hộ', 'Nguyễn Văn An')}
          {textField('phoneNumber', 'Số điện thoại liên hệ', '0918 234 567', 'tel')}
        </div>

        <div className="vreg-field">
          <label className="vreg-label" htmlFor="vreg-email">
            Email nhận thông báo đơn hàng & thông tin pháp lý
          </label>
          <input id="vreg-email" className="vreg-input vreg-input--readonly" value={email} readOnly />
          <span className="vreg-hint">Email lấy theo tài khoản đăng nhập hiện tại.</span>
        </div>

        <div className="vreg-field" id="field-businessType">
          <span className="vreg-label">
            Loại hình tổ chức sản xuất <span className="vreg-required">*</span>
          </span>
          <div className="vreg-choice-grid" role="radiogroup" aria-label="Loại hình tổ chức sản xuất">
            {BUSINESS_TYPES.map((t) => {
              const selected = info.businessType === t.value;
              return (
                <button
                  key={t.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`vreg-choice ${selected ? 'vreg-choice--selected' : ''}`}
                  onClick={() => updateInfo('businessType', t.value)}
                >
                  <span className="vreg-choice__head">
                    <span className="vreg-choice__icon">{t.icon}</span>
                    <span className={`vreg-radio ${selected ? 'vreg-radio--on' : ''}`} />
                  </span>
                  <strong>{t.title}</strong>
                  <span>{t.desc}</span>
                </button>
              );
            })}
          </div>
          {fieldError('businessType')}
        </div>

        {textField('name', 'Tên nhà cung cấp / Tên HTX / Tên thương hiệu nông sản', 'HTX Nông nghiệp Hữu cơ Ba Vì')}

        <div className="vreg-grid vreg-grid--3">
          {textField('province', 'Tỉnh / Thành phố', 'Hà Nội')}
          {textField('district', 'Quận / Huyện / Thị xã', 'Huyện Ba Vì')}
          {textField('ward', 'Phường / Xã', 'Xã Vân Hòa')}
        </div>

        {textField('address', 'Địa chỉ khu vực sản xuất / Vùng trồng tập trung', 'Thôn Xoan, Xã Vân Hòa, Huyện Ba Vì, Hà Nội')}

        <div className="vreg-gps">
          <MapPin size={18} className="vreg-gps__icon" />
          <div className="vreg-gps__text">
            <strong>Tọa độ vùng canh tác (GPS)</strong>
            <span>
              {info.latitude !== null && info.longitude !== null
                ? formatCoords(info.latitude, info.longitude)
                : 'Chưa cập nhật — dùng để hiển thị vùng trồng khi khách truy xuất nguồn gốc'}
            </span>
          </div>
          <button type="button" className="vreg-link-btn" onClick={handleLocate} disabled={locating}>
            {locating ? <LoaderCircle size={14} className="vreg-spin" /> : <LocateFixed size={14} />}
            {info.latitude !== null ? 'Cập nhật vị trí' : 'Lấy vị trí hiện tại'}
          </button>
        </div>

        <div className="vreg-field">
          <label className="vreg-label" htmlFor="vreg-desc">
            Giới thiệu nhà vườn <span className="vreg-optional">Không bắt buộc</span>
          </label>
          <textarea
            id="vreg-desc"
            className="vreg-input vreg-textarea"
            rows={3}
            placeholder="Quy mô, sản phẩm chủ lực, phương thức canh tác..."
            value={info.description}
            onChange={(e) => updateInfo('description', e.target.value)}
          />
        </div>
      </section>

      {/* Phần 2 */}
      <section id="section-2" className="vreg-section">
        <h3 className="vreg-section__title">
          <ShieldCheck size={18} /> Phần 2: Giấy tờ pháp lý xác minh
        </h3>
        <p className="vreg-section__desc">
          Giấy tờ được sử dụng để xác minh tính chính danh của nhà cung cấp. Hồ sơ sẽ được quản trị viên kiểm tra
          trước khi tài khoản được phê duyệt bán hàng.
        </p>
        <div className="vreg-alert vreg-alert--warning">
          <Info size={18} />
          <div>
            <strong>Quy trình thẩm định hồ sơ</strong>
            <p>
              Tài liệu đính kèm sẽ được cán bộ thẩm định của Nông Sản Việt kiểm tra đối chiếu. Hệ thống không tự động
              cấp phép nhằm bảo vệ chất lượng chuỗi cung ứng.
            </p>
          </div>
        </div>

        <div id="field-businessLicenseUrl">
          <FileUploadSlot
            id="vreg-doc-license"
            label="1. Giấy chứng nhận đăng ký HTX / Đăng ký kinh doanh"
            required={needsBusinessLicense}
            optional={!needsBusinessLicense}
            hint="Định dạng PDF, JPG, PNG — tối đa 10MB"
            value={docs.businessLicenseUrl}
            uploading={uploading === 'businessLicenseUrl'}
            error={errors.businessLicenseUrl}
            onSelect={(f) => handleDocSelect('businessLicenseUrl', f)}
            onRemove={() => removeDoc('businessLicenseUrl')}
          />
        </div>
        <div className="vreg-grid vreg-grid--2">
          <div id="field-idCardFrontUrl">
            <FileUploadSlot
              id="vreg-doc-id-front"
              label="2. CCCD người đại diện — mặt trước"
              required
              hint="JPG, PNG, PDF — tối đa 10MB"
              value={docs.idCardFrontUrl}
              uploading={uploading === 'idCardFrontUrl'}
              error={errors.idCardFrontUrl}
              onSelect={(f) => handleDocSelect('idCardFrontUrl', f)}
              onRemove={() => removeDoc('idCardFrontUrl')}
            />
          </div>
          <div id="field-idCardBackUrl">
            <FileUploadSlot
              id="vreg-doc-id-back"
              label="3. CCCD người đại diện — mặt sau"
              required
              hint="JPG, PNG, PDF — tối đa 10MB"
              value={docs.idCardBackUrl}
              uploading={uploading === 'idCardBackUrl'}
              error={errors.idCardBackUrl}
              onSelect={(f) => handleDocSelect('idCardBackUrl', f)}
              onRemove={() => removeDoc('idCardBackUrl')}
            />
          </div>
        </div>
        <FileUploadSlot
          id="vreg-doc-land"
          label="4. Quyền sử dụng đất canh tác / Hợp đồng liên kết nông hộ"
          optional
          compact
          hint="Chưa tải tệp lên (hỗ trợ xác minh vùng trồng)"
          value={docs.landUseCertUrl}
          uploading={uploading === 'landUseCertUrl'}
          onSelect={(f) => handleDocSelect('landUseCertUrl', f)}
          onRemove={() => removeDoc('landUseCertUrl')}
        />
      </section>

      {/* Phần 3 */}
      <section id="section-3" className="vreg-section">
        <h3 className="vreg-section__title">
          <ClipboardCheck size={18} /> Phần 3: Tổng hợp hồ sơ & Cam kết
        </h3>
        <ul className="vreg-review">
          <li>
            <span>Thông tin tổ chức</span>
            <strong className={infoDone ? 'vreg-ok' : 'vreg-warn'}>
              {infoDone ? <CircleCheck size={14} /> : <Info size={14} />} {info.name.trim() || 'Chưa hoàn thiện'}
            </strong>
          </li>
          <li>
            <span>Giấy tờ pháp lý</span>
            <strong className={docsDone ? 'vreg-ok' : 'vreg-warn'}>
              {docsDone ? <CircleCheck size={14} /> : <Info size={14} />} Đã nạp {uploadedRequiredDocs}/
              {requiredDocCount} tài liệu bắt buộc
            </strong>
          </li>
        </ul>

        <label className={`vreg-agree ${errors.agreed ? 'vreg-agree--error' : ''}`} id="field-agreed">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => {
              setAgreed(e.target.checked);
              if (e.target.checked) clearError('agreed');
            }}
          />
          <span>
            Tôi xác nhận và cam kết các thông tin và tài liệu cung cấp là chính xác, chịu hoàn toàn trách nhiệm pháp lý
            về nguồn gốc xuất xứ nông sản theo điều khoản hoạt động của sàn Nông Sản Việt.
          </span>
        </label>
        {fieldError('agreed')}

        <div className="vreg-actions">
          <button
            type="button"
            className="vreg-btn vreg-btn--primary vreg-btn--grow"
            onClick={handleSubmit}
            disabled={submitting || uploading !== null}
          >
            {submitting ? <LoaderCircle size={16} className="vreg-spin" /> : <Send size={16} />}
            {submitting ? 'Đang gửi hồ sơ...' : existing ? 'Gửi lại hồ sơ xác minh' : 'Gửi hồ sơ xác minh'}
          </button>
          <button type="button" className="vreg-btn vreg-btn--ghost" onClick={handleSaveDraft} disabled={submitting}>
            <Save size={16} /> Lưu bản nháp
          </button>
        </div>
      </section>
    </div>
  );

  const renderMain = () => {
    if (mode === 'loading') {
      return (
        <div className="vreg-card vreg-card--center">
          <LoaderCircle size={28} className="vreg-spin" />
          <p>Đang tải hồ sơ nhà cung cấp...</p>
        </div>
      );
    }
    if (mode === 'guest') {
      return (
        <div className="vreg-card vreg-card--center">
          <Store size={32} className="vreg-card__center-icon" />
          <h1 className="vreg-card__title">Đăng nhập để mở gian hàng</h1>
          <p className="vreg-card__subtitle">Bạn cần đăng nhập tài khoản trước khi đăng ký trở thành nhà cung cấp.</p>
          <div className="vreg-actions vreg-actions--center">
            <button type="button" className="vreg-btn vreg-btn--primary" onClick={() => onNavigateAuth('login')}>
              Đăng nhập
            </button>
            <button type="button" className="vreg-btn vreg-btn--ghost" onClick={() => onNavigateAuth('register')}>
              Tạo tài khoản
            </button>
          </div>
        </div>
      );
    }
    return mode === 'status' ? renderStatus() : renderForm();
  };

  const processIndex = !existing || mode === 'form' ? 0 : existing.status === 'APPROVED' ? 5 : 1;

  return (
    <div className="vreg-page">
      {toast && (
        <div className={`vreg-toast vreg-toast--${toast.type}`} role="status">
          {toast.type === 'success' ? <CircleCheck size={18} /> : <CircleX size={18} />}
          <span>{toast.text}</span>
        </div>
      )}

      <HomeHeader
        onNavigateHome={onNavigateHome}
        onNavigateAuth={(tab) => onNavigateAuth(tab)}
        onNavigateProfile={(tab) => onNavigateProfile(tab)}
        currentUser={currentUser}
        onLogout={onLogout}
        cartCount={cartCount}
        onNavigateCart={onNavigateCart}
        onNavigateProducts={onNavigateProducts}
        activeNavId=""
      />

      <ProfileBreadcrumb
        currentTabLabel="Đăng ký nhà cung cấp"
        onNavigateHome={onNavigateHome}
        onNavigateAccountRoot={() => onNavigateProfile('personal_info')}
      />

      <main className="vreg-main">
        <div className="vreg-container">
          <div className="vreg-layout">
            {renderAside()}
            <div className="vreg-content">{renderMain()}</div>
          </div>
          {(mode === 'form' || mode === 'status') && renderProcess(processIndex)}
        </div>
      </main>

      <ProfileFooter />
    </div>
  );
};

export default VendorRegisterPage;
