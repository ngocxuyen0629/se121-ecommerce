import { useLayoutEffect, useRef, useState, type FC } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Leaf,
  MapPin,
  QrCode,
  Snowflake,
  Sprout,
  Sun,
  Tractor,
  Truck,
  UtensilsCrossed,
  BadgeCheck,
  TicketPercent,
} from 'lucide-react';
import { Logo } from '../components/common/Logo';
import logoMark from '../assets/logo-mark.png';
import heroImage from '../assets/hero-veg-crate.jpg';
import farmImage from '../assets/farm-banner.jpg';
import farmerImage from '../assets/farmer-ba-hung.jpg';
import './LandingPage.css';

gsap.registerPlugin(ScrollTrigger);

interface LandingPageProps {
  onEnterShop: () => void;
  onNavigateAuth: (tab: 'login' | 'register') => void;
}

const HEADLINE = ['Từ nông trại', 'đến bàn ăn,', 'minh bạch từng bước.'];

const JOURNEY = [
  { icon: Sprout, title: 'Gieo trồng', text: 'Nhà vườn ghi nhật ký canh tác, giống và vật tư cho từng lô.' },
  { icon: Tractor, title: 'Thu hoạch', text: 'Thu đúng độ chín, gắn mã lô và hạn sử dụng ngay tại ruộng.' },
  { icon: Snowflake, title: 'Chuỗi lạnh IoT', text: 'Cảm biến theo dõi nhiệt độ liên tục suốt quá trình vận chuyển.' },
  { icon: UtensilsCrossed, title: 'Bàn ăn', text: 'Quét QR trên bao bì để xem toàn bộ hành trình của sản phẩm.' },
];

const STATS = [
  { value: 450, suffix: '+', label: 'Sản phẩm tuyển chọn' },
  { value: 63, suffix: '', label: 'Tỉnh thành có nhà vườn' },
  { value: 120, suffix: '+', label: 'Nông trại & HTX đối tác' },
  { value: 24, suffix: 'h', label: 'Đổi trả nếu chưa hài lòng' },
];

const MARQUEE = ['VietGAP', 'OCOP', 'Hữu cơ', 'GlobalGAP', 'Theo mùa vụ', 'Chuỗi lạnh', 'Truy xuất QR', 'Giao nhanh 2h'];

const FEATURES = [
  { icon: QrCode, title: 'Truy xuất bằng QR', text: 'Mỗi lô hàng một mã QR: nông trại, nhật ký canh tác, chứng nhận.', cls: 'lp-bento__item--wide' },
  { icon: Bot, title: 'Trợ lý AI', text: 'Tư vấn sản phẩm, cách bảo quản và tra cứu đơn hàng.', cls: '' },
  { icon: TicketPercent, title: 'Ưu đãi theo mùa', text: 'Voucher và flash deal cho nông sản đang vào vụ.', cls: '' },
  { icon: Truck, title: 'Giao tươi trong ngày', text: 'Đóng gói tiêu chuẩn, giữ lạnh đến tận tay bạn.', cls: 'lp-bento__item--wide' },
];

