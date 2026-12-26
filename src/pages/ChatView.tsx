import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  KeyRound,
  Mic,
  MoreHorizontal,
  Phone,
  Plus,
  Search,
  Send,
  Square,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { addDaysISO, formatDateTR, toLocalISODate } from '../data/lgsCurriculum';
import { explainGeminiErrorTR, sendMessageToLala } from '../services/geminiService';
import { getCachedChatImage, loadChatImage } from '../services/imageStore';
import type { ChatMessage, PageRoute } from '../types/lala';
import { ImageAnnotatorModal } from '../components/ImageAnnotatorModal';
import { PixelLala } from '../components/PixelLala';

interface ChatViewProps {
  onNavigate: (route: PageRoute) => void;
  onOpenVoice: () => void;
}

function getDateBadge(dateKey: string): string {
  const today = toLocalISODate();
  if (dateKey === today) return 'BUGÜN';
  if (dateKey === addDaysISO(today, -1)) return 'DÜN';
  return formatDateTR(dateKey);
}

/** IndexedDB görselini tembel yükleyen bileşen */
function ChatMessageImage({ msg }: { msg: ChatMessage }) {
  const initial = msg.imageDataUrl ?? (msg.imageId ? getCachedChatImage(msg.imageId) : undefined);
  const [src, setSrc] = useState<string | undefined>(initial);

  useEffect(() => {
    if (src || !msg.imageId) return;
    let alive = true;
    void loadChatImage(msg.imageId).then((url) => {
      if (alive && url) setSrc(url);
    });
    return () => {
      alive = false;
    };
  }, [msg.imageId, src]);

  if (!src) return null;
  return (
    <img
      src={src}
      alt="Gönderilen soru veya deneme fotoğrafı"
      className="mb-2 max-h-52 w-full border-2 border-[#1A1C19] object-contain bg-white"
    />
  );
}

