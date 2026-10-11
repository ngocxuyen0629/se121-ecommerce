import { useState, type FC } from 'react';
import { Bot, Send, X } from 'lucide-react';
import './AiChatWidget.css';

// Trợ lý nông sản AI cố định ở góc dưới bên phải trang; có thể thu gọn thành nút tròn
export const AiChatWidget: FC = () => {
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
  );
};

export default AiChatWidget;
