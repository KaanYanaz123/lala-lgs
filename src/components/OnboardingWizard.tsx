import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Sparkles } from 'lucide-react';
import { useApp, makeId } from '../context/AppContext';
import { getNextLgsExamDate, LGS_SUBJECTS } from '../data/lgsCurriculum';
import type { DayTimeSlot, LgsSubject, RoutineBlock } from '../types/lala';
import { PixelHalfSun, PixelLala } from './PixelLala';

interface OnboardingWizardProps {
  onDone: () => void;
}

const DAY_LABELS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

function PerDayTimePicker(props: {
  days: number[];
  dayTimes: Record<number, DayTimeSlot>;
  defaultSlot: DayTimeSlot;
  onToggleDay: (day: number) => void;
  onChangeTime: (day: number, field: 'startTime' | 'endTime', val: string) => void;
}) {
  const { days, dayTimes, defaultSlot, onToggleDay, onChangeTime } = props;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1">
        {DAY_LABELS.map((lbl, idx) => {
          const d = idx + 1;
          const active = days.includes(d);
          return (
            <button
              key={lbl}
              type="button"
              onClick={() => onToggleDay(d)}
              className={`border border-[#1A1C19] px-1.5 py-0.5 text-[10px] font-bold ${
                active ? 'bg-[#E2FA96]' : 'bg-white'
              }`}
            >
              {lbl}
            </button>
          );
        })}
      </div>
      {days.length > 0 && (
        <div className="space-y-1">
          {days.map((d) => {
            const slot = dayTimes[d] ?? defaultSlot;
            return (
              <div key={d} className="grid grid-cols-[40px_1fr_auto_1fr] items-center gap-1">
                <span className="border border-[#1A1C19] bg-white py-0.5 text-center text-[9px] font-bold">
                  {DAY_LABELS[d - 1]}
                </span>
                <input
                  type="time"
                  value={slot.startTime}
                  onChange={(e) => onChangeTime(d, 'startTime', e.target.value)}
                  aria-label={`${DAY_LABELS[d - 1]} başlangıç`}
                  className="border border-[#1A1C19] bg-white px-1 py-0.5 text-[10px] tabular-nums"
                />
                <span className="text-[10px]">–</span>
                <input
                  type="time"
                  value={slot.endTime}
                  onChange={(e) => onChangeTime(d, 'endTime', e.target.value)}
                  aria-label={`${DAY_LABELS[d - 1]} bitiş`}
                  className="border border-[#1A1C19] bg-white px-1 py-0.5 text-[10px] tabular-nums"
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function OnboardingWizard({ onDone }: OnboardingWizardProps) {
  const app = useApp();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Adım 1: Ad & Hedef
  const [name, setName] = useState('');
  const [targetSchool, setTargetSchool] = useState('Fen Lisesi');
  const [targetScore, setTargetScore] = useState('465');
  const [examDate, setExamDate] = useState(getNextLgsExamDate());

  // Adım 2: Okul / Kurs / Özel Ders / Deneme (her gün ayrı saatli)
  const [schoolStart, setSchoolStart] = useState('08:30');
  const [schoolEnd, setSchoolEnd] = useState('15:10');

  const [hasCourse, setHasCourse] = useState(true);
  const [courseDays, setCourseDays] = useState<number[]>([1, 3, 5]);
  const [courseTimes, setCourseTimes] = useState<Record<number, DayTimeSlot>>({
    1: { startTime: '16:00', endTime: '19:00' },
    3: { startTime: '16:30', endTime: '19:15' },
    5: { startTime: '16:30', endTime: '19:15' },
  });

  const [hasPrivate, setHasPrivate] = useState(false);
  const [privateDays, setPrivateDays] = useState<number[]>([2]);
  const [privateTimes, setPrivateTimes] = useState<Record<number, DayTimeSlot>>({
    2: { startTime: '17:00', endTime: '18:30' },
  });

  const [hasExamDay, setHasExamDay] = useState(true);
  const [examDays, setExamDays] = useState<number[]>([6]);
  const [examTimes, setExamTimes] = useState<Record<number, DayTimeSlot>>({
    6: { startTime: '09:30', endTime: '12:15' },
  });

  // Adım 3: Ana Kaynaklar + MEB
  const [primaryBooks, setPrimaryBooks] = useState<Partial<Record<LgsSubject, string>>>({
    Türkçe: '',
    Matematik: '',
    'Fen Bilimleri': '',
  });
  const [mebEnabled, setMebEnabled] = useState(true);

  const toggleDayIn = (
    day: number,
    setDays: React.Dispatch<React.SetStateAction<number[]>>,
    setTimes: React.Dispatch<React.SetStateAction<Record<number, DayTimeSlot>>>,
    defaultSlot: DayTimeSlot,
  ) => {
    setDays((prev) => {
      if (prev.includes(day)) return prev.filter((x) => x !== day);
      const next = [...prev, day].sort((a, b) => a - b);
      setTimes((prevMap) =>
        prevMap[day] ? prevMap : { ...prevMap, [day]: { ...defaultSlot } },
      );
      return next;
    });
  };

  const buildPerDayBlock = (
    title: string,
    type: RoutineBlock['type'],
    days: number[],
    times: Record<number, DayTimeSlot>,
    defaultSlot: DayTimeSlot,
  ): RoutineBlock | null => {
    if (days.length === 0) return null;
    const validDays: number[] = [];
    const dayTimes: Partial<Record<number, DayTimeSlot>> = {};
    for (const d of [...days].sort((a, b) => a - b)) {
      const slot = times[d] ?? defaultSlot;
      if (slot.startTime < slot.endTime) {
        validDays.push(d);
        dayTimes[d] = { ...slot };
      }
    }
    if (validDays.length === 0) return null;
    const first = dayTimes[validDays[0]] ?? defaultSlot;
    return {
      id: makeId('rt'),
      title,
      type,
      days: validDays,
      startTime: first.startTime,
      endTime: first.endTime,
      dayTimes,
    };
  };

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
    if (hasCourse) {
      const blk = buildPerDayBlock('DERSHANE / KURS', 'dershane', courseDays, courseTimes, {
        startTime: '16:30',
        endTime: '19:15',
      });
      if (blk) routine.push(blk);
    }
    if (hasPrivate) {
      const blk = buildPerDayBlock('ÖZEL DERS', 'ozel_ders', privateDays, privateTimes, {
        startTime: '16:00',
        endTime: '19:00',
      });
      if (blk) routine.push(blk);
    }
    if (hasExamDay) {
      const blk = buildPerDayBlock('LGS DENEME SINAVI', 'deneme', examDays, examTimes, {
        startTime: '09:30',
        endTime: '12:15',
      });
      if (blk) routine.push(blk);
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

        <div key={step} className="mt-4 brutal-card animate-panel-in bg-white p-4 space-y-3">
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
            <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
              <p className="text-xs font-bold">
                Okul, dershane, özel ders ve deneme saatlerini gün gün ayarla:
              </p>

              <div className="border-2 border-[#1A1C19] bg-[#FAFBF8] p-2.5 space-y-1.5">
                <p className="text-[10px] font-bold">OKUL (HAFTA İÇİ)</p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="time"
                    value={schoolStart}
                    onChange={(e) => setSchoolStart(e.target.value)}
                    aria-label="Okul başlangıç"
                    className="w-full border border-[#1A1C19] bg-white px-2 py-1 text-xs"
                  />
                  <input
                    type="time"
                    value={schoolEnd}
                    onChange={(e) => setSchoolEnd(e.target.value)}
                    aria-label="Okul bitiş"
                    className="w-full border border-[#1A1C19] bg-white px-2 py-1 text-xs"
                  />
                </div>
              </div>

              <div className="border-2 border-[#1A1C19] bg-[#FAFBF8] p-2.5 space-y-2">
                <label className="flex items-center justify-between text-[10px] font-bold cursor-pointer">
                  <span>DERSHANE / KURS (HER GÜN AYRI SAAT)</span>
                  <input
                    type="checkbox"
                    checked={hasCourse}
                    onChange={(e) => setHasCourse(e.target.checked)}
                    className="h-4 w-4 accent-[#1A1C19]"
                  />
                </label>
                {hasCourse && (
                  <PerDayTimePicker
                    days={courseDays}
                    dayTimes={courseTimes}
                    defaultSlot={{ startTime: '16:30', endTime: '19:15' }}
                    onToggleDay={(d) =>
                      toggleDayIn(d, setCourseDays, setCourseTimes, {
                        startTime: '16:30',
                        endTime: '19:15',
                      })
                    }
                    onChangeTime={(d, field, val) =>
                      setCourseTimes((prev) => ({
                        ...prev,
                        [d]: { ...(prev[d] ?? { startTime: '16:30', endTime: '19:15' }), [field]: val },
                      }))
                    }
                  />
                )}
              </div>

              <div className="border-2 border-[#1A1C19] bg-[#FAFBF8] p-2.5 space-y-2">
                <label className="flex items-center justify-between text-[10px] font-bold cursor-pointer">
                  <span>ÖZEL DERS (HER GÜN AYRI SAAT)</span>
                  <input
                    type="checkbox"
                    checked={hasPrivate}
                    onChange={(e) => setHasPrivate(e.target.checked)}
                    className="h-4 w-4 accent-[#1A1C19]"
                  />
                </label>
                {hasPrivate && (
                  <PerDayTimePicker
                    days={privateDays}
                    dayTimes={privateTimes}
                    defaultSlot={{ startTime: '16:00', endTime: '19:00' }}
                    onToggleDay={(d) =>
                      toggleDayIn(d, setPrivateDays, setPrivateTimes, {
                        startTime: '16:00',
                        endTime: '19:00',
                      })
                    }
                    onChangeTime={(d, field, val) =>
                      setPrivateTimes((prev) => ({
                        ...prev,
                        [d]: { ...(prev[d] ?? { startTime: '16:00', endTime: '19:00' }), [field]: val },
                      }))
                    }
                  />
                )}
              </div>

              <div className="border-2 border-[#1A1C19] bg-[#E2FA96]/35 p-2.5 space-y-2">
                <label className="flex items-center justify-between text-[10px] font-bold cursor-pointer">
                  <span>DENEME SINAVI GÜNLERİ</span>
                  <input
                    type="checkbox"
                    checked={hasExamDay}
                    onChange={(e) => setHasExamDay(e.target.checked)}
                    className="h-4 w-4 accent-[#1A1C19]"
                  />
                </label>
                {hasExamDay && (
                  <PerDayTimePicker
                    days={examDays}
                    dayTimes={examTimes}
                    defaultSlot={{ startTime: '09:30', endTime: '12:15' }}
                    onToggleDay={(d) =>
                      toggleDayIn(d, setExamDays, setExamTimes, {
                        startTime: '09:30',
                        endTime: '12:15',
                      })
                    }
                    onChangeTime={(d, field, val) =>
                      setExamTimes((prev) => ({
                        ...prev,
                        [d]: { ...(prev[d] ?? { startTime: '09:30', endTime: '12:15' }), [field]: val },
                      }))
                    }
                  />
                )}
              </div>
            </div>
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
