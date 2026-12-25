import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { generatePixelArtwork, LGS_SUBJECTS } from '../data/lgsCurriculum';
import { sendMessageToLala } from '../services/geminiService';
import type { LgsSubject, PlanTask } from '../types/lala';
import { PixelArtCanvas, PixelLala } from './PixelLala';

interface FocusModalProps {
  open: boolean;
  initialTask?: PlanTask | null;
  onClose: () => void;
  onNeedApiKey: () => void;
}

type FocusMode = 'pomodoro25' | 'lgs40' | 'stopwatch';

export function FocusModal({ open, initialTask, onClose, onNeedApiKey }: FocusModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const app = useApp();
  const stateRef = useRef(app.state);
  stateRef.current = app.state;

  const [mode, setMode] = useState<FocusMode>('pomodoro25');
  const [subject, setSubject] = useState<LgsSubject>(initialTask?.subject ?? 'Matematik');
  const [title, setTitle] = useState(
    initialTask?.title ?? 'ODAK ÇALIŞMA BLOĞU',
  );
  const [running, setRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [savedReward, setSavedReward] = useState(false);
  const [seed, setSeed] = useState(() => `focus-${Date.now()}`);

  // Mini LALA sohbet çekmecesi
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);

  const targetSec = mode === 'pomodoro25' ? 25 * 60 : mode === 'lgs40' ? 40 * 60 : 25 * 60;
  const artGrid = useMemo(() => generatePixelArtwork(seed, subject), [seed, subject]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      setSubject(initialTask?.subject ?? 'Matematik');
      setTitle(initialTask?.title ?? 'ODAK ÇALIŞMA BLOĞU');
      setElapsedSec(0);
      setRunning(false);
      setSavedReward(false);
      setSeed(`focus-${initialTask?.id ?? Date.now()}`);
      app.setFocusActive(true);
      dlg.showModal();
    } else if (!open && dlg.open) {
      app.setFocusActive(false);
      setRunning(false);
      dlg.close();
    }
  }, [open, initialTask]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (mode !== 'stopwatch' && next >= targetSec) {
          setRunning(false);
          return targetSec;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [running, mode, targetSec]);

  const progress = Math.min(1, elapsedSec / targetSec);
  // Başlangıçta da çizimin birazı gözüksün (retro ödül hissi)
  const revealCount = savedReward
    ? 256
    : Math.max(16, Math.min(256, Math.round(16 + progress * 240)));

  const displaySec =
    mode === 'stopwatch' ? elapsedSec : Math.max(0, targetSec - elapsedSec);
  const mm = String(Math.floor(displaySec / 60)).padStart(2, '0');
  const ss = String(displaySec % 60).padStart(2, '0');

  const handleSaveAndFinish = () => {
    const minutes = Math.max(1, Math.round((elapsedSec || (mode === 'lgs40' ? 40 : 25) * 60) / 60));
    app.addGalleryEntry({
      subject,
      durationMin: minutes,
      title: title.toLocaleLowerCase('tr-TR'),
      grid: artGrid,
    });
    if (initialTask && !initialTask.completed) {
      app.toggleTaskCompleted(initialTask.id);
    }
    setRunning(false);
    setSavedReward(true);
  };

  const handleSendMiniChat = async () => {
    const clean = chatInput.trim();
    if (!clean || chatSending) return;
    if (!app.effectiveApiKey) {
      onNeedApiKey();
      return;
    }
    setChatInput('');
    setChatSending(true);
    app.addMessage({ role: 'user', text: clean });
    try {
      const res = await sendMessageToLala({
        apiKey: app.effectiveApiKey,
        history: app.state.messages,
        userText: `[odak modundayım: ${subject} - ${title}] ${clean}`,
        executors: {
          getState: () => stateRef.current,
          addTask: app.addTask,
          updateTask: app.updateTask,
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
      for (const b of res.bubbles) {
        app.addMessage({ role: 'lala', text: b, toolBadges: res.toolBadges });
      }
    } catch (err) {
      app.addMessage({
        role: 'lala',
        text: `şu an ulaşamadım: ${err instanceof Error ? err.message : 'hata'}`,
      });
    } finally {
      setChatSending(false);
    }
  };

  const recentMsgs = app.state.messages.slice(-4);

  const handleClose = () => {
    app.setFocusActive(false);
    setRunning(false);
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="focus-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        handleClose();
      }}
      className="m-auto w-[calc(100%-0.5rem)] max-w-[426px] border-2 border-[#1A1C19] bg-[#FAFBF8] p-0 text-[#1A1C19] shadow-[5px_5px_0px_#1A1C19] open:flex open:flex-col h-[94vh] max-h-[820px]"
    >
      {/* Üst bar */}
      <div className="flex items-center justify-between border-b-2 border-[#1A1C19] bg-[#E2FA96] px-3 py-2.5">
        <div className="flex items-center gap-2">
          <PixelLala mood="focus" size={30} showGlow={false} showShadow={false} />
          <div>
            <h1 id="focus-modal-title" className="font-pixel text-base font-bold leading-none">
              ODAK MODU
            </h1>
            <p className="mt-0.5 text-[10px] font-bold uppercase truncate max-w-[230px]">
              {title}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleClose}
          className="brutal-btn flex h-8 w-8 items-center justify-center bg-white"
          aria-label="Odak modunu kapat"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Ana içerik */}
      <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col items-center gap-4">
        {/* Mod seçici */}
        <div className="grid w-full grid-cols-3 border-2 border-[#1A1C19] bg-white">
          {(
            [
              { id: 'pomodoro25', label: '25 DK' },
              { id: 'lgs40', label: '40 DK LGS' },
              { id: 'stopwatch', label: 'KRONO' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMode(m.id);
                setRunning(false);
                setElapsedSec(0);
              }}
              className={`py-2 text-[11px] font-bold border-r-2 last:border-r-0 border-[#1A1C19] ${
                mode === m.id ? 'bg-[#1A1C19] text-[#E2FA96]' : 'bg-white text-[#1A1C19]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Ders seçici */}
        <div className="w-full flex items-center gap-2">
          <label htmlFor="focus-subject" className="text-[11px] font-bold shrink-0">
            DERS:
          </label>
          <select
            id="focus-subject"
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value as LgsSubject);
              setSeed(`focus-${e.target.value}-${Date.now()}`);
            }}
            className="flex-1 border-2 border-[#1A1C19] bg-white px-2 py-1.5 text-xs font-bold"
          >
            {LGS_SUBJECTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {/* Sayaç */}
        <div className="w-full border-2 border-[#1A1C19] bg-white px-4 py-4 text-center shadow-[4px_4px_0px_#1A1C19]">
          <p className="font-pixel text-6xl font-bold tracking-wider tabular-nums leading-none">
            {mm}:{ss}
          </p>
          <div className="mt-3 h-3 w-full border-2 border-[#1A1C19] bg-[#F0F0EC]">
            <div
              className="h-full bg-[#E2FA96] transition-all duration-300"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          <p className="mt-1.5 text-[10px] text-[#8A8F86]">
            {savedReward
              ? 'çizim galeriye eklendi!'
              : `piksel ödül: %${Math.round((revealCount / 256) * 100)} çizildi`}
          </p>
        </div>

        {/* Oluşan piksel sanat tuvali */}
        <div className="brutal-card bg-white p-2.5 flex flex-col items-center gap-1.5">
          <PixelArtCanvas grid={artGrid} revealCount={revealCount} size={148} />
          <span className="text-[10px] font-bold uppercase text-[#8A8F86]">
            {subject} • PİKSEL ÖDÜL
          </span>
        </div>

        {/* Kontrol butonları */}
        <div className="flex w-full items-center gap-2.5">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className={`brutal-btn flex-1 flex items-center justify-center gap-2 py-3 text-xs font-bold ${
              running ? 'bg-white text-[#1A1C19]' : 'bg-[#E2FA96] text-[#1A1C19]'
            }`}
          >
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {running ? 'DURAKLAT' : 'BAŞLAT'}
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setElapsedSec(0);
              setSavedReward(false);
            }}
            className="brutal-btn flex h-11 w-11 items-center justify-center bg-white"
            aria-label="Sıfırla"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleSaveAndFinish}
          disabled={savedReward}
          className="brutal-btn w-full flex items-center justify-center gap-2 bg-[#1A1C19] py-2.5 text-xs font-bold text-[#E2FA96] disabled:opacity-60"
        >
          {savedReward ? (
            <>
              <CheckCircle2 className="h-4 w-4" />
              GALERİYE KAYDEDİLDİ
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              SEANSI BİTİR &amp; ÇİZİMİ KAYDET
            </>
          )}
        </button>
      </div>

      {/* Alt çekmece: Mini LALA Sohbeti */}
      <div className="border-t-2 border-[#1A1C19] bg-white">
        <button
          type="button"
          onClick={() => setChatOpen((o) => !o)}
          className="flex w-full items-center justify-between px-3 py-2 text-xs font-bold bg-[#F0F0EC]"
        >
          <span className="flex items-center gap-1.5">
            <MessageSquare className="h-3.5 w-3.5" />
            MİNİ LALA SOHBETİ
          </span>
          {chatOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
        </button>
        {chatOpen && (
          <div className="border-t-2 border-[#1A1C19] p-2.5 space-y-2">
            <div className="max-h-32 overflow-y-auto space-y-1.5">
              {recentMsgs.map((m) => (
                <div
                  key={m.id}
                  className={`max-w-[90%] border border-[#1A1C19] px-2 py-1 text-[11px] ${
                    m.role === 'user' ? 'ml-auto bg-[#E2FA96]' : 'mr-auto bg-[#F0F0EC]'
                  }`}
                >
                  {m.text}
                </div>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendMiniChat();
              }}
              className="flex gap-1.5"
            >
              <label htmlFor="focus-mini-chat" className="sr-only">
                Lala’ya soru sor
              </label>
              <input
                id="focus-mini-chat"
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="takıldığın yeri kısaca sor..."
                className="flex-1 border-2 border-[#1A1C19] bg-[#FAFBF8] px-2 py-1.5 text-[11px] focus:outline-none"
              />
              <button
                type="submit"
                disabled={chatSending}
                className="flex h-8 w-8 items-center justify-center border-2 border-[#1A1C19] bg-[#1A1C19] text-[#E2FA96]"
                aria-label="Gönder"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>
    </dialog>
  );
}
