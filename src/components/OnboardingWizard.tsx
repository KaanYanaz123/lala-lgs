import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Sparkles } from 'lucide-react';
import { useApp, makeId } from '../context/AppContext';
import { getNextLgsExamDate, LGS_SUBJECTS } from '../data/lgsCurriculum';
import type { LgsSubject, RoutineBlock } from '../types/lala';
import { PixelHalfSun, PixelLala } from './PixelLala';

interface OnboardingWizardProps {
  onDone: () => void;
}

const DAY_LABELS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

export function OnboardingWizard({ onDone }: OnboardingWizardProps) {
  const app = useApp();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Adım 1: Ad & Hedef
  const [name, setName] = useState('');
  const [targetSchool, setTargetSchool] = useState('Fen Lisesi');
  const [targetScore, setTargetScore] = useState('465');
  const [examDate, setExamDate] = useState(getNextLgsExamDate());

  // Adım 2: Okul / Kurs Rutini
  const [schoolStart, setSchoolStart] = useState('08:30');
  const [schoolEnd, setSchoolEnd] = useState('15:10');
  const [hasCourse, setHasCourse] = useState(true);
  const [courseDays, setCourseDays] = useState<number[]>([1, 3, 5, 6]);
  const [courseStart, setCourseStart] = useState('16:30');
  const [courseEnd, setCourseEnd] = useState('19:15');

  // Adım 3: Ana Kaynaklar + MEB
  const [primaryBooks, setPrimaryBooks] = useState<Partial<Record<LgsSubject, string>>>({
    Türkçe: '',
    Matematik: '',
    'Fen Bilimleri': '',
  });
  const [mebEnabled, setMebEnabled] = useState(true);

  const handleFinish = () => {
    const routine: RoutineBlock[] = [];
    if (schoolStart < schoolEnd) {
      routine.push({
        id: makeId('rt'),
        title: 'OKUL',
        type: 'okul',
        days: [1, 2, 3, 4, 5],
        startTime: schoolStart,
        endTime: schoolEnd,
      });
    }
    if (hasCourse && courseDays.length > 0 && courseStart < courseEnd) {
      routine.push({
        id: makeId('rt'),
        title: 'DERSHANE / KURS',
        type: 'dershane',
        days: courseDays,
        startTime: courseStart,
        endTime: courseEnd,
      });
    }
    app.completeOnboarding({
      name: name.trim() || 'Öğrenci',
      targetSchool: targetSchool.trim() || 'Fen Lisesi',
      targetScore: Number(targetScore) || 465,
      examDate,
      routine,
      primaryBooks,
      mebEnabled,
    });
    onDone();
  };

  return (
    <div className="flex min-h-dvh flex-col justify-between bg-[#FAFBF8] px-4 pb-6 text-[#1A1C19]">
      <div>
        <PixelHalfSun />

        <div className="mt-1 flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold text-[#8A8F86]">LGS 8. SINIF KURULUM</p>
            <h1 className="font-pixel text-2xl font-bold leading-tight">
              LALA&apos;YA HOŞ GELDİN
            </h1>
          </div>
          <PixelLala mood="happy" size={56} showShadow={false} />
        </div>

        {/* 3 Adım göstergesi */}
        <div className="mt-4 grid grid-cols-3 gap-1.5">
          {[
            { n: 1, label: '1. HEDEF' },
            { n: 2, label: '2. RUTİN' },
            { n: 3, label: '3. KAYNAK' },
          ].map((s) => (
            <div
              key={s.n}
              className={`border-2 border-[#1A1C19] py-1.5 text-center text-[10px] font-bold ${
                step === s.n
                  ? 'bg-[#E2FA96] shadow-[2px_2px_0px_#1A1C19]'
                  : step > s.n
                    ? 'bg-[#1A1C19] text-[#E2FA96]'
                    : 'bg-white text-[#8A8F86]'
              }`}
            >
              {s.label}
            </div>
          ))}
        </div>

        {/* Adım İçerikleri */}
        <div className="mt-4 brutal-card bg-white p-4 space-y-3">
          {step === 1 && (
            <>
              <p className="text-xs font-bold">Sana nasıl sesleneyim ve hedefin ne?</p>
              <label className="block">
                <span className="text-[10px] font-bold">ADIN</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="örn: Deniz"
                  className="mt-1 w-full border-2 border-[#1A1C19] bg-[#FAFBF8] px-2.5 py-2 text-xs"
                />
              </label>
              <label className="block">
                <span className="text-[10px] font-bold">HEDEF LİSE</span>
                <input
                  type="text"
                  value={targetSchool}
                  onChange={(e) => setTargetSchool(e.target.value)}
                  placeholder="örn: İstanbul Erkek Lisesi"
                  className="mt-1 w-full border-2 border-[#1A1C19] bg-[#FAFBF8] px-2.5 py-2 text-xs"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[10px] font-bold">HEDEF PUAN (MAX 500)</span>
                  <input
                    type="number"
                    min={200}
                    max={500}
                    value={targetScore}
                    onChange={(e) => setTargetScore(e.target.value)}
                    className="mt-1 w-full border-2 border-[#1A1C19] bg-[#FAFBF8] px-2 py-2 text-xs"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] font-bold">LGS TARİHİ</span>
                  <input
                    type="date"
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    className="mt-1 w-full border-2 border-[#1A1C19] bg-[#FAFBF8] px-2 py-2 text-xs"
                  />
                </label>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <p className="text-xs font-bold">Okul ve dershane saatlerini bilelim ki çakışma olmasın:</p>
              <div className="border-2 border-[#1A1C19] bg-[#FAFBF8] p-2.5 space-y-2">
                <p className="text-[10px] font-bold">OKUL (HAFTA İÇİ)</p>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[9px] text-[#8A8F86]">Başlangıç</span>
                    <input
                      type="time"
                      value={schoolStart}
                      onChange={(e) => setSchoolStart(e.target.value)}
                      className="w-full border-2 border-[#1A1C19] bg-white px-2 py-1 text-xs"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[9px] text-[#8A8F86]">Bitiş</span>
                    <input
                      type="time"
                      value={schoolEnd}
                      onChange={(e) => setSchoolEnd(e.target.value)}
                      className="w-full border-2 border-[#1A1C19] bg-white px-2 py-1 text-xs"
                    />
                  </label>
                </div>
              </div>

              <div className="border-2 border-[#1A1C19] bg-[#FAFBF8] p-2.5 space-y-2">
                <label className="flex items-center justify-between text-[10px] font-bold cursor-pointer">
                  <span>DERSHANE / KURS VAR MI?</span>
                  <input
                    type="checkbox"
                    checked={hasCourse}
                    onChange={(e) => setHasCourse(e.target.checked)}
                    className="h-4 w-4 accent-[#1A1C19]"
                  />
                </label>
                {hasCourse && (
                  <>
                    <div className="flex flex-wrap gap-1">
                      {DAY_LABELS.map((lbl, idx) => {
                        const d = idx + 1;
                        const active = courseDays.includes(d);
                        return (
                          <button
                            key={lbl}
                            type="button"
                            onClick={() =>
                              setCourseDays((prev) =>
                                prev.includes(d)
                                  ? prev.filter((x) => x !== d)
                                  : [...prev, d].sort(),
                              )
                            }
                            className={`border border-[#1A1C19] px-2 py-0.5 text-[10px] font-bold ${
                              active ? 'bg-[#E2FA96]' : 'bg-white'
                            }`}
                          >
                            {lbl}
                          </button>
                        );
                      })}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="time"
                        value={courseStart}
                        onChange={(e) => setCourseStart(e.target.value)}
                        aria-label="Kurs başlangıç"
                        className="w-full border-2 border-[#1A1C19] bg-white px-2 py-1 text-xs"
                      />
                      <input
                        type="time"
                        value={courseEnd}
                        onChange={(e) => setCourseEnd(e.target.value)}
                        aria-label="Kurs bitiş"
                        className="w-full border-2 border-[#1A1C19] bg-white px-2 py-1 text-xs"
                      />
                    </div>
                  </>
                )}
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <p className="text-xs font-bold">
                Elindeki ana soru bankalarını yaz (isteğe bağlı — sonra Ayarlar&apos;dan yedek ekleyebilirsin):
              </p>
              <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
                {LGS_SUBJECTS.map((sub) => (
                  <label key={sub} className="block">
                    <span className="text-[10px] font-bold">{sub}</span>
                    <input
                      type="text"
                      value={primaryBooks[sub] ?? ''}
                      onChange={(e) =>
                        setPrimaryBooks((prev) => ({ ...prev, [sub]: e.target.value }))
                      }
                      placeholder={`örn: ${sub} Ana Soru Bankası`}
                      className="mt-0.5 w-full border-2 border-[#1A1C19] bg-[#FAFBF8] px-2 py-1.5 text-xs"
                    />
                  </label>
                ))}
              </div>
              <label className="flex items-center gap-2 border-2 border-[#1A1C19] bg-[#E2FA96]/60 px-2.5 py-2 text-[11px] font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={mebEnabled}
                  onChange={(e) => setMebEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#1A1C19]"
                />
                MEB Ders, Çalışma ve Örnek Sorular kitaplarını programa dahil et
              </label>
            </>
          )}

          {/* İleri / Geri */}
          <div className="flex gap-2 pt-2">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                className="brutal-btn flex items-center justify-center gap-1 bg-white px-3 py-2.5 text-xs font-bold"
              >
                <ArrowLeft className="h-4 w-4" />
                GERİ
              </button>
            )}
            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                className="brutal-btn flex-1 flex items-center justify-center gap-1.5 bg-[#1A1C19] py-2.5 text-xs font-bold text-[#E2FA96]"
              >
                DEVAM ET
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="brutal-btn flex-1 flex items-center justify-center gap-1.5 bg-[#1A1C19] py-2.5 text-xs font-bold text-[#E2FA96]"
              >
                <Check className="h-4 w-4" />
                KURULUMU TAMAMLA
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tek tık Demo ile Hemen İncele */}
      <div className="mt-5 space-y-2 text-center">
        <button
          type="button"
          onClick={() => {
            app.useDemoProfile();
            onDone();
          }}
          className="brutal-btn w-full flex items-center justify-center gap-1.5 bg-[#E2FA96] py-3 text-xs font-bold"
        >
          <Sparkles className="h-4 w-4" />
          DEMO PROFİLLE HEMEN İNCELE
        </button>
        <p className="text-[10px] text-[#8A8F86]">
          Demo profil 8. sınıf LGS görevleri, kaynakları ve 2 örnek deneme ile hazır gelir.
        </p>
      </div>
    </div>
  );
}
