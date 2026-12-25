import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CheckSquare,
  FileBarChart2,
  Phone,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatTimeDot, toLocalISODate } from '../data/lgsCurriculum';
import type { PageRoute } from '../types/lala';
import { PixelHalfSun, PixelLala } from '../components/PixelLala';

interface HomeViewProps {
  onNavigate: (route: PageRoute) => void;
  onOpenVoice: () => void;
}

export function HomeView({ onNavigate, onOpenVoice }: HomeViewProps) {
  const { state, lalaMood, toggleFirstStep, startFreshProfile } = useApp();
  const [stepsExpanded, setStepsExpanded] = useState(false);
  const [onboardOpen, setOnboardOpen] = useState(false);
  const onboardRef = useRef<HTMLDialogElement>(null);

  const [nameInput, setNameInput] = useState(state.profile.name);
  const [schoolInput, setSchoolInput] = useState(state.profile.targetSchool);
  const [scoreInput, setScoreInput] = useState(String(state.profile.targetScore));

  useEffect(() => {
    const dlg = onboardRef.current;
    if (!dlg) return;
    if (onboardOpen && !dlg.open) dlg.showModal();
    else if (!onboardOpen && dlg.open) dlg.close();
  }, [onboardOpen]);

  const today = toLocalISODate();
  const nextTask = state.tasks
    .filter((t) => t.date === today && !t.completed)
    .sort((a, b) => a.time.localeCompare(b.time))[0];

  const remainingSteps = state.firstSteps.filter((fs) => !fs.completed).length;

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#FAFBF8] text-[#1A1C19] overflow-x-hidden">
      {/* Üst bölüm */}
      <div className="px-4 pb-2">
        <PixelHalfSun />

        <div className="mt-1 flex items-start justify-between gap-2">
          <h1 className="font-pixel text-[34px] font-bold leading-[1.05] tracking-tight">
            Merhaba, {state.profile.name}
          </h1>
          <button
            type="button"
            onClick={() => {
              setNameInput(state.profile.name);
              setSchoolInput(state.profile.targetSchool);
              setScoreInput(String(state.profile.targetScore));
              setOnboardOpen(true);
            }}
            className="mt-1 shrink-0 border-2 border-[#1A1C19] bg-white px-2 py-1 text-[10px] font-bold hover:bg-[#E2FA96]"
            title="Kendi bilgilerinle başla"
          >
            PROFİL
          </button>
        </div>

        {/* İlk adım başlık satırı */}
        <div className="mt-5 flex items-center justify-between text-[11px] font-bold tracking-wide">
          <span className="text-[#8A8F86]">İLK ADIMIN:</span>
          <button
            type="button"
            onClick={() => setStepsExpanded((v) => !v)}
            className="underline decoration-2 underline-offset-2 hover:bg-[#E2FA96] px-1"
          >
            {stepsExpanded ? 'LİSTEYİ GİZLE' : `${remainingSteps || state.firstSteps.length} ADIMIN HEPSİ`}
          </button>
        </div>

        {stepsExpanded && (
          <div className="mt-2 brutal-card bg-white p-2.5 space-y-2">
            {state.firstSteps.map((step) => (
              <div
                key={step.id}
                className="flex items-start gap-2 border-b border-dashed border-[#D6DEC8] pb-2 last:border-b-0 last:pb-0"
              >
                <button
                  type="button"
                  onClick={() => toggleFirstStep(step.id)}
                  className="mt-0.5 shrink-0"
                  aria-label={`${step.title} işaretle`}
                >
                  {step.completed ? (
                    <CheckSquare className="h-4 w-4 text-[#1A1C19]" />
                  ) : (
                    <Square className="h-4 w-4 text-[#1A1C19]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate(step.targetRoute)}
                  className="flex-1 text-left"
                >
                  <p
                    className={`text-xs font-bold ${
                      step.completed ? 'line-through text-[#8A8F86]' : ''
                    }`}
                  >
                    {step.title}
                  </p>
                  <p className="text-[10px] text-[#8A8F86]">{step.description}</p>
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Lime Yeşil Kart */}
        <div className="mt-2.5 brutal-card-lg bg-[#E2FA96] p-3.5 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center border-2 border-[#1A1C19] bg-white">
            <FileBarChart2 className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold leading-snug">2 deneme sonucunu ekle</p>
            <p className="mt-0.5 text-[11px] leading-snug text-[#1A1C19]/80">
              Sonucunu Lala&apos;ya yaz ya da fotoğrafını at, birlikte ekleyelim.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('chat')}
            className="brutal-btn flex h-10 w-10 shrink-0 items-center justify-center bg-white"
            aria-label="Deneme eklemek için sohbete git"
          >
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>

        {/* Beyaz Kart — Sıradaki Gündemin */}
        <div className="mt-3 brutal-card bg-white p-3.5 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center border-2 border-[#1A1C19] bg-[#F0F0EC]">
            <CalendarDays className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold tracking-wide text-[#8A8F86]">
              SIRADAKİ GÜNDEMİN:
            </p>
            <p className="mt-0.5 truncate text-xs font-bold">
              {nextTask
                ? `${formatTimeDot(nextTask.time)} · ${nextTask.title}`
                : 'Bugünkü görevlerin tamam!'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('plan')}
            className="brutal-btn flex h-10 w-10 shrink-0 items-center justify-center bg-[#E2FA96]"
            aria-label="Plan ekranına git"
          >
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Alt yarım — 3D Perspektif Izgara Sahnesi */}
      <div className="relative mt-4 flex-1 min-h-[320px] flex flex-col justify-end overflow-hidden border-t-2 border-[#1A1C19] bg-white">
        {/* Ufuk çizgisi & 3D perspektif zemin ızgarası */}
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 430 340"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {/* Arka hafif gökyüzü tonu */}
          <rect x="0" y="0" width="430" height="106" fill="#FAFBF8" />
          <line x1="0" y1="106" x2="430" y2="106" stroke="#1A1C19" strokeWidth="1.5" />

          {/* Yatay perspektif çizgileri */}
          {[116, 130, 149, 173, 204, 244, 294, 338].map((y) => (
            <line
              key={y}
              x1="0"
              y1={y}
              x2="430"
              y2={y}
              stroke="#C9CEC4"
              strokeWidth="1"
            />
          ))}

          {/* Kaçış noktasından açılan dikey perspektif çizgileri */}
          {[-260, -160, -70, 20, 105, 195, 290, 390, 490, 600, 710].map((bx) => (
            <line
              key={bx}
              x1="215"
              y1="106"
              x2={bx}
              y2="340"
              stroke="#C9CEC4"
              strokeWidth="1"
            />
          ))}
        </svg>

        {/* Merkez: Piksel LALA */}
        <div className="relative z-10 flex flex-col items-center px-4 pb-3 pt-4">
          <div className="animate-lala-float">
            <PixelLala mood={lalaMood} size={96} />
          </div>

          {/* 3D izometrik derinlikli Lala'ya yaz... kutusu */}
          <div className="relative mt-2 w-full max-w-[330px]">
            {/* Alt 3D kenar */}
            <div
              className="absolute inset-x-0 -bottom-2 h-full border-2 border-[#1A1C19] bg-[#D6DEC8]"
              style={{ transform: 'translate(4px, 0px)' }}
              aria-hidden="true"
            />
            <div className="relative flex items-center border-2 border-[#1A1C19] bg-white px-3 py-2.5">
              <button
                type="button"
                onClick={() => onNavigate('chat')}
                className="flex-1 text-left text-sm font-medium text-[#8A8F86] hover:text-[#1A1C19]"
              >
                Lala&apos;ya yaz...
              </button>
              <button
                type="button"
                onClick={onOpenVoice}
                className="ml-2 flex h-9 w-9 shrink-0 items-center justify-center border-2 border-[#1A1C19] bg-[#E2FA96] active:translate-y-[1px]"
                aria-label="Sesli koç görüşmesi başlat"
              >
                <Phone className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* En altta 3D ızgaraya paralel 3 yamuk (trapezoid) tuş */}
        <div className="relative z-10 grid grid-cols-3 gap-2 px-3 pb-4 pt-3">
          <button
            type="button"
            onClick={() => onNavigate('plan')}
            className="group relative h-16 transition-transform active:translate-y-[2px]"
            style={{
              clipPath: 'polygon(14% 0%, 100% 0%, 88% 100%, 0% 100%)',
              background: '#1A1C19',
              padding: '2.5px',
            }}
          >
            <span
              className="flex h-full w-full items-center justify-center bg-white font-pixel text-lg font-bold tracking-wider group-hover:bg-[#F0F0EC]"
              style={{ clipPath: 'polygon(14% 0%, 100% 0%, 88% 100%, 0% 100%)' }}
            >
              PLAN
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('adventure')}
            className="group relative h-16 transition-transform active:translate-y-[2px]"
            style={{
              clipPath: 'polygon(8% 0%, 92% 0%, 100% 100%, 0% 100%)',
              background: '#1A1C19',
              padding: '2.5px',
            }}
          >
            <span
              className="flex h-full w-full items-center justify-center bg-[#E2FA96] font-pixel text-lg font-bold tracking-wider group-hover:bg-[#d4f574]"
              style={{ clipPath: 'polygon(8% 0%, 92% 0%, 100% 100%, 0% 100%)' }}
            >
              SERÜVEN
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="group relative h-16 transition-transform active:translate-y-[2px]"
            style={{
              clipPath: 'polygon(0% 0%, 86% 0%, 100% 100%, 12% 100%)',
              background: '#1A1C19',
              padding: '2.5px',
            }}
          >
            <span
              className="flex h-full w-full items-center justify-center bg-white font-pixel text-lg font-bold tracking-wider group-hover:bg-[#F0F0EC]"
              style={{ clipPath: 'polygon(0% 0%, 86% 0%, 100% 100%, 12% 100%)' }}
            >
              AYARLAR
            </span>
          </button>
        </div>
      </div>

      {/* Kendi Bilgilerinle Başla / Profil Onboarding Dialog */}
      <dialog
        ref={onboardRef}
        aria-labelledby="onboard-title"
        onCancel={(e) => {
          e.preventDefault();
          setOnboardOpen(false);
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-[380px] border-2 border-[#1A1C19] bg-[#FAFBF8] p-0 text-[#1A1C19] shadow-[5px_5px_0px_#1A1C19]"
      >
        <div className="flex items-center justify-between border-b-2 border-[#1A1C19] bg-[#E2FA96] px-3 py-2.5">
          <h1 id="onboard-title" className="font-pixel text-lg font-bold flex items-center gap-1.5">
            <Sparkles className="h-4 w-4" />
            KENDİ BİLGİLERİNLE BAŞLA
          </h1>
          <button
            type="button"
            onClick={() => setOnboardOpen(false)}
            className="flex h-7 w-7 items-center justify-center border-2 border-[#1A1C19] bg-white"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            startFreshProfile(nameInput, schoolInput, Number(scoreInput) || 460);
            setOnboardOpen(false);
          }}
          className="p-4 space-y-3"
        >
          <p className="text-[11px] text-[#8A8F86]">
            Demo verileri temizlenir ve 6 LGS dersi için sadece MEB kitapların hazır gelir.
          </p>
          <label className="block">
            <span className="text-[11px] font-bold">ADIN</span>
            <input
              type="text"
              required
              autoFocus
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="mt-1 w-full border-2 border-[#1A1C19] bg-white px-2.5 py-2 text-xs"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-bold">HEDEF LİSE</span>
            <input
              type="text"
              required
              value={schoolInput}
              onChange={(e) => setSchoolInput(e.target.value)}
              className="mt-1 w-full border-2 border-[#1A1C19] bg-white px-2.5 py-2 text-xs"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-bold">HEDEF PUAN (MAX 500)</span>
            <input
              type="number"
              min={200}
              max={500}
              value={scoreInput}
              onChange={(e) => setScoreInput(e.target.value)}
              className="mt-1 w-full border-2 border-[#1A1C19] bg-white px-2.5 py-2 text-xs"
            />
          </label>
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setOnboardOpen(false)}
              className="brutal-btn flex-1 bg-white py-2 text-xs font-bold"
            >
              VAZGEÇ
            </button>
            <button
              type="submit"
              className="brutal-btn flex-1 bg-[#1A1C19] py-2 text-xs font-bold text-[#E2FA96]"
            >
              SIFIRDAN BAŞLA
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
