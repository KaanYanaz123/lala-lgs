import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CheckSquare,
  FileBarChart2,
  Phone,
  Sparkles,
  Square,
  UserCog,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatTimeDot, toLocalISODate } from '../data/lgsCurriculum';
import type { PageRoute } from '../types/lala';
import { PixelHalfSun, PixelLala } from '../components/PixelLala';

interface HomeViewProps {
  onNavigate: (route: PageRoute) => void;
  onOpenVoice: () => void;
  onOpenWizard: () => void;
}

export function HomeView({ onNavigate, onOpenVoice, onOpenWizard }: HomeViewProps) {
  const { state, lalaMood, toggleFirstStep, updateProfile } = useApp();
  const [stepsExpanded, setStepsExpanded] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDialogElement>(null);

  const [nameInput, setNameInput] = useState(state.profile.name);
  const [schoolInput, setSchoolInput] = useState(state.profile.targetSchool);
  const [scoreInput, setScoreInput] = useState(String(state.profile.targetScore));
  const [dateInput, setDateInput] = useState(state.profile.examDate);

  useEffect(() => {
    const dlg = profileRef.current;
    if (!dlg) return;
    if (profileOpen && !dlg.open) dlg.showModal();
    else if (!profileOpen && dlg.open) dlg.close();
  }, [profileOpen]);

  const today = toLocalISODate();
  const todayTasks = state.tasks
    .filter((t) => t.date === today)
    .sort((a, b) => a.time.localeCompare(b.time));
  const nextTask = todayTasks.find((t) => !t.completed);

  const activeFirstStep = state.firstSteps.find((fs) => !fs.completed) ?? state.firstSteps[0];
  const remainingSteps = state.firstSteps.filter((fs) => !fs.completed).length;

  return (
    <div className="flex min-h-dvh flex-col justify-between bg-[#FAFBF8] text-[#1A1C19] overflow-x-hidden">
      {/* Üst bölüm */}
      <div className="px-4 pb-2">
        <div className="animate-sun-pulse">
          <PixelHalfSun />
        </div>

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
              setDateInput(state.profile.examDate);
              setProfileOpen(true);
            }}
            className="mt-1 shrink-0 border-2 border-[#1A1C19] bg-white px-2 py-1 text-[10px] font-bold transition-colors hover:bg-[#E2FA96]"
            title="Profilini düzenle"
          >
            PROFİL
          </button>
        </div>

        {/* İlk adım başlık satırı */}
        <div className="mt-5 flex items-center justify-between text-[11px] font-bold tracking-wide">
          <span className="text-[#8A8F86]">
            {remainingSteps === 0 ? 'İLK ADIMLAR TAMAM:' : 'İLK ADIMIN:'}
          </span>
          <button
            type="button"
            onClick={() => setStepsExpanded((v) => !v)}
            className="underline decoration-2 underline-offset-2 transition-colors hover:bg-[#E2FA96] px-1"
          >
            {stepsExpanded
              ? 'LİSTEYİ GİZLE'
              : remainingSteps === 0
                ? `${state.firstSteps.length} / ${state.firstSteps.length} TAMAM`
                : `${remainingSteps} ADIMIN HEPSİ`}
          </button>
        </div>

        {stepsExpanded && (
          <div className="mt-2 brutal-card animate-panel-in bg-white p-2.5 space-y-2">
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
                    <CheckSquare className="h-4 w-4 text-[#1A1C19] animate-check-pop" />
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

        {/* Lime Yeşil Kart — firstSteps ile dinamik senkron */}
        {!stepsExpanded && activeFirstStep && (
          <div
            className="mt-2.5 brutal-card-lg brutal-card-hover animate-card-in bg-[#E2FA96] p-3.5 flex items-center gap-3"
            style={{ animationDelay: '30ms' }}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center border-2 border-[#1A1C19] bg-white">
              <FileBarChart2 className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold leading-snug">
                {remainingSteps === 0 ? 'Tüm başlangıç adımları tamam' : activeFirstStep.title}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-[#1A1C19]/80">
                {remainingSteps === 0
                  ? 'İstersen yeni bir deneme ekle ya da haftalık programını güncelle.'
                  : activeFirstStep.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onNavigate(remainingSteps === 0 ? 'plan' : activeFirstStep.targetRoute)
              }
              className="brutal-btn flex h-10 w-10 shrink-0 items-center justify-center bg-white"
              aria-label="Adıma git"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        )}

        {/* Beyaz Kart — Sıradaki Gündemin */}
        <div
          className="mt-3 brutal-card brutal-card-hover animate-card-in bg-white p-3.5 flex items-center gap-3"
          style={{ animationDelay: '90ms' }}
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center border-2 border-[#1A1C19] bg-[#F0F0EC]">
            <CalendarDays className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold tracking-wide text-[#8A8F86]">
              SIRADAKİ GÜNDEMİN:
            </p>
            <p className="mt-0.5 truncate text-xs font-bold">
              {todayTasks.length === 0
                ? "Bugün için plan yok — Lala'ya oluşturt"
                : nextTask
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
      <div className="relative mt-2 flex-1 min-h-[300px] flex flex-col justify-end overflow-hidden bg-white">
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 430 340"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <rect x="0" y="0" width="430" height="106" fill="#FAFBF8" />
          <line x1="0" y1="106" x2="430" y2="106" stroke="#1A1C19" strokeWidth="1.5" />
          {[116, 130, 149, 173, 204, 244, 294, 338].map((y) => (
            <line key={y} x1="0" y1={y} x2="430" y2={y} stroke="#C9CEC4" strokeWidth="1" />
          ))}
          {[-260, -160, -70, 20, 105, 195, 290, 390, 490, 600, 710].map((bx) => (
            <line key={bx} x1="215" y1="106" x2={bx} y2="340" stroke="#C9CEC4" strokeWidth="1" />
          ))}
        </svg>

        <div className="relative z-10 flex flex-col items-center px-4 pb-3 pt-4">
          <div className="animate-lala-float">
            <PixelLala mood={lalaMood} size={96} />
          </div>

          <div className="relative mt-2 w-full max-w-[330px] transition-transform duration-150 hover:-translate-y-0.5">
            <div
              className="absolute inset-x-0 -bottom-2 h-full border-2 border-[#1A1C19] bg-[#D6DEC8]"
              style={{ transform: 'translate(4px, 0px)' }}
              aria-hidden="true"
            />
            <div className="relative flex items-center border-2 border-[#1A1C19] bg-white px-3 py-2.5">
              <button
                type="button"
                onClick={() => onNavigate('chat')}
                className="flex-1 text-left text-sm font-medium text-[#8A8F86] transition-colors hover:text-[#1A1C19]"
              >
                Lala&apos;ya yaz...
              </button>
              <button
                type="button"
                onClick={onOpenVoice}
                className="ml-2 flex h-9 w-9 shrink-0 items-center justify-center border-2 border-[#1A1C19] bg-[#E2FA96] transition-transform hover:-translate-y-[1px] active:translate-y-[1px]"
                aria-label="Sesli koç görüşmesi başlat"
              >
                <Phone className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-2 px-3 pt-3 safe-pb">
          <button
            type="button"
            onClick={() => onNavigate('plan')}
            className="trapezoid-btn group relative h-16"
            style={{
              clipPath: 'polygon(14% 0%, 100% 0%, 88% 100%, 0% 100%)',
              background: '#1A1C19',
              padding: '2.5px',
            }}
          >
            <span
              className="flex h-full w-full items-center justify-center bg-white font-pixel text-lg font-bold tracking-wider transition-colors group-hover:bg-[#F0F0EC]"
              style={{ clipPath: 'polygon(14% 0%, 100% 0%, 88% 100%, 0% 100%)' }}
            >
              PLAN
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('adventure')}
            className="trapezoid-btn group relative h-16"
            style={{
              clipPath: 'polygon(8% 0%, 92% 0%, 100% 100%, 0% 100%)',
              background: '#1A1C19',
              padding: '2.5px',
            }}
          >
            <span
              className="flex h-full w-full items-center justify-center bg-[#E2FA96] font-pixel text-lg font-bold tracking-wider transition-colors group-hover:bg-[#d4f574]"
              style={{ clipPath: 'polygon(8% 0%, 92% 0%, 100% 100%, 0% 100%)' }}
            >
              SERÜVEN
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="trapezoid-btn group relative h-16"
            style={{
              clipPath: 'polygon(0% 0%, 86% 0%, 100% 100%, 12% 100%)',
              background: '#1A1C19',
              padding: '2.5px',
            }}
          >
            <span
              className="flex h-full w-full items-center justify-center bg-white font-pixel text-lg font-bold tracking-wider transition-colors group-hover:bg-[#F0F0EC]"
              style={{ clipPath: 'polygon(0% 0%, 86% 0%, 100% 100%, 12% 100%)' }}
            >
              AYARLAR
            </span>
          </button>
        </div>
      </div>

      {/* Veriyi silmeyen Profil Düzenleme Dialog'u */}
      <dialog
        ref={profileRef}
        aria-labelledby="profile-modal-title"
        onCancel={(e) => {
          e.preventDefault();
          setProfileOpen(false);
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-[380px] border-2 border-[#1A1C19] bg-[#FAFBF8] p-0 text-[#1A1C19] shadow-[5px_5px_0px_#1A1C19]"
      >
        <div className="flex items-center justify-between border-b-2 border-[#1A1C19] bg-[#E2FA96] px-3 py-2.5">
          <h2 id="profile-modal-title" className="font-pixel text-lg font-bold flex items-center gap-1.5">
            <UserCog className="h-4 w-4" />
            PROFİLİNİ DÜZENLE
          </h2>
          <button
            type="button"
            onClick={() => setProfileOpen(false)}
            className="flex h-7 w-7 items-center justify-center border-2 border-[#1A1C19] bg-white"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateProfile({
              name: nameInput.trim() || state.profile.name,
              targetSchool: schoolInput.trim() || state.profile.targetSchool,
              targetScore: Math.min(500, Math.max(200, Number(scoreInput) || 460)),
              examDate: dateInput || state.profile.examDate,
            });
            setProfileOpen(false);
          }}
          className="p-4 space-y-3"
        >
          <p className="text-[11px] text-[#8A8F86]">
            Mevcut görevlerin, kaynakların ve denemelerin korunur.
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
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-[11px] font-bold">HEDEF PUAN</span>
              <input
                type="number"
                min={200}
                max={500}
                value={scoreInput}
                onChange={(e) => setScoreInput(e.target.value)}
                className="mt-1 w-full border-2 border-[#1A1C19] bg-white px-2.5 py-2 text-xs"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-bold">LGS TARİHİ</span>
              <input
                type="date"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="mt-1 w-full border-2 border-[#1A1C19] bg-white px-2 py-2 text-xs"
              />
            </label>
          </div>
          <button
            type="submit"
            className="brutal-btn w-full bg-[#1A1C19] py-2.5 text-xs font-bold text-[#E2FA96]"
          >
            DEĞİŞİKLİKLERİ KAYDET
          </button>
          <button
            type="button"
            onClick={() => {
              setProfileOpen(false);
              onOpenWizard();
            }}
            className="flex w-full items-center justify-center gap-1.5 border-2 border-dashed border-[#1A1C19] bg-white py-2 text-[10px] font-bold hover:bg-[#E2FA96]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            3 ADIMLI KURULUM SİHİRBAZINI BAŞLAT
          </button>
        </form>
      </dialog>
    </div>
  );
}