export const LandingPage: FC<LandingPageProps> = ({ onEnterShop, onNavigateAuth }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [introDone, setIntroDone] = useState(() => {
    try {
      return sessionStorage.getItem('lp_intro_seen') === '1';
    } catch {
      return false;
    }
  });

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const mm = gsap.matchMedia();

    const ctx = gsap.context(() => {
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // ---------- Intro + hero ----------
        const tl = gsap.timeline({
          defaults: { ease: 'power3.out' },
          onComplete: () => {
            try {
              sessionStorage.setItem('lp_intro_seen', '1');
            } catch {
              /* ignore */
            }
            setIntroDone(true);
          },
        });

        if (!introDone) {
          tl.from('.lp-intro__logo', { opacity: 0, scale: 0.8, duration: 0.6 })
            .from('.lp-intro__bar-fill', { scaleX: 0, duration: 0.9, ease: 'power2.inOut' }, '<0.1')
            .to('.lp-intro__inner', { opacity: 0, y: -16, duration: 0.35, ease: 'power2.in' }, '+=0.15')
            .to('.lp-intro__panel', { yPercent: -100, duration: 0.9, ease: 'power4.inOut', stagger: 0.08 }, '<0.1');
        } else {
          gsap.set('.lp-intro', { display: 'none' });
        }

        tl.from('.lp-hero__bg', { scale: 1.18, duration: 1.8, ease: 'power2.out' }, introDone ? 0 : '<0.2')
          .from('.lp-hero__eyebrow', { opacity: 0, y: 16, duration: 0.6 }, '<0.3')
          .from('.lp-hero__line-inner', { yPercent: 110, duration: 0.95, stagger: 0.12, ease: 'power4.out' }, '<0.1')
          .from('.lp-hero__sub, .lp-hero__cta', { opacity: 0, y: 20, duration: 0.7, stagger: 0.12 }, '-=0.5')
          .from('.lp-hero__chip', { opacity: 0, y: 24, scale: 0.9, duration: 0.7, stagger: 0.12, ease: 'back.out(1.5)' }, '-=0.6')
          .from('.lp-nav', { opacity: 0, y: -20, duration: 0.6 }, '-=0.9');

        // Parallax nền hero + chip nổi
        gsap.to('.lp-hero__bg', {
          yPercent: 14,
          ease: 'none',
          scrollTrigger: { trigger: '.lp-hero', start: 'top top', end: 'bottom top', scrub: 0.6 },
        });
        gsap.utils.toArray<HTMLElement>('.lp-hero__chip').forEach((chip, i) => {
          gsap.to(chip, {
            yPercent: -30 - i * 25,
            ease: 'none',
            scrollTrigger: { trigger: '.lp-hero', start: 'top top', end: 'bottom top', scrub: 0.8 },
          });
        });
        gsap.to('.lp-hero__content', {
          opacity: 0,
          y: -60,
          ease: 'none',
          scrollTrigger: { trigger: '.lp-hero', start: '55% top', end: 'bottom top', scrub: true },
        });

        // Marquee
        gsap.to('.lp-marquee__track', { xPercent: -50, duration: 28, ease: 'none', repeat: -1 });

        // ---------- Reveal chung ----------
        gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
          gsap.from(el, {
            opacity: 0,
            y: 40,
            duration: 0.9,
            ease: 'power3.out',
            scrollTrigger: { trigger: el, start: 'top 85%', once: true },
          });
        });

        // ---------- Hành trình: vẽ đường + bật từng bước ----------
        const steps = gsap.utils.toArray<HTMLElement>('.lp-step');
        gsap.fromTo(
          '.lp-journey__line-fill',
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: 'none',
            scrollTrigger: { trigger: '.lp-journey__list', start: 'top 70%', end: 'bottom 60%', scrub: 0.5 },
          },
        );
        steps.forEach((step) => {
          gsap.from(step, {
            opacity: 0.25,
            x: 30,
            duration: 0.7,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: step,
              start: 'top 75%',
              once: true,
              onEnter: () => step.classList.add('is-active'),
            },
          });
        });

        // ---------- Đếm số ----------
        gsap.utils.toArray<HTMLElement>('.lp-stat__num').forEach((el) => {
          const target = Number(el.dataset.value) || 0;
          const obj = { v: 0 };
          gsap.to(obj, {
            v: target,
            duration: 1.6,
            ease: 'power2.out',
            onUpdate: () => {
              el.textContent = String(Math.round(obj.v));
            },
            scrollTrigger: { trigger: el, start: 'top 90%', once: true },
          });
        });

        // ---------- Bento + ảnh farm ----------
        gsap.from('.lp-bento__item', {
          opacity: 0,
          y: 36,
          scale: 0.95,
          duration: 0.7,
          stagger: 0.1,
          ease: 'back.out(1.3)',
          scrollTrigger: { trigger: '.lp-bento', start: 'top 80%', once: true },
        });
        gsap.fromTo(
          '.lp-story__img',
          { yPercent: -8 },
          {
            yPercent: 8,
            ease: 'none',
            scrollTrigger: { trigger: '.lp-story', start: 'top bottom', end: 'bottom top', scrub: 0.6 },
          },
        );
        gsap.from('.lp-cta__title span', {
          yPercent: 100,
          opacity: 0,
          duration: 0.9,
          stagger: 0.12,
          ease: 'power4.out',
          scrollTrigger: { trigger: '.lp-cta', start: 'top 70%', once: true },
        });
      });

      // Reduced motion: hiển thị trạng thái cuối, bỏ màn chờ
      mm.add('(prefers-reduced-motion: reduce)', () => {
        gsap.set('.lp-intro', { display: 'none' });
        gsap.utils.toArray<HTMLElement>('.lp-stat__num').forEach((el) => {
          el.textContent = el.dataset.value ?? '';
        });
        gsap.set('.lp-step', { opacity: 1 });
        gsap.set('.lp-journey__line-fill', { scaleY: 1 });
      });

      // Nav đổi nền khi cuộn
      ScrollTrigger.create({
        start: 80,
        end: 'max',
        toggleClass: { targets: '.lp-nav', className: 'is-scrolled' },
      });
    }, root);

    return () => {
      mm.revert();
      ctx.revert();
    };
    // Chỉ chạy một lần khi mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

  return (
    <div className="lp" ref={rootRef}>
      {/* Màn chờ mở đầu */}
      <div className="lp-intro" aria-hidden="true">
        <div className="lp-intro__panel" />
        <div className="lp-intro__panel" />
        <div className="lp-intro__inner">
          <div className="lp-intro__logo">
            <img src={logoMark} alt="" className="lp-intro__mark" />
            <span>Nông Sản Việt</span>
          </div>
          <div className="lp-intro__bar">
            <div className="lp-intro__bar-fill" />
          </div>
        </div>
      </div>

      {/* Điều hướng */}
      <header className="lp-nav">
        <div className="lp-nav__inner">
          <button type="button" className="lp-nav__logo" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Về đầu trang">
            <Logo variant="white" showTagline={false} />
          </button>
          <nav className="lp-nav__links" aria-label="Điều hướng chính">
            <button type="button" onClick={() => scrollTo('hanh-trinh')}>Hành trình</button>
            <button type="button" onClick={() => scrollTo('tinh-nang')}>Tính năng</button>
            <button type="button" onClick={() => scrollTo('cau-chuyen')}>Câu chuyện</button>
          </nav>
          <div className="lp-nav__actions">
            <button type="button" className="lp-btn lp-btn--ghost" onClick={() => onNavigateAuth('login')}>Đăng nhập</button>
            <button type="button" className="lp-btn lp-btn--gold" onClick={onEnterShop}>
              Vào cửa hàng <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="lp-hero">
        <img className="lp-hero__bg" src={heroImage} alt="" />
        <div className="lp-hero__shade" />
        <div className="lp-hero__content">
          <p className="lp-hero__eyebrow">
            <Leaf size={14} /> Nông sản sạch · Chuỗi lạnh IoT · Truy xuất QR
          </p>
          <h1 className="lp-hero__title" aria-label={HEADLINE.join(' ')}>
            {HEADLINE.map((line, i) => (
              <span className="lp-hero__line" key={line} aria-hidden="true">
                <span className={`lp-hero__line-inner${i === 2 ? ' lp-hero__line-inner--accent' : ''}`}>{line}</span>
              </span>
            ))}
          </h1>
          <p className="lp-hero__sub">
            450+ sản phẩm tuyển chọn từ nhà vườn và hợp tác xã trên 63 tỉnh thành. Quét một mã QR, biết ngay rau củ của bạn lớn lên ở đâu.
          </p>
          <div className="lp-hero__cta">
            <button type="button" className="lp-btn lp-btn--gold lp-btn--lg" onClick={onEnterShop}>
              Mua sắm ngay <ArrowRight size={18} />
            </button>
            <button type="button" className="lp-btn lp-btn--outline lp-btn--lg" onClick={() => scrollTo('hanh-trinh')}>
              Xem hành trình nông sản
            </button>
          </div>
        </div>

        <div className="lp-hero__chip lp-hero__chip--a">
          <BadgeCheck size={18} /> Chuẩn VietGAP &amp; OCOP
        </div>
        <div className="lp-hero__chip lp-hero__chip--b">
          <Snowflake size={18} /> 4°C · Chuỗi lạnh ổn định
        </div>
        <div className="lp-hero__chip lp-hero__chip--c">
          <MapPin size={18} /> Đà Lạt → Quận 7 · 2h
        </div>
        <div className="lp-hero__scroll" aria-hidden="true"><span /></div>
      </section>

      {/* Marquee chứng nhận */}
      <div className="lp-marquee" aria-hidden="true">
        <div className="lp-marquee__track">
          {[...MARQUEE, ...MARQUEE].map((t, i) => (
            <span key={i} className="lp-marquee__item">
              <Leaf size={16} /> {t}
            </span>
          ))}
        </div>
      </div>

      {/* Hành trình */}
      <section className="lp-section lp-journey" id="hanh-trinh">
        <div className="lp-container lp-journey__grid">
          <div className="lp-journey__intro" data-reveal>
            <span className="lp-kicker">Hành trình nông sản</span>
            <h2 className="lp-h2">Mỗi sản phẩm đều có một câu chuyện để kể.</h2>
            <p className="lp-lead">
              Chúng tôi ghi lại từng chặng đường — từ hạt giống đến giỏ hàng — để bạn tự tin biết mình đang ăn gì.
            </p>
            <button type="button" className="lp-link" onClick={onEnterShop}>
              Khám phá sản phẩm <ArrowUpRight size={16} />
            </button>
          </div>

          <div className="lp-journey__list">
            <div className="lp-journey__line" aria-hidden="true">
              <div className="lp-journey__line-fill" />
            </div>
            <ol className="lp-journey__steps">
            {JOURNEY.map(({ icon: Icon, title, text }, i) => (
              <li className="lp-step" key={title}>
                <div className="lp-step__icon"><Icon size={22} /></div>
                <div>
                  <span className="lp-step__no">0{i + 1}</span>
                  <h3 className="lp-step__title">{title}</h3>
                  <p className="lp-step__text">{text}</p>
                </div>
              </li>
            ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Số liệu */}
      <section className="lp-stats" aria-label="Số liệu nổi bật">
        <div className="lp-container lp-stats__grid">
          {STATS.map((s) => (
            <div className="lp-stat" key={s.label}>
              <div className="lp-stat__value">
                <span className="lp-stat__num" data-value={s.value}>{s.value}</span>
                <span className="lp-stat__suffix">{s.suffix}</span>
              </div>
              <p className="lp-stat__label">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Tính năng */}
      <section className="lp-section" id="tinh-nang">
        <div className="lp-container">
          <div className="lp-section__head" data-reveal>
            <span className="lp-kicker">Vì sao chọn Nông Sản Việt</span>
            <h2 className="lp-h2">Mua nông sản, nhưng an tâm như tự trồng.</h2>
          </div>
          <div className="lp-bento">
            {FEATURES.map(({ icon: Icon, title, text, cls }) => (
              <article className={`lp-bento__item ${cls}`} key={title}>
                <div className="lp-bento__icon"><Icon size={22} /></div>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Câu chuyện */}
      <section className="lp-story" id="cau-chuyen">
        <div className="lp-story__media">
          <img className="lp-story__img" src={farmImage} alt="Cánh đồng rau xanh tại nông trại đối tác" />
        </div>
        <div className="lp-story__card" data-reveal>
          <Sun size={22} className="lp-story__sun" />
          <blockquote>
            “Khách quét mã là thấy ruộng nhà tôi. Làm nông mà được người ta tin như vậy là vui lắm.”
          </blockquote>
          <div className="lp-story__author">
            <img src={farmerImage} alt="Bác Ba Hưng" />
            <div>
              <strong>Bác Ba Hưng</strong>
              <span>Nhà vườn rau sạch · Đà Lạt</span>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="lp-cta">
        <div className="lp-container">
          <h2 className="lp-cta__title">
            <span>Bữa cơm hôm nay,</span> <span className="lp-cta__accent">tươi từ sáng sớm.</span>
          </h2>
          <div className="lp-cta__actions">
            <button type="button" className="lp-btn lp-btn--gold lp-btn--lg" onClick={onEnterShop}>
              Vào cửa hàng <ArrowRight size={18} />
            </button>
            <button type="button" className="lp-btn lp-btn--outline lp-btn--lg" onClick={() => onNavigateAuth('register')}>
              Tạo tài khoản miễn phí
            </button>
          </div>
        </div>
      </section>

      <footer className="lp-footer">
        <div className="lp-container lp-footer__inner">
          <Logo variant="white" showTagline={false} />
          <p>© 2026 Nông Sản Việt · Nông sản sạch, nguồn gốc minh bạch.</p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
