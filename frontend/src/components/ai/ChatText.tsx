import type { FC, ReactNode } from 'react';

// Render markdown tối giản cho câu trả lời của trợ lý: đoạn văn, danh sách (-, *, •, 1.), **đậm**, *nghiêng*, `code`.
// Chỉ tạo React element (không dùng dangerouslySetInnerHTML) nên nội dung từ LLM không thể chèn HTML.

const INLINE = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g;

function inline(text: string): ReactNode[] {
  return text.split(INLINE).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return <code key={i}>{part.slice(1, -1)}</code>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={i}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

const BULLET = /^\s*(?:[-*•])\s+(.*)$/;
const ORDERED = /^\s*\d+[.)]\s+(.*)$/;

type Block =
  | { type: 'p'; lines: string[] }
  | { type: 'ul' | 'ol'; items: string[] };

function parse(text: string): Block[] {
  const blocks: Block[] = [];
  for (const raw of text.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      blocks.push({ type: 'p', lines: [] }); // dòng trống ngắt đoạn
      continue;
    }
    const bullet = BULLET.exec(line);
    const ordered = bullet ? null : ORDERED.exec(line);
    const kind = bullet ? 'ul' : ordered ? 'ol' : 'p';
    const last = blocks[blocks.length - 1];
    if (kind === 'p') {
      if (last?.type === 'p') last.lines.push(line);
      else blocks.push({ type: 'p', lines: [line] });
    } else {
      const item = (bullet ?? ordered)![1];
      if (last?.type === kind) last.items.push(item);
      else blocks.push({ type: kind, items: [item] });
    }
  }
  return blocks.filter((b) => (b.type === 'p' ? b.lines.length > 0 : true));
}

export const ChatText: FC<{ text: string }> = ({ text }) => (
  <div className="ai-chat-text">
    {parse(text).map((block, i) => {
      if (block.type === 'p') {
        return (
          <p key={i}>
            {block.lines.map((l, j) => (
              <span key={j}>
                {j > 0 && <br />}
                {inline(l)}
              </span>
            ))}
          </p>
        );
      }
      const Tag = block.type;
      return (
        <Tag key={i}>
          {block.items.map((item, j) => (
            <li key={j}>{inline(item)}</li>
          ))}
        </Tag>
      );
    })}
  </div>
);
