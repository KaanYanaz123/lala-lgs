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
import { explainGeminiErrorTR, sendMessageToLala } from '../services/geminiService';
import type { LgsSubject, PlanTask } from '../types/lala';
import { PixelArtCanvas, PixelLala } from './PixelLala';

interface FocusModalProps {
  open: boolean;
  initialTask?: PlanTask | null;
  onClose: () => void;
  onNeedApiKey: () => void;
}

type FocusMode = 'pomodoro25' | 'lgs40' | 'stopwatch';

const MIN_REWARD_SECONDS = 60;

/** 00:00 bitişinde kısa 8-bit retro bip sesi çalar */
function playRetroBeep() {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.13;
      gain.gain.setValueAtTime(0.08, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.13);
    });
  } catch {
    // Ses engellendiyse sessizce geç
  }
}

export function FocusModal({ open, initialTask, onClose, onNeedApiKey }: FocusModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const miniChatBottomRef = useRef<HTMLDivElement>(null);
  const app = useApp();

  const [mode, setMode] = useState<FocusMode>('pomodoro25');
  const [subject, setSubject] = useState<LgsSubject>(initialTask?.subject ?? 'Matematik');
  const [title, setTitle] = useState(initialTask?.title ?? 'ODAK ÇALIŞMA BLOĞU');
  const [running, setRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [savedReward, setSavedReward] = useState(false);
  const [rewardHint, setRewardHint] = useState('');
  const [seed, setSeed] = useState(() => `focus-${Date.now()}`);

  // Date.now() tabanlı kaymayan sayaç referansları
  const accumulatedMsRef = useRef(0);
  const startedAtRef = useRef<number | null>(null);
  const beepedRef = useRef(false);

  // Mini LALA sohbet çekmecesi
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);

  const targetSec = mode === 'pomodoro25' ? 25 * 60 : mode === 'lgs40' ? 40 * 60 : 25 * 60;
  const artGrid = useMemo(() => generatePixelArtwork(seed, subject), [seed, subject]);

  // Canlı görev durumu (bayat prop'u değil güncel state'i okur)
  const liveTask = initialTask
    ? app.state.tasks.find((t) => t.id === initialTask.id) ?? null
    : null;

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      setSubject(initialTask?.subject ?? 'Matematik');
      setTitle(initialTask?.title ?? 'ODAK ÇALIŞMA BLOĞU');
      accumulatedMsRef.current = 0;
      startedAtRef.current = null;
      beepedRef.current = false;
      setElapsedSec(0);
      setRunning(false);
      setSavedReward(false);
      setRewardHint('');
      setSeed(`focus-${initialTask?.id ?? Date.now()}`);
      app.setFocusActive(true);
      dlg.showModal();
    } else if (!open && dlg.open) {
      app.setFocusActive(false);
      setRunning(false);
      startedAtRef.current = null;
      dlg.close();
    }
  }, [open, initialTask]); // eslint-disable-line react-hooks/exhaustive-deps

  // Date.now() ile arka planda bile kaymayan sayaç
  useEffect(() => {
    if (!running) return;
    if (startedAtRef.current === null) {
      startedAtRef.current = Date.now();
    }
    const tick = () => {
      if (startedAtRef.current === null) return;
      const totalMs = accumulatedMsRef.current + (Date.now() - startedAtRef.current);
      const nextSec = Math.floor(totalMs / 1000);
      if (mode !== 'stopwatch' && nextSec >= targetSec) {
        accumulatedMsRef.current = targetSec * 1000;
        startedAtRef.current = null;
        setElapsedSec(targetSec);
        setRunning(false);
        if (!beepedRef.current) {
          beepedRef.current = true;
          playRetroBeep();
        }
      } else {
        setElapsedSec(nextSec);
      }
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [running, mode, targetSec]);

  const recentMsgs = app.state.messages.slice(-5);
  useEffect(() => {
    if (chatOpen) {
      miniChatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatOpen, recentMsgs.length, chatSending]);

  const handleToggleRun = () => {
    if (running) {
      if (startedAtRef.current !== null) {
        accumulatedMsRef.current += Date.now() - startedAtRef.current;
        startedAtRef.current = null;
      }
      setRunning(false);
    } else {
      setRewardHint('');
      startedAtRef.current = Date.now();
      setRunning(true);
    }
  };

  const handleReset = () => {
    setRunning(false);
    accumulatedMsRef.current = 0;
    startedAtRef.current = null;
    beepedRef.current = false;
    setElapsedSec(0);
    setSavedReward(false);
    setRewardHint('');
  };

  const progress = Math.min(1, elapsedSec / targetSec);
  const revealCount = savedReward
    ? 256
    : Math.max(12, Math.min(256, Math.round(12 + progress * 244)));

  const displaySec =
    mode === 'stopwatch' ? elapsedSec : Math.max(0, targetSec - elapsedSec);
  const mm = String(Math.floor(displaySec / 60)).padStart(2, '0');
  const ss = String(displaySec % 60).padStart(2, '0');
  const canClaimReward = elapsedSec >= MIN_REWARD_SECONDS;

  const handleSaveAndFinish = () => {
    if (!canClaimReward) {
      const rem = MIN_REWARD_SECONDS - elapsedSec;
      setRewardHint(`Piksel ödül için en az 1 dakika çalış (${rem} sn kaldı).`);
      return;
    }
    if (startedAtRef.current !== null) {
      accumulatedMsRef.current += Date.now() - startedAtRef.current;
      startedAtRef.current = null;
    }
    const minutes = Math.max(1, Math.round(elapsedSec / 60));
    app.addGalleryEntry({
      subject,
      durationMin: minutes,
      title: title.trim().toLocaleLowerCase('tr-TR') || `${subject.toLocaleLowerCase('tr-TR')} odağı`,
      grid: artGrid,
    });
    if (liveTask && !liveTask.completed) {
      app.setTaskCompleted(liveTask.id, true);
    }
    setRunning(false);
    setSavedReward(true);
    setRewardHint('');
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
        history: app.getLiveState().messages.slice(0, -1),
        userText: `[odak modundayım: ${subject} - ${title}] ${clean}`,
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
      res.bubbles.forEach((b, i) => {
        app.addMessage({
          role: 'lala',
          text: b,
          toolBadges: i === 0 && res.toolBadges.length > 0 ? res.toolBadges : undefined,
        });
      });
    } catch (err) {
      app.addMessage({
        role: 'lala',
        text: explainGeminiErrorTR(err),
      });
    } finally {
      setChatSending(false);
    }
  };

  const handleClose = () => {
    app.setFocusActive(false);
    setRunning(false);
    startedAtRef.current = null;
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
      className="m-auto w-[calc(100%-0.5rem)] max-w-[426px] border-2 border-[#1A1C19] bg-[#FAFBF8] p-0 text-[#1A1C19] shadow-[5px_5px_0px_#1A1C19] open:flex open:flex-col h-[94dvh] max-h-[820px]"
    >
      <div className="flex items-center justify-between border-b-2 border-[#1A1C19] bg-[#E2FA96] px-3 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <PixelLala mood="focus" size={30} showGlow={false} showShadow={false} />
          <div className="min-w-0">
            <h2 id="focus-modal-title" className="font-pixel text-base font-bold leading-none">
              ODAK MODU
            </h2>
            {liveTask ? (
              <p className="mt-0.5 text-[10px] font-bold uppercase truncate max-w-[230px]">
                {title}
              </p>
            ) : (
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                aria-label="Odak başlığı"
                className="mt-0.5 w-[220px] border-b border-[#1A1C19] bg-transparent text-[10px] font-bold uppercase focus:outline-none"
              />
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={handleClose}
          className="brutal-btn flex h-8 w-8 shrink-0 items-center justify-center bg-white"
          aria-label="Odak modunu kapat"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3.5 py-2.5 flex flex-col items-center gap-2.5">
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
                handleReset();
              }}
              className={`py-1.5 text-[11px] font-bold border-r-2 last:border-r-0 border-[#1A1C19] ${
                mode === m.id ? 'bg-[#1A1C19] text-[#E2FA96]' : 'bg-white text-[#1A1C19]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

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
            className="flex-1 border-2 border-[#1A1C19] bg-white px-2 py-1 text-xs font-bold"
          >
            {LGS_SUBJECTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="w-full border-2 border-[#1A1C19] bg-white px-3 py-2.5 text-center shadow-[3px_3px_0px_#1A1C19]">
          <p className="font-pixel text-5xl font-bold tracking-wider tabular-nums leading-none">
            {mm}:{ss}
          </p>
          <div className="mt-2 h-2.5 w-full border-2 border-[#1A1C19] bg-[#F0F0EC]">
            <div
              className="h-full bg-[#E2FA96] transition-all duration-300"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          <p className="mt-1 text-[10px] text-[#8A8F86]">
            {savedReward
              ? 'çizim galeriye eklendi!'
              : `piksel ödül: %${Math.round((revealCount / 256) * 100)} çizildi · en az 1 dk odak`}
          </p>
        </div>

        <div className="brutal-card bg-white p-2 flex flex-col items-center gap-1">
          <PixelArtCanvas grid={artGrid} revealCount={revealCount} size={116} />
          <span className="text-[9px] font-bold uppercase text-[#8A8F86]">
            {subject} • PİKSEL ÖDÜL
          </span>
        </div>

        <div className="flex w-full items-center gap-2">
          <button
            type="button"
            onClick={handleToggleRun}
            className={`brutal-btn flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold ${
              running ? 'bg-white text-[#1A1C19]' : 'bg-[#E2FA96] text-[#1A1C19]'
            }`}
          >
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {running ? 'DURAKLAT' : 'BAŞLAT'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="brutal-btn flex h-9 w-9 items-center justify-center bg-white"
            aria-label="Sıfırla"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleSaveAndFinish}
          disabled={savedReward}
          className={`brutal-btn w-full flex items-center justify-center gap-2 py-2 text-xs font-bold disabled:opacity-60 ${
            canClaimReward || savedReward
              ? 'bg-[#1A1C19] text-[#E2FA96]'
              : 'bg-[#F0F0EC] text-[#8A8F86]'
          }`}
        >
          {savedReward ? (
            <>
              <CheckCircle2 className="h-4 w-4" />
              GALERİYE KAYDEDİLDİ
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              {canClaimReward
                ? 'SEANSI BİTİR & ÇİZİMİ KAYDET'
                : `ÖDÜL İÇİN ${Math.max(1, MIN_REWARD_SECONDS - elapsedSec)} SN KALDI`}
            </>
          )}
        </button>

        {rewardHint && (
          <p className="w-full border border-[#1A1C19] bg-[#E2FA96] px-2 py-1 text-center text-[10px] font-bold">
            {rewardHint}
          </p>
        )}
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
              {chatSending && (
                <div className="mr-auto max-w-[70%] border border-[#1A1C19] bg-[#F0F0EC] px-2 py-1 text-[11px]">
                  yazıyor...
                </div>
              )}
              <div ref={miniChatBottomRef} />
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
                className="flex h-8 w-8 items-center justify-center border-2 border-[#1A1C19] bg-[#1A1C19] text-[#E2FA96] disabled:opacity-50"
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
