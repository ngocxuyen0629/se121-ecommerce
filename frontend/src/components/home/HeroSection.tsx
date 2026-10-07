import { useState, type FC } from 'react';
import {
  ArrowRight,
  Search,
  ShieldCheck,
  PackageCheck,
  RotateCcw,
  CreditCard,
  Truck,
  Leaf,
  Bot,
  Send,
  X,
  Sparkles,
} from 'lucide-react';
import heroVegCrate from '../../assets/hero-veg-crate.jpg';
import './HeroSection.css';

export const HeroSection: FC = () => {
  const [showAiChat, setShowAiChat] = useState(true);
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState([
    {
      sender: 'ai',
      text: 'Chào bạn! Bạn muốn mua nông sản tươi nào hôm nay để mình gợi ý nhé? 🌱',
    },
  ]);

  const quickPrompts = [
    'Hôm nay có rau gì tươi ngon nhất?',
    'Gợi ý giỏ rau gia đình 4 người',
    'Cách phân biệt sầu riêng chín cây?',
  ];

  const handleSendMessage = (textToSend?: string) => {
    const text = textToSend || chatInput;
    if (!text.trim()) return;

    setMessages((prev) => [
      ...prev,
      { sender: 'user', text },
      {
        sender: 'ai',
        text: 'Nông Sản Việt hôm nay có Cà chua bi Cherry Đà Lạt VietGAP và Rau xà lách thủy canh mới thu hoạch sáng nay tươi giòn lắm bạn nhé!',
      },
    ]);
    setChatInput('');
  };

  return (
    <section className="hero-section">
      <div className="hero-section__container">
        {/* Left Column: Headline & Value Propositions */}
        <div className="hero-section__content">
          <div className="hero-section__pill-badge">
            <Sparkles size={14} className="hero-section__pill-icon" />
            <span>100% Nông Sản Tuyển Chọn Từ Nhà Vườn</span>
          </div>

          <h1 className="hero-section__title">
            Nông sản tươi, từ nông trại đến bàn ăn
          </h1>

          <p className="hero-section__description">
            Khám phá nông sản chất lượng, nguồn gốc minh bạch với 450+ tuyển chọn từ các nhà vườn,
            hợp tác xã uy tín khắp 63 tỉnh thành Việt Nam.
          </p>

          <div className="hero-section__cta-group">
            <a href="#san-pham" className="hero-section__btn-primary">
              <span>Mua sắm ngay</span>
              <ArrowRight size={18} />
            </a>
            <a href="#truy-xuat" className="hero-section__btn-secondary">
              <Search size={16} />
              <span>Khám phá nguồn gốc</span>
            </a>
          </div>

          {/* 4 Mini Value Badges */}
          <div className="hero-section__features-grid">
            <div className="hero-section__feature-item">
              <div className="hero-section__feature-icon">
                <ShieldCheck size={18} />
              </div>
              <div className="hero-section__feature-text">
                <strong>Nguồn gốc rõ ràng</strong>
                <span>100% minh bạch</span>
              </div>
            </div>

            <div className="hero-section__feature-item">
              <div className="hero-section__feature-icon">
                <PackageCheck size={18} />
              </div>
              <div className="hero-section__feature-text">
                <strong>Đóng gói tiêu chuẩn</strong>
                <span>Thùng carton, giao nội...</span>
              </div>
            </div>

            <div className="hero-section__feature-item">
              <div className="hero-section__feature-icon">
                <RotateCcw size={18} />
              </div>
              <div className="hero-section__feature-text">
                <strong>Đổi trả trong 24h</strong>
                <span>Hoàn tiền 1 - 1 ngay lập...</span>
              </div>
            </div>

            <div className="hero-section__feature-item">
              <div className="hero-section__feature-icon">
                <CreditCard size={18} />
              </div>
              <div className="hero-section__feature-text">
                <strong>Thanh toán an toàn</strong>
                <span>Nhiều phương thức...</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Hero Visual & AI Assistant Widget */}
        <div className="hero-section__visual">
          <div className="hero-section__image-card">
            <img
              src={heroVegCrate}
              alt="Nông sản sạch từ nông trại đến bàn ăn"
              className="hero-section__image"
            />

            {/* Standard Stamp Badge */}
            <div className="hero-section__badge-overlay">
              <Leaf size={14} />
              <span>Đạt chuẩn VietGAP và OCOP</span>
            </div>

            {/* Floating Info Pills */}
            <div className="hero-section__floating-pills">
              <div className="hero-section__float-pill">
                <Truck size={14} className="text-green" />
                <span>Giao hàng nhanh 2h</span>
              </div>
              <div className="hero-section__float-pill">
                <Leaf size={14} className="text-green" />
                <span>100% Hữu cơ & Tự nhiên</span>
              </div>
            </div>
          </div>

          {/* AI Assistant Chat Widget */}
          {showAiChat && (
            <div className="ai-chat-widget">
              <div className="ai-chat-widget__header">
                <div className="ai-chat-widget__header-left">
                  <div className="ai-chat-widget__avatar">
                    <Bot size={16} />
                  </div>
                  <div>
                    <h5 className="ai-chat-widget__title">Trợ lý Nông Sản AI</h5>
                    <span className="ai-chat-widget__subtitle">
                      Tư vấn & gợi ý nông sản theo nhu cầu
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className="ai-chat-widget__close"
                  onClick={() => setShowAiChat(false)}
                  aria-label="Đóng trợ lý"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="ai-chat-widget__messages">
                {messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`ai-chat-bubble ai-chat-bubble--${m.sender}`}
                  >
                    <span>{m.text}</span>
                  </div>
                ))}
              </div>

              {/* Quick Prompt Pills */}
              <div className="ai-chat-widget__prompts">
                {quickPrompts.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="ai-chat-prompt-btn"
                    onClick={() => handleSendMessage(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>

              {/* Chat Input */}
              <div className="ai-chat-widget__input-box">
                <input
                  type="text"
                  placeholder="Hỏi trợ lý nông sản..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                />
                <button
                  type="button"
                  onClick={() => handleSendMessage()}
                  aria-label="Gửi"
                >
                  <Send size={15} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
