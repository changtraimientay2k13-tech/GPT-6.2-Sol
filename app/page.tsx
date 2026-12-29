"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { observeSolTranslations } from "../lib/i18n";
import { VIDEO_PRICE_VND, videoTokenCost } from "../lib/video-pricing";
import {
  Plus,
  MessageSquare,
  Trash2,
  Pencil,
  Send,
  Bot,
  User,
  Copy,
  Check,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  Paperclip,
  X,
  FileText,
  Menu,
  Clapperboard,
  ChevronRight,
  LogIn,
  UserRound,
  Tags,
} from "lucide-react";

type Attachment = {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: "image" | "text" | "file";
  dataUrl?: string;
  textContent?: string;
};

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  attachments?: Attachment[];
  createdAt: number;
};

type Chat = {
  id: string;
  title: string;
  messages: Message[];
  updatedAt: number;
};

const STORAGE_KEY = "mygpt-a6api-chats-v1";
const TITLE_LIMIT = 30;
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "";
const MAX_FILE_SIZE = 4 * 1024 * 1024; // 4MB

const TEXT_EXTS = [
  ".txt", ".md", ".json", ".csv", ".tsv", ".xml", ".yaml", ".yml",
  ".js", ".jsx", ".ts", ".tsx", ".css", ".scss", ".html", ".py",
  ".java", ".c", ".cpp", ".h", ".go", ".rs", ".sh", ".sql", ".log",
];

const makeId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

function isTextFile(file: File) {
  if (file.type.startsWith("text/")) return true;
  if (["application/json", "application/xml"].includes(file.type)) return true;
  const lower = file.name.toLowerCase();
  return TEXT_EXTS.some((ext) => lower.endsWith(ext));
}

function compressImageToDataUrl(
  file: File,
  maxSide = 1024,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Không tạo được canvas."));
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Không đọc được ảnh."));
    };
    img.src = url;
  });
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = reject;
    reader.readAsText(file);
  });
}

