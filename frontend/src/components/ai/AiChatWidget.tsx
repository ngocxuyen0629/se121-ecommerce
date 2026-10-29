import { useEffect, useRef, useSyncExternalStore, type FC } from 'react';
import { Bot, Send, X } from 'lucide-react';
import { UNIT_LABELS, formatVnd } from '../../services/shoppingService';
import { ChatText } from './ChatText';
import { chatStore } from './chatStore';
import './AiChatWidget.css';

interface AiChatWidgetProps {
  // Bấm vào thẻ sản phẩm do trợ lý gợi ý
  onSelectProduct?: (productId: number) => void;
}

const QUICK_PROMPTS = [
  'Hôm nay có rau gì tươi ngon nhất?',
  'Gợi ý giỏ rau gia đình 4 người',
  'Đơn hàng gần nhất của tôi đang ở đâu?',
];

// Trợ lý nông sản AI cố định ở góc dưới bên phải trang; có thể thu gọn thành nút tròn.
// Trạng thái hội thoại nằm trong chatStore nên không mất khi đổi trang/tab.
export const AiChatWidget: FC<AiChatWidgetProps> = ({ onSelectProduct }) => {
  const { messages, open, sending, draft } = useSyncExternalStore(
    chatStore.subscribe,
    chatStore.getState,
  );
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, sending, open]);

  if (!open) {
    return (
      <button
        type="button"
        className="ai-chat-launcher"
        onClick={() => chatStore.setOpen(true)}
        aria-label="Mở trợ lý nông sản AI"
        title="Hỏi trợ lý nông sản AI"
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
          onClick={() => chatStore.setOpen(false)}
          aria-label="Thu nhỏ trợ lý thành biểu tượng"
          title="Thu nhỏ (lịch sử chat vẫn được giữ)"
        >
          <X size={15} />
        </button>
      </div>

      <div className="ai-chat-widget__messages">
        {messages.map((m, idx) => (
          <div key={idx} className="ai-chat-msg">
            <div className={`ai-chat-bubble ai-chat-bubble--${m.sender}`}>
              {m.sender === 'ai' ? <ChatText text={m.text} /> : <span>{m.text}</span>}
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
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              className="ai-chat-prompt-btn"
              onClick={() => chatStore.send(q)}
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
          value={draft}
          maxLength={1000}
          disabled={sending}
          onChange={(e) => chatStore.setDraft(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && chatStore.send(draft)}
        />
        <button
          type="button"
          onClick={() => chatStore.send(draft)}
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
