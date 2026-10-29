import { useEffect, useRef, useState, type FC } from 'react';
import { Bot, Send, X } from 'lucide-react';
import {
  aiService,
  type ChatProductCard,
  type ChatTurn,
} from '../../services/aiService';
import { UNIT_LABELS, formatVnd } from '../../services/shoppingService';
import './AiChatWidget.css';

interface ChatMessage {
  sender: 'ai' | 'user';
  text: string;
  products?: ChatProductCard[];
}

interface AiChatWidgetProps {
  // Bấm vào thẻ sản phẩm do trợ lý gợi ý
  onSelectProduct?: (productId: number) => void;
}

const GREETING: ChatMessage = {
  sender: 'ai',
  text: 'Chào bạn! Bạn muốn mua nông sản tươi nào hôm nay để mình gợi ý nhé? 🌱',
};

// Trợ lý nông sản AI cố định ở góc dưới bên phải trang; có thể thu gọn thành nút tròn
export const AiChatWidget: FC<AiChatWidgetProps> = ({ onSelectProduct }) => {
  const [showAiChat, setShowAiChat] = useState(true);
  const [chatInput, setChatInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const endRef = useRef<HTMLDivElement>(null);

  const quickPrompts = [
    'Hôm nay có rau gì tươi ngon nhất?',
    'Gợi ý giỏ rau gia đình 4 người',
    'Đơn hàng gần nhất của tôi đang ở đâu?',
  ];

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, sending]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend ?? chatInput).trim();
    if (!text || sending) return;

    // Lịch sử gửi lên không gồm câu chào ban đầu của widget
    const history: ChatTurn[] = messages
      .slice(1)
      .map((m) => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.text,
      }));

    setMessages((prev) => [...prev, { sender: 'user', text }]);
    setChatInput('');
    setSending(true);
    try {
      const res = await aiService.chat(text, history);
      setMessages((prev) => [
        ...prev,
        { sender: 'ai', text: res.reply, products: res.products },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text:
            err instanceof Error
              ? err.message
              : 'Trợ lý đang gặp sự cố, bạn thử lại sau nhé!',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  if (!showAiChat) {
    return (
      <button
        type="button"
        className="ai-chat-launcher"
        onClick={() => setShowAiChat(true)}
        aria-label="Mở trợ lý nông sản AI"
      >
        <Bot size={26} />
      </button>
    );
  }

  return (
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
          <div key={idx} className="ai-chat-msg">
            <div className={`ai-chat-bubble ai-chat-bubble--${m.sender}`}>
              <span>{m.text}</span>
            </div>
            {m.products && m.products.length > 0 && (
              <div className="ai-chat-products">
                {m.products.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="ai-chat-product"
                    onClick={() => onSelectProduct?.(p.id)}
                    disabled={!onSelectProduct}
                  >
                    {p.imageUrl && <img src={p.imageUrl} alt="" loading="lazy" />}
                    <span className="ai-chat-product__name">{p.name}</span>
                    <span className="ai-chat-product__price">
                      {formatVnd(p.price)}/{UNIT_LABELS[p.unit] ?? p.unit}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {sending && (
          <div className="ai-chat-bubble ai-chat-bubble--ai ai-chat-bubble--typing">
            <span>Đang trả lời...</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Prompt Pills */}
      {messages.length === 1 && (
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
      )}

      {/* Chat Input */}
      <div className="ai-chat-widget__input-box">
        <input
          type="text"
          placeholder="Hỏi trợ lý nông sản..."
          value={chatInput}
          maxLength={1000}
          disabled={sending}
          onChange={(e) => setChatInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
        />
        <button
          type="button"
          onClick={() => handleSendMessage()}
          disabled={sending}
          aria-label="Gửi"
        >
          <Send size={15} />
        </button>
      </div>
    </div>
  );
};

export default AiChatWidget;