function CodeBlock({ children, ...props }: React.HTMLAttributes<HTMLElement>) {
  const [copied, setCopied] = useState(false);
  const code = String(children ?? "").replace(/\n$/, "");
  return (
    <div className="code-wrap">
      <div className="code-head">
        <span>Code</span>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}{" "}
          {copied ? "Đã chép" : "Sao chép"}
        </button>
      </div>
      <pre {...props}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

export default function Home() {
  const router = useRouter();
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeId, setActiveId] = useState("");
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [topMenuOpen, setTopMenuOpen] = useState(false);
  const [priceListOpen, setPriceListOpen] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => observeSolTranslations(), []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Chat[];
        if (Array.isArray(parsed)) {
          setChats(parsed);
          if (parsed.length) {
            const latest = [...parsed].sort(
              (a, b) => b.updatedAt - a.updatedAt
            )[0];
            setActiveId(latest.id);
          }
        }
      }
      const savedLanguage = localStorage.getItem("sol-language");
      if (savedLanguage === "vi" || savedLanguage === "en") document.documentElement.lang = savedLanguage;
      if (window.innerWidth <= 768) {
        setSidebarOpen(false);
      }
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    const applyLanguage = (event: Event) => {
      const value = (event as CustomEvent<string>).detail;
      if (value === "vi" || value === "en") document.documentElement.lang = value;
    };
    window.addEventListener("sol-language-change", applyLanguage);
    return () => window.removeEventListener("sol-language-change", applyLanguage);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      const slimChats = chats.map((c) => ({
        ...c,
        messages: c.messages.map((m) => ({
          ...m,
          attachments: m.attachments?.map((a) =>
            a.kind === "image"
              ? { ...a, dataUrl: undefined }
              : {
                  ...a,
                  textContent: a.textContent?.slice(0, 2000),
                }
          ),
        })),
      }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(slimChats));
    } catch {}
  }, [chats, ready]);

  const activeChat = useMemo(
    () => chats.find((c) => c.id === activeId),
    [chats, activeId]
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: loading ? "auto" : "smooth",
    });
  }, [activeChat?.messages, loading]);

  function resizeTextarea() {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }

  useEffect(() => {
    resizeTextarea();
  }, [input]);

  async function handleFilesSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;

    const next: Attachment[] = [];
    for (const file of files) {
      if (file.size > MAX_FILE_SIZE) {
        window.alert(`File "${file.name}" vượt quá 4MB.`);
        continue;
      }
      if (file.type.startsWith("image/")) {
        const dataUrl = await compressImageToDataUrl(file);
        next.push({
          id: makeId(),
          name: file.name,
          mimeType: "image/jpeg",
          size: file.size,
          kind: "image",
          dataUrl,
        });
      } else if (isTextFile(file)) {
        const textContent = await readFileAsText(file);
        next.push({
          id: makeId(),
          name: file.name,
          mimeType: file.type || "text/plain",
          size: file.size,
          kind: "text",
          textContent: textContent.slice(0, 30000),
        });
      } else {
        next.push({
          id: makeId(),
          name: file.name,
          mimeType: file.type || "application/octet-stream",
          size: file.size,
          kind: "file",
        });
      }
    }
    setAttachments((prev) => [...prev, ...next].slice(0, 5));
  }

  function removeAttachment(id: string) {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  }

  function newChat() {
    const chat: Chat = {
      id: makeId(),
      title: "Cuộc trò chuyện mới",
      messages: [],
      updatedAt: Date.now(),
    };
    setChats((prev) => [chat, ...prev]);
    setActiveId(chat.id);
    setInput("");
    setAttachments([]);
    if (window.innerWidth <= 768) {
      setSidebarOpen(false);
    }
    setTimeout(() => inputRef.current?.focus(), 50);
  }

  function updateChat(id: string, updater: (chat: Chat) => Chat) {
    setChats((prev) => prev.map((c) => (c.id === id ? updater(c) : c)));
  }

  function buildApiMessages(msgs: Message[]) {
    const lastUserIndex =
      [...msgs]
        .map((item, idx) => ({ item, idx }))
        .filter(({ item }) => item.role === "user")
        .at(-1)?.idx ?? -1;

    const startIdx = Math.max(0, msgs.length - 20);
    return msgs.slice(startIdx).map((m, idx) => {
      const globalIdx = startIdx + idx;
      const allowImages = globalIdx === lastUserIndex;
      const imgs = allowImages
        ? (m.attachments || []).filter((a) => a.kind === "image" && a.dataUrl)
        : [];
      const texts = (m.attachments || []).filter(
        (a) => a.kind === "text" && a.textContent
      );
      const others = (m.attachments || []).filter((a) => a.kind === "file");

      const fileBlocks = [
        ...texts.map(
          (t) =>
            `\n\n[File: ${t.name}]\n\`\`\`\n${t.textContent}\n\`\`\``
        ),
        ...others.map(
          (o) => `\n\n[File đính kèm: ${o.name} (${o.mimeType})]`
        ),
      ].join("");

      const promptText = (m.content + fileBlocks).trim();

      if (m.role === "user" && imgs.length > 0) {
        const content: Array<
          | { type: "text"; text: string }
          | { type: "image_url"; image_url: { url: string } }
        > = [];
        if (promptText) content.push({ type: "text", text: promptText });
        for (const img of imgs) {
          content.push({
            type: "image_url",
            image_url: { url: img.dataUrl! },
          });
        }
        return { role: m.role, content };
      }

      return { role: m.role, content: promptText || "[Đính kèm]" };
    });
  }

  async function sendMessage() {
    const text = input.trim();
    if ((!text && attachments.length === 0) || loading) return;

    let chat = activeChat;
    if (!chat) {
      chat = {
        id: makeId(),
        title: "Cuộc trò chuyện mới",
        messages: [],
        updatedAt: Date.now(),
      };
      setChats((prev) => [chat!, ...prev]);
      setActiveId(chat.id);
    }

    const currentAttachments = [...attachments];
    const fallbackTitle =
      text || currentAttachments[0]?.name || "Cuộc trò chuyện mới";

    const userMessage: Message = {
      id: makeId(),
      role: "user",
      content: text,
      attachments: currentAttachments.length ? currentAttachments : undefined,
      createdAt: Date.now(),
    };

    const assistantId = makeId();
    const chatId = chat.id;
    const priorMessages = chat.messages;
    const nextMessages = [...priorMessages, userMessage];
    const title =
      priorMessages.length === 0
        ? fallbackTitle.length > TITLE_LIMIT
          ? fallbackTitle.slice(0, TITLE_LIMIT) + "…"
          : fallbackTitle
        : chat.title;

    const assistantPlaceholder: Message = {
      id: assistantId,
      role: "assistant",
      content: "",
      createdAt: Date.now(),
    };

    setChats((prev) => {
      const existing = prev.find((c) => c.id === chatId);
      const updated: Chat = existing
        ? {
            ...existing,
            title,
            messages: [...nextMessages, assistantPlaceholder],
            updatedAt: Date.now(),
          }
        : {
            ...chat!,
            title,
            messages: [...nextMessages, assistantPlaceholder],
            updatedAt: Date.now(),
          };
      return [updated, ...prev.filter((c) => c.id !== chatId)];
    });

    setInput("");
    setAttachments([]);
    if (inputRef.current) inputRef.current.style.height = "auto";
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: buildApiMessages(nextMessages),
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(
          data.error || `Máy chủ trả về lỗi ${response.status}`
        );
      }

      if (!response.body) {
        throw new Error("Trình duyệt không nhận được dữ liệu streaming.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let fullReply = "";
      let finished = false;

      function updateReply(content: string) {
        updateChat(chatId, (c) => ({
          ...c,
          messages: c.messages.map((m) =>
            m.id === assistantId ? { ...m, content } : m
          ),
          updatedAt: Date.now(),
        }));
      }

      function processLine(line: string) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) return;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === "[DONE]") return;
        try {
          const data = JSON.parse(payload);
          if (data.error) {
            throw new Error(data.error.message || "API gặp lỗi.");
          }
          const piece = data.choices?.[0]?.delta?.content;
          if (typeof piece === "string" && piece.length > 0) {
            fullReply += piece;
            updateReply(fullReply);
          }
        } catch (error) {
          if (error instanceof SyntaxError) return;
          throw error;
        }
      }

      while (!finished) {
        const { value, done } = await reader.read();
        if (done) {
          finished = true;
          break;
        }
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || "";
        for (const line of lines) {
          processLine(line);
        }
      }

      buffer += decoder.decode();
      if (buffer.trim()) {
        processLine(buffer);
      }

      if (!fullReply.trim()) {
        throw new Error(
          "API không trả về nội dung. Hãy kiểm tra khả năng hỗ trợ streaming của A6API."
        );
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Đã xảy ra lỗi không xác định.";
      updateChat(chatId, (c) => ({
        ...c,
        messages: c.messages.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content:
                  `**Không gửi được tin nhắn.**\n\n${message}\n\n` +
                  "Hãy kiểm tra cấu hình A6API và thử lại.",
              }
            : m
        ),
        updatedAt: Date.now(),
      }));
    } finally {
      setLoading(false);
      if (window.innerWidth > 768) {
        inputRef.current?.focus();
      }
    }
  }

  function deleteChat(id: string) {
    const remaining = chats.filter((c) => c.id !== id);
    setChats(remaining);
    if (activeId === id) {
      setActiveId(remaining[0]?.id || "");
    }
  }

  function renameChat(chat: Chat) {
    const name = window.prompt("Đặt tên cuộc trò chuyện:", chat.title);
    if (name?.trim()) {
      updateChat(chat.id, (c) => ({
        ...c,
        title: name.trim(),
      }));
    }
  }

  async function copyText(id: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopiedMsgId(id);
    setTimeout(() => setCopiedMsgId(null), 1500);
  }

  return (
    <main className="app dark">
      {sidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? "show" : "hide"}`}>
        <div className="side-top">
          <div className="brand">
            <div className="brand-mark">
              <Sparkles size={19} />
            </div>
            <span>MyGPT</span>
          </div>
          <button
            type="button"
            className="icon-btn mobile-close"
            aria-label="Đóng menu"
            onClick={() => setSidebarOpen(false)}
          >
            <PanelLeftClose size={18} />
          </button>
        </div>

        <button type="button" className="new-chat" onClick={newChat}>
          <Plus size={18} /> Mới
        </button>

        <div className="history-label">Gần đây</div>
        <div className="chat-list">
          {chats
            .slice()
            .sort((a, b) => b.updatedAt - a.updatedAt)
            .map((chat) => (
              <div
                key={chat.id}
                className={`chat-item ${
                  activeId === chat.id ? "selected" : ""
                }`}
              >
                <button
                  type="button"
                  className="chat-select"
                  onClick={() => {
                    setActiveId(chat.id);
                    if (window.innerWidth <= 768) {
                      setSidebarOpen(false);
                    }
                  }}
                >
                  <MessageSquare size={16} />
                  <span>{chat.title}</span>
                </button>
                <div className="chat-actions">
                  <button
                    type="button"
                    title="Đổi tên"
                    onClick={() => renameChat(chat)}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    title="Xóa"
                    onClick={() => deleteChat(chat.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          {chats.length === 0 && (
            <p className="empty-history">Chưa có cuộc trò chuyện</p>
          )}
        </div>

        <div className="sidebar-bottom">
          <button type="button" className="sidebar-price-button" onClick={() => setPriceListOpen(true)}>
            <Tags size={17} />
            <span>Bảng giá Video AI</span>
            <ChevronRight size={16} />
          </button>
          <div className="model-chip">
            <span className="status-dot" />
            <span>GPT-6.2 Sol</span>
            <span className="free-tag">FREE</span>
          </div>
          <div className="storage-note">
            Lịch sử được lưu trên trình duyệt này.
          </div>
        </div>
      </aside>

      {topMenuOpen && (
        <>
          <button type="button" className="guest-drawer-backdrop" aria-label="Đóng menu" onClick={() => setTopMenuOpen(false)} />
          <aside className="guest-drawer" aria-label="Menu GPT-6.2 Video AI Studio">
            <button type="button" className="guest-drawer-close" aria-label="Đóng menu" onClick={() => setTopMenuOpen(false)}><X size={21}/></button>
            <div className="guest-brand"><div className="guest-brand-mark"><Clapperboard size={25}/></div><div><strong>GPT-6.2</strong><span>VIDEO AI STUDIO</span></div></div>
            <p className="guest-tagline">Tạo video đỉnh cao - Không giới hạn sáng tạo!</p>
            <div className="guest-divider"/>
            <section className="guest-login-card">
              <div className="guest-login-heading"><div className="guest-user-icon"><UserRound size={29}/></div><div><strong>Đăng nhập để sử dụng</strong><span>Trải nghiệm đầy đủ tính năng Video AI Studio</span></div></div>
              <button type="button" className="guest-login-button" onClick={() => { setTopMenuOpen(false); router.push("/portal/?next=%2Fvideo-studio%2F"); }}><LogIn size={18}/> Đăng nhập <ChevronRight size={18}/></button>
            </section>
            <div className="guest-drawer-footer"><strong><Sparkles size={17}/> GPT-6.2 Sol</strong><span>Sáng tạo không giới hạn <span className="guest-heart">♥</span></span></div>
          </aside>
        </>
      )}
      {priceListOpen && (
        <div className="video-price-overlay" role="presentation" onClick={() => setPriceListOpen(false)}>
          <section className="video-price-dialog" role="dialog" aria-modal="true" aria-labelledby="video-price-title" onClick={(event) => event.stopPropagation()}>
            <header className="video-price-header">
              <div><span className="video-price-eyebrow">VIDEO AI STUDIO</span><h2 id="video-price-title">Bảng giá Video AI</h2><p>18 model · Giá hiện tại · 1 Token = 250đ</p></div>
              <button type="button" aria-label="Đóng bảng giá" onClick={() => setPriceListOpen(false)}><X size={21}/></button>
            </header>
            <div className="video-price-list">
              {Object.entries(VIDEO_PRICE_VND).map(([name, price]) => (
                <div className="video-price-row" key={name}>
                  <span>{name.replace(/\b\w/g, (letter) => letter.toUpperCase())}</span>
                  <strong>{price.toLocaleString("vi-VN")}đ<small>{videoTokenCost(price).toLocaleString("vi-VN")} Token</small></strong>
                </div>
              ))}
            </div>
            <footer className="video-price-footer">Giá tính theo mỗi lượt tạo video. Số Token được làm tròn lên.</footer>
          </section>
        </div>
      )}
      <section className="main-panel">
        <header className="topbar">
          <div className="top-left">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setTopMenuOpen((open) => !open)}
              aria-label="Mở menu ứng dụng"
              aria-expanded={topMenuOpen}
            >
              <Menu size={21} />
            </button>
            <span className="top-title">
              MyGPT <span className="model-muted">/ GPT-6.2 Sol</span>
            </span>
          </div>
          <div className="top-right">
            <button
              type="button"
              className="new-chat small-new"
              onClick={newChat}
            >
              <Plus size={16} /> Mới
            </button>
            </div>
        </header>

        <div className="conversation">
          {!activeChat || activeChat.messages.length === 0 ? (
            <div className="welcome">
              <div className="welcome-icon">
                <Sparkles size={25} />
              </div>
              <h1>Hôm nay mày muốn hỏi gì?</h1>
              <p>Trò chuyện với AI cá nhân được kết nối qua A6API.</p>
              <div className="suggestions">
                {[
                  "Giải thích một chủ đề khó hiểu",
                  "Viết code giúp tao",
                  "Lên kế hoạch cho một dự án",
                ].map((s) => (
                  <button
                    type="button"
                    key={s}
                    onClick={() => {
                      setInput(s);
                      inputRef.current?.focus();
                    }}
                  >
                    {s}
                    <span>↗</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="messages">
              {activeChat.messages.map((message) => (
                <article
                  className={`message ${message.role}`}
                  key={message.id}
                >
                  <div className="avatar">
                    {message.role === "assistant" ? (
                      <Bot size={18} />
                    ) : (
                      <User size={18} />
                    )}
                  </div>
                  <div className="message-body">
                    <div className="message-author">
                      {message.role === "assistant" ? "MyGPT" : "Bạn"}
                    </div>
                    <div className="bubble">
                      {message.attachments && message.attachments.length > 0 && (
                        <div className="msg-attachments">
                          {message.attachments.map((att) =>
                            att.kind === "image" && att.dataUrl ? (
                              <img
                                key={att.id}
                                src={att.dataUrl}
                                alt={att.name}
                                className="msg-img"
                              />
                            ) : (
                              <div key={att.id} className="file-chip">
                                <FileText size={14} />
                                <span>{att.name}</span>
                              </div>
                            )
                          )}
                        </div>
                      )}
                      {message.content && (
                        <div className="markdown">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={{
                              code({ className, children, ...props }) {
                                const isBlock = Boolean(className);
                                return isBlock ? (
                                  <CodeBlock {...props}>{children}</CodeBlock>
                                ) : (
                                  <code className="inline-code">
                                    {children}
                                  </code>
                                );
                              },
                            }}
                          >
                            {message.content}
                          </ReactMarkdown>
                        </div>
                      )}
                    </div>
                    {message.content && (
                      <div className="message-tools">
                        <button
                          type="button"
                          onClick={() => copyText(message.id, message.content)}
                        >
                          {copiedMsgId === message.id ? (
                            <Check size={14} />
                          ) : (
                            <Copy size={14} />
                          )}{" "}
                          {copiedMsgId === message.id ? "Đã chép" : "Sao chép"}
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              ))}
              {loading && (
                <div className="typing">
                  <div className="avatar">
                    <Bot size={18} />
                  </div>
                  <div>
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        <div className="composer-area">
          {attachments.length > 0 && (
            <div className="draft-attachments">
              {attachments.map((att) => (
                <div key={att.id} className="draft-chip">
                  {att.kind === "image" && att.dataUrl ? (
                    <img src={att.dataUrl} alt={att.name} />
                  ) : (
                    <FileText size={14} />
                  )}
                  <span>{att.name}</span>
                  <button
                    type="button"
                    aria-label="Xóa tệp"
                    onClick={() => removeAttachment(att.id)}
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="composer">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.txt,.md,.json,.csv,.tsv,.xml,.yaml,.yml,.js,.jsx,.ts,.tsx,.css,.scss,.html,.py,.java,.c,.cpp,.h,.go,.rs,.sh,.sql,.log"
              onChange={handleFilesSelected}
              style={{ display: "none" }}
            />
            <button
              type="button"
              className="attach-btn"
              onClick={() => fileInputRef.current?.click()}
              disabled={loading}
              aria-label="Đính kèm ảnh hoặc tệp"
              title="Đính kèm ảnh / file"
            >
              <Paperclip size={18} />
            </button>
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Nhắn tin cho MyGPT..."
              rows={1}
              disabled={loading}
            />
            <button
              type="button"
              className="send-btn"
              onClick={sendMessage}
              disabled={(!input.trim() && attachments.length === 0) || loading}
              aria-label="Gửi tin nhắn"
            >
              <Send size={18} />
            </button>
          </div>
          <p className="disclaimer">
            MyGPT có thể mắc lỗi. Hãy kiểm tra thông tin quan trọng.
          </p>
        </div>
      </section>
    </main>
  );
}
