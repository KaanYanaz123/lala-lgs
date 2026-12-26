import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, PhoneOff, Send, Volume2, VolumeX, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatTimeNow, toLocalISODate } from '../data/lgsCurriculum';
import { explainGeminiErrorTR, sendMessageToLala } from '../services/geminiService';
import type { ChatMessage } from '../types/lala';
import { PixelLala } from './PixelLala';

interface VoiceCallModalProps {
  open: boolean;
  onClose: () => void;
  onNeedApiKey: () => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechCtor = new () => SpeechRecognitionInstance;

export function VoiceCallModal({ open, onClose, onNeedApiKey }: VoiceCallModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const app = useApp();

  const [seconds, setSeconds] = useState(0);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [liveInput, setLiveInput] = useState('');
  const [fallbackText, setFallbackText] = useState('');
  const [statusNote, setStatusNote] = useState('dinliyorum, konuşabilirsin');
  const [transcript, setTranscript] = useState<Array<{ role: 'user' | 'lala'; text: string }>>([]);

  // Güncel ref'ler: stale closure ve kapanış sonrası konuşmayı tamamen engeller
  const openRef = useRef(open);
  openRef.current = open;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const thinkingRef = useRef(thinking);
  thinkingRef.current = thinking;
  const transcriptRef = useRef(transcript);
  transcriptRef.current = transcript;
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: SpeechCtor }).SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: SpeechCtor }).webkitSpeechRecognition,
    );

  // Tarayıcı ses listesini asenkron olarak dinle (Chrome/Safari başlangıçta boş döner)
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const syncVoices = () => {
      voicesRef.current = window.speechSynthesis.getVoices();
    };
    syncVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', syncVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', syncVoices);
    };
  }, []);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.showModal();
      setSeconds(0);
      setTranscript([]);
      transcriptRef.current = [];
      setLiveInput('');
      setThinking(false);
      thinkingRef.current = false;
      setStatusNote(
        app.effectiveApiKey
          ? speechSupported
            ? 'mikrofona basıp konuşabilirsin'
            : 'tarayıcı mikrofon tanımayı desteklemiyor, alttan yaz'
          : 'sesli koç için önce gemini api anahtarı ekle',
      );
    } else if (!open && dlg.open) {
      abortRef.current?.abort();
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
      dlg.close();
    }
  }, [open, app.effectiveApiKey, speechSupported]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [open]);

  const speakTurkish = (text: string) => {
    if (
      !openRef.current ||
      mutedRef.current ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'tr-TR';
    utter.rate = 1.02;
    const voices = voicesRef.current.length > 0 ? voicesRef.current : window.speechSynthesis.getVoices();
    const trVoice = voices.find((v) => v.lang.toLowerCase().startsWith('tr'));
    if (trVoice) utter.voice = trVoice;
    utter.onstart = () => {
      if (openRef.current) setSpeaking(true);
    };
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utter);
  };

  const askLala = async (spoken: string) => {
    const clean = spoken.trim();
    if (!clean || thinkingRef.current || !openRef.current) return;
    if (!app.effectiveApiKey) {
      onNeedApiKey();
      return;
    }

    const prevCallHistory: ChatMessage[] = transcriptRef.current.map((t, idx) => ({
      id: `vc-${idx}`,
      role: t.role,
      text: t.text,
      timestamp: new Date().toISOString(),
      dateKey: toLocalISODate(),
      timeLabel: formatTimeNow(),
    }));

    const nextTranscript = [...transcriptRef.current, { role: 'user' as const, text: clean }];
    transcriptRef.current = nextTranscript;
    setTranscript(nextTranscript);
    setLiveInput('');
    setThinking(true);
    thinkingRef.current = true;
    setStatusNote('lala düşünüyor...');

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await sendMessageToLala({
        apiKey: app.effectiveApiKey,
        // Görüşme içi transkripti de geçmişe ekle ki Lala aynı görüşmede söylediklerini hatırlasın
        history: [...app.getLiveState().messages.slice(-8), ...prevCallHistory],
        userText: clean,
        signal: controller.signal,
        onStatus: (st) => {
          if (openRef.current) setStatusNote(st);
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
      if (!openRef.current) return;
      const combined = result.bubbles.join(' ');
      const updated = [...transcriptRef.current, { role: 'lala' as const, text: combined }];
      transcriptRef.current = updated;
      setTranscript(updated);
      setStatusNote(
        result.toolBadges.length > 0
          ? `yapıldı: ${result.toolBadges.join(', ')}`
          : 'dinlemek için mikrofona bas',
      );
      speakTurkish(combined);
    } catch (err) {
      if (!openRef.current) return;
      const msg = explainGeminiErrorTR(err);
      const updated = [...transcriptRef.current, { role: 'lala' as const, text: msg }];
      transcriptRef.current = updated;
      setTranscript(updated);
      setStatusNote('tekrar deneyebilirsin');
    } finally {
      thinkingRef.current = false;
      if (openRef.current) setThinking(false);
    }
  };

  const toggleListen = () => {
    if (!speechSupported || thinkingRef.current) return;
    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setListening(false);
      return;
    }
    const Ctor =
      (window as unknown as { SpeechRecognition?: SpeechCtor }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: SpeechCtor }).webkitSpeechRecognition;
    if (!Ctor) return;
    window.speechSynthesis?.cancel();
    setSpeaking(false);

    const rec = new Ctor();
    rec.lang = 'tr-TR';
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (ev) => {
      let interim = '';
      let finalStr = '';
      for (let i = 0; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res.isFinal) finalStr += res[0].transcript;
        else interim += res[0].transcript;
      }
      setLiveInput(interim || finalStr);
      if (finalStr.trim()) {
        try {
          rec.stop();
        } catch {
          // ignore
        }
        setListening(false);
        void askLala(finalStr);
      }
    };
    rec.onerror = () => {
      setListening(false);
      setStatusNote('mikrofon erişilemedi, alttan yazarak devam edebilirsin');
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    try {
      rec.start();
      setListening(true);
      setStatusNote('dinliyorum...');
    } catch {
      setListening(false);
      setStatusNote('mikrofon başlatılamadı, tekrar dene');
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    mutedRef.current = nextMuted;
    if (nextMuted) {
      window.speechSynthesis?.cancel();
      setSpeaking(false);
    }
  };

  const handleEndCall = () => {
    openRef.current = false;
    abortRef.current?.abort();
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    setListening(false);

    if (transcriptRef.current.length > 0) {
      const mins = Math.floor(seconds / 60);
      const secs = seconds % 60;
      const summaryLines = transcriptRef.current
        .slice(-4)
        .map((t) => `${t.role === 'user' ? 'sen' : 'lala'}: ${t.text}`)
        .join(' / ');
      app.addMessage({
        role: 'lala',
        text: `sesli görüşme özeti (${mins}:${String(secs).padStart(2, '0')}): ${summaryLines}`.slice(
          0,
          360,
        ),
        isVoiceSummary: true,
        toolBadges: ['SESLİ KOÇ ÖZETİ'],
      });
    }
    onClose();
  };

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="voice-call-title"
      onCancel={(e) => {
        e.preventDefault();
        handleEndCall();
      }}
      className="m-auto w-[calc(100%-1rem)] max-w-[420px] border-2 border-[#1A1C19] bg-[#FAFBF8] p-0 text-[#1A1C19] shadow-[5px_5px_0px_#1A1C19] open:flex open:flex-col h-[88dvh] max-h-[760px]"
    >
      <div className="flex items-center justify-between border-b-2 border-[#1A1C19] bg-[#1A1C19] px-3 py-2.5 text-white">
        <div>
          <h2 id="voice-call-title" className="font-pixel text-base tracking-wide text-[#E2FA96]">
            LALA SESLİ KOÇ
          </h2>
          <p className="text-[11px] text-white/80 tabular-nums">
            SÜRE {mm}:{ss}
          </p>
        </div>
        <button
          type="button"
          onClick={handleEndCall}
          className="flex h-8 w-8 items-center justify-center border-2 border-[#E2FA96] bg-[#1A1C19] text-[#E2FA96]"
          aria-label="Görüşmeyi kapat"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex flex-col items-center gap-3 border-b-2 border-[#1A1C19] bg-[#FFFFFF] px-4 py-5">
        <PixelLala
          mood={speaking ? 'happy' : thinking ? 'focus' : 'calm'}
          size={92}
          className={speaking || listening ? 'animate-lala-float' : ''}
        />
        <div className="flex h-8 items-center gap-1.5" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <span
              key={i}
              className={`w-2 border border-[#1A1C19] ${
                listening || speaking ? 'bg-[#E2FA96] voice-bar' : 'bg-[#F0F0EC] h-2'
              }`}
              style={{ animationDelay: `${i * 90}ms` }}
            />
          ))}
        </div>
        <p className="border-2 border-[#1A1C19] bg-[#E2FA96] px-2.5 py-1 text-[11px] font-bold">
          {statusNote}
        </p>
        {liveInput && (
          <p className="max-w-full truncate text-xs text-[#1A1C19]">“{liveInput}”</p>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {transcript.length === 0 ? (
          <div className="border-2 border-dashed border-[#8A8F86] p-3 text-center text-[11px] text-[#8A8F86]">
            görüşme bitince özet otomatik sohbete düşer.
            <br />
            “bana yarın için lgs programı yap” diyebilirsin.
          </div>
        ) : (
          transcript.map((item, idx) => (
            <div
              key={idx}
              className={`max-w-[88%] border-2 border-[#1A1C19] px-2.5 py-1.5 text-xs ${
                item.role === 'user' ? 'ml-auto bg-[#E2FA96]' : 'mr-auto bg-[#F0F0EC]'
              }`}
            >
              {item.text}
            </div>
          ))
        )}
      </div>

      <div className="border-t-2 border-[#1A1C19] bg-white p-3 space-y-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!fallbackText.trim() || thinking) return;
            const txt = fallbackText;
            setFallbackText('');
            void askLala(txt);
          }}
          className="flex gap-2"
        >
          <label htmlFor="voice-fallback-input" className="sr-only">
            Sesli görüşmeye yaz
          </label>
          <input
            id="voice-fallback-input"
            type="text"
            disabled={thinking}
            value={fallbackText}
            onChange={(e) => setFallbackText(e.target.value)}
            placeholder="mikrofonsuz hızlı mesaj..."
            className="flex-1 border-2 border-[#1A1C19] bg-[#FAFBF8] px-2.5 py-1.5 text-xs focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={thinking || !fallbackText.trim()}
            className="brutal-btn flex h-9 w-9 items-center justify-center bg-[#1A1C19] text-[#E2FA96] disabled:opacity-50"
            aria-label="Gönder"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>

        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleToggleMute}
            className="brutal-btn flex h-12 w-12 items-center justify-center bg-white"
            aria-label={muted ? 'Sesi aç' : 'Sesi kapat'}
          >
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
          <button
            type="button"
            onClick={toggleListen}
            disabled={!speechSupported || thinking}
            className={`brutal-btn-lg flex h-14 w-24 items-center justify-center gap-1.5 font-bold disabled:opacity-50 ${
              listening ? 'bg-[#1A1C19] text-[#E2FA96]' : 'bg-[#E2FA96] text-[#1A1C19]'
            }`}
            aria-label={listening ? 'Dinlemeyi durdur' : 'Konuş'}
          >
            {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            <span className="text-xs">{listening ? 'DUR' : 'KONUŞ'}</span>
          </button>
          <button
            type="button"
            onClick={handleEndCall}
            className="brutal-btn flex h-12 w-12 items-center justify-center bg-[#DC2626] text-white"
            aria-label="Aramayı bitir"
          >
            <PhoneOff className="h-5 w-5" />
          </button>
        </div>
      </div>
    </dialog>
  );
}