export function ChatView({ onNavigate, onOpenVoice }: ChatViewProps) {
  const app = useApp();

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [statusText, setStatusText] = useState('düşünüyor...');
  const [dictating, setDictating] = useState(false);
  const [annotatorOpen, setAnnotatorOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyStarred, setOnlyStarred] = useState(false);
  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(null);
  const [quickKey, setQuickKey] = useState('');
  const [errorNote, setErrorNote] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  // Auto-grow textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(96, Math.max(36, el.scrollHeight))}px`;
  }, [input]);

  const visibleMessages = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    return app.state.messages.filter((m) => {
      if (onlyStarred && !m.starred) return false;
      if (q && !m.text.toLocaleLowerCase('tr-TR').includes(q)) return false;
      return true;
    });
  }, [app.state.messages, searchQuery, onlyStarred]);

  const latestBadge = useMemo(() => {
    const last = app.state.messages[app.state.messages.length - 1];
    return getDateBadge(last?.dateKey ?? toLocalISODate());
  }, [app.state.messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [visibleMessages.length, sending, statusText]);

  const sendPayload = async (text: string, imageDataUrl?: string) => {
    const clean = text.trim();
    if ((!clean && !imageDataUrl) || sending) return;
    setErrorNote('');

    const historyBeforeSend = [...app.getLiveState().messages];
    app.addMessage({
      role: 'user',
      text: clean || '(fotoğraf gönderildi)',
      imageDataUrl,
    });
    setInput('');

    if (!app.effectiveApiKey) {
      app.addMessage({
        role: 'lala',
        text: 'henüz gemini api anahtarı eklenmemiş. üstteki şeritten ya da ayarlardan kaydedince hemen yanıtlayayım',
      });
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setSending(true);
    setStatusText('düşünüyor...');

    try {
      const result = await sendMessageToLala({
        apiKey: app.effectiveApiKey,
        history: historyBeforeSend,
        userText: clean,
        imageDataUrl,
        signal: controller.signal,
        onStatus: (st) => {
          if (mountedRef.current) setStatusText(st);
        },
        executors: {
          getState: app.getLiveState,
          addTask: app.addTask,
          addTasksBatch: app.addTasksBatch,
          updateTask: app.updateTask,
          setTaskCompleted: app.setTaskCompleted,
          deleteTask: app.deleteTask,
          getSuggestedSourceNote: app.getSuggestedSourceNote,
          addResource: app.addResource,
          updateResource: app.updateResource,
          promoteBackupToPrimary: app.promoteBackupToPrimary,
          toggleMebBook: app.toggleMebBook,
          addMockExam: app.addMockExam,
          addRoutineBlock: app.addRoutineBlock,
          updateRoutineBlock: app.updateRoutineBlock,
          deleteRoutineBlock: app.deleteRoutineBlock,
        },
      });

      for (let i = 0; i < result.bubbles.length; i++) {
        if (!mountedRef.current || controller.signal.aborted) break;
        if (i > 0) {
          await new Promise((r) => setTimeout(r, 360));
        }
        if (!mountedRef.current || controller.signal.aborted) break;
        app.addMessage({
          role: 'lala',
          text: result.bubbles[i],
          toolBadges: i === 0 && result.toolBadges.length > 0 ? result.toolBadges : undefined,
        });
      }
    } catch (err) {
      if (!mountedRef.current) return;
      const friendly = explainGeminiErrorTR(err);
      setErrorNote(friendly);
      app.addMessage({
        role: 'lala',
        text: friendly,
      });
    } finally {
      if (mountedRef.current) {
        setSending(false);
        setStatusText('düşünüyor...');
      }
    }
  };

  const handleStopSending = () => {
    abortRef.current?.abort();
    setSending(false);
    setStatusText('düşünüyor...');
  };

  const handleVoiceDictateQuick = () => {
    if (dictating) return;
    const W = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: (ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: (ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };
    const Ctor = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!Ctor) {
      setErrorNote('Bu tarayıcı sesle dikte desteklemiyor; yazılı devam edebilirsin.');
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = 'tr-TR';
      rec.onresult = (ev) => {
        const txt = ev.results?.[0]?.[0]?.transcript;
        if (txt) setInput((prev) => (prev ? `${prev} ${txt}` : txt));
      };
      rec.onerror = () => {
        setDictating(false);
        setErrorNote('Mikrofon izni alınamadı.');
      };
      rec.onend = () => setDictating(false);
      setDictating(true);
      setErrorNote('');
      rec.start();
    } catch {
      setDictating(false);
      setErrorNote('Mikrofon başlatılamadı.');
    }
  };

  const renderMessage = (msg: ChatMessage, idx: number) => {
    const isUser = msg.role === 'user';
    const isSelected = selectedMsgId === msg.id;
    const prevMsg = idx > 0 ? visibleMessages[idx - 1] : null;
    const showDateDivider = !prevMsg || prevMsg.dateKey !== msg.dateKey;

    return (
      <div key={msg.id} className="space-y-2">
        {showDateDivider && (
          <div className="flex justify-center py-1">
            <span className="border border-[#1A1C19] bg-white px-2 py-0.5 text-[9px] font-bold text-[#8A8F86]">
              {getDateBadge(msg.dateKey)}
            </span>
          </div>
        )}

        <div className={`flex flex-col animate-bubble-pop ${isUser ? 'items-end' : 'items-start'}`}>
          {/* Balon artık <button> değil -> metin rahatça seçilip kopyalanabilir */}
          <div
            className={`max-w-[86%] border-2 border-[#1A1C19] px-3 py-2 text-left text-xs leading-relaxed select-text ${
              isUser
                ? 'bg-[#E2FA96] shadow-[2px_2px_0px_#1A1C19]'
                : 'bg-[#F0F0EC] shadow-[2px_2px_0px_#1A1C19]'
            }`}
          >
            <ChatMessageImage msg={msg} />
            <span className="whitespace-pre-wrap break-words">{msg.text}</span>
            {msg.toolBadges && msg.toolBadges.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {msg.toolBadges.map((b, i) => (
                  <span
                    key={i}
                    className="border border-[#1A1C19] bg-[#1A1C19] px-1.5 py-0.5 text-[9px] font-bold text-[#E2FA96]"
                  >
                    {b}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="mt-1 flex items-center gap-1.5 px-0.5 text-[10px] text-[#8A8F86]">
            <span className="tabular-nums">{msg.timeLabel}</span>
            {msg.starred && <Star className="h-3 w-3 fill-[#1A1C19] text-[#1A1C19]" />}
            <button
              type="button"
              onClick={() => setSelectedMsgId(isSelected ? null : msg.id)}
              className="p-0.5 text-[#8A8F86] hover:text-[#1A1C19]"
              aria-label="Mesaj seçenekleri"
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </button>
            {isSelected && (
              <span className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => app.toggleMessageStar(msg.id)}
                  className="border border-[#1A1C19] bg-white px-1.5 py-0.5 text-[9px] font-bold text-[#1A1C19]"
                >
                  {msg.starred ? 'YILDIZI KALDIR' : 'YILDIZLA'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    app.deleteMessage(msg.id);
                    setSelectedMsgId(null);
                  }}
                  className="flex items-center gap-0.5 border border-[#1A1C19] bg-white px-1.5 py-0.5 text-[9px] font-bold text-[#DC2626]"
                >
                  <Trash2 className="h-2.5 w-2.5" />
                  SİL
                </button>
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-dvh flex-col bg-[#FAFBF8] text-[#1A1C19]">
      {/* Üst bar */}
      <header className="flex items-center justify-between border-b-2 border-[#1A1C19] bg-white px-3 py-2.5 shrink-0">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="brutal-btn flex h-9 w-9 items-center justify-center bg-white"
          aria-label="Ana sayfaya dön"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        <div className="flex flex-col items-center">
          <PixelLala mood={sending ? 'focus' : app.lalaMood} size={42} showShadow={false} />
          <span className="-mt-1 border-2 border-[#1A1C19] bg-[#1A1C19] px-2 py-0.5 text-[9px] font-bold tracking-wider text-[#E2FA96]">
            {latestBadge}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            className={`brutal-btn flex h-9 w-9 items-center justify-center ${
              searchOpen ? 'bg-[#E2FA96]' : 'bg-white'
            }`}
            aria-label="Sohbette ara"
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onOpenVoice}
            className="brutal-btn flex h-9 w-9 items-center justify-center bg-[#E2FA96]"
            aria-label="Sesli koç görüşmesi"
          >
            <Phone className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Arama ve temizleme şeridi */}
      {searchOpen && (
        <div className="flex items-center gap-1.5 border-b-2 border-[#1A1C19] bg-[#FAFBF8] px-3 py-2 shrink-0">
          <label htmlFor="chat-search" className="sr-only">
            Mesajlarda ara
          </label>
          <input
            id="chat-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="mesajlarda ara..."
            className="min-w-0 flex-1 border-2 border-[#1A1C19] bg-white px-2.5 py-1 text-xs focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setOnlyStarred((v) => !v)}
            className={`flex items-center gap-1 border-2 border-[#1A1C19] px-2 py-1 text-[10px] font-bold ${
              onlyStarred ? 'bg-[#E2FA96]' : 'bg-white'
            }`}
            title="Sadece yıldızlılar"
          >
            <Star className="h-3 w-3" />
          </button>
          {confirmClear ? (
            <button
              type="button"
              onClick={() => {
                app.clearMessages();
                setConfirmClear(false);
                setSearchOpen(false);
              }}
              className="border-2 border-[#1A1C19] bg-[#DC2626] px-2 py-1 text-[10px] font-bold text-white"
            >
              EMİN MİSİN?
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="border-2 border-[#1A1C19] bg-white px-2 py-1 text-[10px] font-bold text-[#DC2626]"
              title="Sohbeti temizle"
              aria-label="Sohbeti temizle"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setSearchOpen(false);
              setSearchQuery('');
              setOnlyStarred(false);
              setConfirmClear(false);
            }}
            aria-label="Aramayı kapat"
            className="p-1"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Depolama uyarısı varsa göster */}
      {app.storageWarning && (
        <div className="border-b-2 border-[#1A1C19] bg-[#FEE2E2] px-3 py-1.5 text-[10px] font-bold text-[#991B1B] shrink-0">
          {app.storageWarning}
        </div>
      )}

      {/* API Anahtarı eksikse kompakt şerit */}
      {!app.effectiveApiKey && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!quickKey.trim()) return;
            app.setApiKey(quickKey.trim());
            setQuickKey('');
          }}
          className="flex items-center gap-2 border-b-2 border-[#1A1C19] bg-[#E2FA96] px-3 py-2 shrink-0"
        >
          <KeyRound className="h-4 w-4 shrink-0" />
          <label htmlFor="quick-api-key" className="sr-only">
            Gemini API Anahtarı
          </label>
          <input
            id="quick-api-key"
            type="password"
            value={quickKey}
            onChange={(e) => setQuickKey(e.target.value)}
            placeholder="Gemini API anahtarı gir..."
            className="min-w-0 flex-1 border-2 border-[#1A1C19] bg-white px-2 py-1 text-[11px] focus:outline-none"
          />
          <button
            type="submit"
            className="border-2 border-[#1A1C19] bg-[#1A1C19] px-2.5 py-1 text-[10px] font-bold text-[#E2FA96]"
          >
            KAYDET
          </button>
        </form>
      )}

      {/* Mesaj listesi */}
      <main className="flex-1 overflow-y-auto px-3 py-4 space-y-3">
        {visibleMessages.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-xs text-[#8A8F86]">
            <p>henüz mesaj yok.</p>
            <p className="text-[11px]">“yarın için lgs programı yap” yazıp başlayabilirsin.</p>
          </div>
        ) : (
          visibleMessages.map(renderMessage)
        )}

        {sending && (
          <div className="flex items-center gap-2 animate-bubble-pop">
            <div className="border-2 border-[#1A1C19] bg-[#F0F0EC] px-3 py-2 text-xs shadow-[2px_2px_0px_#1A1C19]">
              {statusText}
            </div>
            <button
              type="button"
              onClick={handleStopSending}
              className="flex items-center gap-1 border-2 border-[#1A1C19] bg-white px-2 py-1.5 text-[10px] font-bold text-[#DC2626] hover:bg-[#FEE2E2]"
            >
              <Square className="h-2.5 w-2.5 fill-current" />
              DURDUR
            </button>
          </div>
        )}
        {errorNote && (
          <p className="border border-[#DC2626] bg-[#FEE2E2] px-2.5 py-1.5 text-[10px] text-[#991B1B] font-bold">
            {errorNote}
          </p>
        )}
        <div ref={bottomRef} />
      </main>

      {/* Alt giriş çubuğu */}
      <footer className="border-t-2 border-[#1A1C19] bg-white px-3 pt-2.5 safe-pb shrink-0">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendPayload(input);
          }}
          className="flex items-end gap-2 border-2 border-[#1A1C19] bg-[#FAFBF8] p-1.5 shadow-[3px_3px_0px_#1A1C19]"
        >
          <button
            type="button"
            onClick={() => setAnnotatorOpen(true)}
            className="flex h-9 w-9 shrink-0 items-center justify-center border-2 border-[#1A1C19] bg-white hover:bg-[#E2FA96]"
            aria-label="Fotoğraf ekle ve işaretle"
          >
            <Plus className="h-5 w-5" />
          </button>

          <label htmlFor="chat-input" className="sr-only">
            Lala&apos;ya mesaj yaz
          </label>
          <textarea
            ref={textareaRef}
            id="chat-input"
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                e.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder={dictating ? 'dinleniyor...' : "Lala'ya yaz..."}
            className="max-h-24 min-h-[36px] flex-1 resize-none bg-transparent px-1 py-2 text-xs leading-snug focus:outline-none"
          />

          {sending ? (
            <button
              type="button"
              onClick={handleStopSending}
              className="flex h-9 w-9 shrink-0 items-center justify-center border-2 border-[#1A1C19] bg-[#DC2626] text-white"
              aria-label="Yanıtı durdur"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </button>
          ) : input.trim() ? (
            <button
              type="submit"
              className="flex h-9 w-9 shrink-0 items-center justify-center border-2 border-[#1A1C19] bg-[#1A1C19] text-[#E2FA96]"
              aria-label="Mesaj gönder"
            >
              <Send className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleVoiceDictateQuick}
              className={`flex h-9 w-9 shrink-0 items-center justify-center border-2 border-[#1A1C19] ${
                dictating ? 'bg-[#E2FA96] text-[#1A1C19]' : 'bg-[#1A1C19] text-[#E2FA96]'
              }`}
              aria-label="Sesle yazdır"
            >
              <Mic className="h-4 w-4" />
            </button>
          )}
        </form>
        <p className="mt-1.5 text-center text-[10px] text-[#8A8F86]">
          Lala bir yapay zekadır. Hata yapabilir.
        </p>
      </footer>

      <ImageAnnotatorModal
        open={annotatorOpen}
        onClose={() => setAnnotatorOpen(false)}
        onConfirm={(dataUrl, note) => {
          void sendPayload(note, dataUrl);
        }}
      />
    </div>
  );
}
