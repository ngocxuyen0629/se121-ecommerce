import { aiService, type ChatProductCard, type ChatTurn } from '../../services/aiService';

export interface ChatMessage {
  sender: 'ai' | 'user';
  text: string;
  products?: ChatProductCard[];
}

interface ChatState {
  messages: ChatMessage[];
  open: boolean;
  sending: boolean;
  draft: string;
}

const STORAGE_KEY = 'aiChatState';

export const GREETING: ChatMessage = {
  sender: 'ai',
  text: 'Chào bạn! Bạn muốn mua nông sản tươi nào hôm nay để mình gợi ý nhé? 🌱',
};

// Mỗi trang render một AiChatWidget riêng nên đổi tab là widget bị hủy/tạo lại:
// trạng thái chat phải nằm ngoài component (store dùng chung) và được lưu sessionStorage để F5 không mất.
function load(): ChatState {
  // Khung chat lớn nên trên màn hình nhỏ mặc định thu gọn thành biểu tượng
  const roomy = typeof window === 'undefined' || window.innerWidth > 768;
  const initial: ChatState = { messages: [GREETING], open: roomy, sending: false, draft: '' };
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && Array.isArray(saved.messages) && saved.messages.length > 0) {
      return { ...initial, messages: saved.messages, open: saved.open !== false };
    }
  } catch {
    // sessionStorage bị chặn hoặc dữ liệu hỏng: bắt đầu hội thoại mới
  }
  return initial;
}

let state: ChatState = load();
const listeners = new Set<() => void>();

function setState(patch: Partial<ChatState>) {
  state = { ...state, ...patch };
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ messages: state.messages, open: state.open }));
  } catch {
    // không lưu được thì vẫn giữ trong bộ nhớ
  }
  listeners.forEach((l) => l());
}

export const chatStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  getState: () => state,

  setOpen: (open: boolean) => setState({ open }),

  setDraft: (draft: string) => setState({ draft }),

  // Đăng xuất: xóa hội thoại để người dùng sau trên cùng trình duyệt không thấy nội dung của người trước
  reset: () => setState({ messages: [GREETING], draft: '', sending: false }),

  // Chạy ngoài vòng đời component nên câu trả lời vẫn được ghi lại kể cả khi khách đã chuyển sang trang khác
  async send(text: string) {
    const content = text.trim();
    if (!content || state.sending) return;

    // Lịch sử gửi lên không gồm câu chào ban đầu của widget
    const history: ChatTurn[] = state.messages.slice(1).map((m) => ({
      role: m.sender === 'user' ? 'user' : 'assistant',
      content: m.text,
    }));

    setState({ messages: [...state.messages, { sender: 'user', text: content }], draft: '', sending: true });
    try {
      const res = await aiService.chat(content, history);
      setState({
        messages: [...state.messages, { sender: 'ai', text: res.reply, products: res.products }],
        sending: false,
      });
    } catch (err) {
      setState({
        messages: [
          ...state.messages,
          {
            sender: 'ai',
            text: err instanceof Error ? err.message : 'Trợ lý đang gặp sự cố, bạn thử lại sau nhé!',
          },
        ],
        sending: false,
      });
    }
  },
};
