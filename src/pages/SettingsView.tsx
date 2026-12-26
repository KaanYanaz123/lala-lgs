import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowLeft,
  ArrowUpCircle,
  BookOpen,
  Download,
  KeyRound,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatRoutineScheduleSummary,
  getRoutineTimeForDay,
  LGS_SUBJECT_SHORT,
  LGS_SUBJECTS,
  RESOURCE_CATEGORY_LABELS,
  ROUTINE_TYPE_LABELS,
  toLocalISODate,
} from '../data/lgsCurriculum';
import { testGeminiApiKey } from '../services/geminiService';
import type {
  DayTimeSlot,
  LgsSubject,
  PageRoute,
  ResourceCategory,
  ResourceStatus,
  RoutineBlock,
  RoutineType,
} from '../types/lala';

interface SettingsViewProps {
  onNavigate: (route: PageRoute) => void;
  onOpenWizard: () => void;
}

const DAY_LABELS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

export function SettingsView({ onNavigate, onOpenWizard }: SettingsViewProps) {
  const app = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const [keyInput, setKeyInput] = useState(app.state.apiKey);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [testing, setTesting] = useState(false);

  const [scoreDraft, setScoreDraft] = useState(String(app.state.profile.targetScore));

  const [selectedSubject, setSelectedSubject] = useState<LgsSubject | 'Genel'>('Matematik');
  const [newResName, setNewResName] = useState('');
  const [newResCat, setNewResCat] = useState<ResourceCategory>('yedek_kaynak');
  const [newResTotal, setNewResTotal] = useState('50');
  const [newResNote, setNewResNote] = useState('');

  // Rutin ekleme / düzenleme (her gün ayrı saat destekli)
  const [routineFilterDay, setRoutineFilterDay] = useState<number | 'all'>('all');
  const [editingRoutineId, setEditingRoutineId] = useState<string | null>(null);
  const [rtTitle, setRtTitle] = useState('');
  const [rtType, setRtType] = useState<RoutineType>('ozel_ders');
  const [rtDays, setRtDays] = useState<number[]>([1]);
  const [rtDayTimes, setRtDayTimes] = useState<Record<number, DayTimeSlot>>({
    1: { startTime: '16:00', endTime: '19:00' },
  });

  const [notice, setNotice] = useState('');

  useEffect(() => {
    setKeyInput(app.state.apiKey);
  }, [app.state.apiKey]);

  useEffect(() => {
    setScoreDraft(String(app.state.profile.targetScore));
  }, [app.state.profile.targetScore]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const showNotice = (msg: string) => {
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    setNotice(msg);
    noticeTimerRef.current = window.setTimeout(() => setNotice(''), 3000);
  };

  const subjectResources = app.state.resources.filter((r) => r.subject === selectedSubject);

  const handleTestKey = async () => {
    setTesting(true);
    setTestResult(null);
    const keyToTest = keyInput.trim() || app.effectiveApiKey;
    const res = await testGeminiApiKey(keyToTest);
    setTestResult(res);
    setTesting(false);
  };

  const handleDownloadBackup = () => {
    const json = app.exportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lala-lgs-yedek-${toLocalISODate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice('JSON yedek indirildi (güvenlik için API anahtarı hariç tutuldu).');
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = app.importJson(String(reader.result || ''));
      showNotice(res.ok ? 'Yedek geri yüklendi!' : res.error || 'İçe aktarılamadı.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const defaultSlotForType = (t: RoutineType): DayTimeSlot => {
    if (t === 'okul') return { startTime: '08:30', endTime: '15:10' };
    if (t === 'deneme') return { startTime: '09:30', endTime: '12:15' };
    if (t === 'ozel_ders') return { startTime: '16:00', endTime: '19:00' };
    return { startTime: '16:30', endTime: '19:15' };
  };

  const toggleRoutineDay = (dayNum: number) => {
    setRtDays((prev) => {
      if (prev.includes(dayNum)) {
        return prev.filter((d) => d !== dayNum);
      }
      const next = [...prev, dayNum].sort((a, b) => a - b);
      setRtDayTimes((prevMap) => {
        if (prevMap[dayNum]) return prevMap;
        const firstExisting = prev.length > 0 ? prevMap[prev[0]] : undefined;
        return {
          ...prevMap,
          [dayNum]: firstExisting ? { ...firstExisting } : defaultSlotForType(rtType),
        };
      });
      return next;
    });
  };

  const updateRoutineDayTime = (
    dayNum: number,
    field: 'startTime' | 'endTime',
    value: string,
  ) => {
    setRtDayTimes((prev) => ({
      ...prev,
      [dayNum]: {
        ...(prev[dayNum] ?? defaultSlotForType(rtType)),
        [field]: value,
      },
    }));
  };

  const applyFirstDayToAll = () => {
    if (rtDays.length < 2) return;
    const base = rtDayTimes[rtDays[0]] ?? defaultSlotForType(rtType);
    const next: Record<number, DayTimeSlot> = { ...rtDayTimes };
    for (const d of rtDays) {
      next[d] = { ...base };
    }
    setRtDayTimes(next);
    showNotice(`${DAY_LABELS[rtDays[0] - 1]} saati seçili tüm günlere uygulandı.`);
  };

  const startEditRoutine = (rt: RoutineBlock) => {
    setEditingRoutineId(rt.id);
    setRtTitle(rt.title);
    setRtType(rt.type);
    const sorted = [...rt.days].sort((a, b) => a - b);
    setRtDays(sorted);
    const map: Record<number, DayTimeSlot> = {};
    for (const d of sorted) {
      map[d] = { ...getRoutineTimeForDay(rt, d) };
    }
    setRtDayTimes(map);
  };

  const handleSaveRoutine = () => {
    if (!rtTitle.trim() || rtDays.length === 0) {
      showNotice('Başlık gir ve en az 1 gün seç.');
      return;
    }
    const dayTimes: Partial<Record<number, DayTimeSlot>> = {};
    for (const d of rtDays) {
      const slot = rtDayTimes[d] ?? defaultSlotForType(rtType);
      if (slot.startTime >= slot.endTime) {
        showNotice(`${DAY_LABELS[d - 1]} için bitiş saati başlangıçtan sonra olmalı.`);
        return;
      }
      dayTimes[d] = { startTime: slot.startTime, endTime: slot.endTime };
    }
    const firstSlot = dayTimes[rtDays[0]] ?? defaultSlotForType(rtType);
    const payload: Omit<RoutineBlock, 'id'> = {
      title: rtTitle.trim().toLocaleUpperCase('tr-TR'),
      type: rtType,
      days: [...rtDays].sort((a, b) => a - b),
      startTime: firstSlot.startTime,
      endTime: firstSlot.endTime,
      dayTimes,
    };
    if (editingRoutineId) {
      app.updateRoutineBlock(editingRoutineId, payload);
      setEditingRoutineId(null);
      showNotice('Rutin bloğu gün bazlı saatleriyle güncellendi.');
    } else {
      app.addRoutineBlock(payload);
      showNotice('Rutin bloğu gün bazlı saatleriyle eklendi.');
    }
    setRtTitle('');
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#FAFBF8] text-[#1A1C19] pb-10">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b-2 border-[#1A1C19] bg-[#FAFBF8] px-3 py-3">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="brutal-btn flex h-9 w-9 items-center justify-center bg-white"
          aria-label="Ana sayfaya dön"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="font-pixel text-2xl font-bold tracking-wide">AYARLAR</h1>
        <span className="border-2 border-[#1A1C19] bg-[#E2FA96] px-2 py-1 text-[9px] font-bold">
          LGS 8
        </span>
      </header>

      <main className="px-3 py-3 space-y-4">
        {notice && (
          <div className="brutal-card animate-toast-in bg-[#1A1C19] px-3 py-2 text-xs font-bold text-[#E2FA96]">
            {notice}
          </div>
        )}

        {/* Gemini API Anahtarı */}
        <section className="brutal-card bg-white p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-pixel text-base font-bold flex items-center gap-1.5">
              <KeyRound className="h-4 w-4" />
              GEMINI API ANAHTARI
            </h2>
            <span className="border border-[#1A1C19] bg-[#E2FA96] px-1.5 py-0.5 text-[9px] font-bold">
              {app.apiKeySource === 'local'
                ? 'KAYITLI'
                : app.apiKeySource === 'env'
                  ? 'ENV AKTİF'
                  : 'EKSİK'}
            </span>
          </div>
          <p className="text-[10px] text-[#8A8F86]">
            Anahtar yalnızca bu tarayıcıda <code>localStorage</code> içinde saklanır. Sınırsız mesaj, otomatik yedek model ve 20 sn zaman aşımı koruması aktiftir.
          </p>
          <input
            type="password"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            placeholder="AIza..."
            aria-label="Gemini API Anahtarı"
            className="w-full border-2 border-[#1A1C19] bg-[#FAFBF8] px-2.5 py-2 text-xs"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                app.setApiKey(keyInput);
                showNotice(
                  keyInput.trim()
                    ? 'API anahtarı tarayıcıya kaydedildi.'
                    : 'Kayıtlı yerel API anahtarı temizlendi.',
                );
              }}
              className="brutal-btn flex-1 bg-[#E2FA96] py-2 text-xs font-bold"
            >
              KAYDET
            </button>
            <button
              type="button"
              onClick={() => void handleTestKey()}
              disabled={testing}
              className="brutal-btn flex-1 bg-[#1A1C19] py-2 text-xs font-bold text-[#E2FA96] disabled:opacity-60"
            >
              {testing ? 'TEST EDİLİYOR...' : 'BAĞLANTIYI TEST ET'}
            </button>
          </div>
          {testResult && (
            <p
              className={`border-2 border-[#1A1C19] px-2.5 py-1.5 text-[11px] font-bold ${
                testResult.ok ? 'bg-[#E2FA96]' : 'bg-[#FEE2E2] text-[#991B1B]'
              }`}
            >
              {testResult.message}
            </p>
          )}
        </section>

        {/* Öğrenci Profili */}
        <section className="brutal-card bg-white p-3 space-y-2.5">
          <h2 className="font-pixel text-base font-bold">ÖĞRENCİ PROFİLİ</h2>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-[10px] font-bold">AD</span>
              <input
                type="text"
                value={app.state.profile.name}
                onChange={(e) => app.updateProfile({ name: e.target.value })}
                className="mt-1 w-full border-2 border-[#1A1C19] bg-[#FAFBF8] px-2 py-1.5 text-xs"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-bold">HEDEF PUAN (200–500)</span>
              <input
                type="number"
                min={200}
                max={500}
                value={scoreDraft}
                onChange={(e) => setScoreDraft(e.target.value)}
                onBlur={() => {
                  const clamped = Math.min(500, Math.max(200, Number(scoreDraft) || 460));
                  setScoreDraft(String(clamped));
                  app.updateProfile({ targetScore: clamped });
                }}
                className="mt-1 w-full border-2 border-[#1A1C19] bg-[#FAFBF8] px-2 py-1.5 text-xs"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-[10px] font-bold">HEDEF LİSE</span>
              <input
                type="text"
                value={app.state.profile.targetSchool}
                onChange={(e) => app.updateProfile({ targetSchool: e.target.value })}
                className="mt-1 w-full border-2 border-[#1A1C19] bg-[#FAFBF8] px-2 py-1.5 text-xs"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-bold">LGS TARİHİ</span>
              <input
                type="date"
                value={app.state.profile.examDate}
                onChange={(e) => app.updateProfile({ examDate: e.target.value })}
                className="mt-1 w-full border-2 border-[#1A1C19] bg-[#FAFBF8] px-2 py-1.5 text-xs"
              />
            </label>
          </div>
        </section>

        {/* Okul / Dershane / Özel Ders / Deneme Rutini */}
        <section className="brutal-card bg-white p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-pixel text-base font-bold">OKUL / ÖZEL DERS / DENEME</h2>
            <span className="border border-[#1A1C19] bg-[#E2FA96] px-1.5 py-0.5 text-[9px] font-bold">
              GÜN BAZLI
            </span>
          </div>

          {/* Gün filtresi */}
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setRoutineFilterDay('all')}
              className={`border border-[#1A1C19] px-1.5 py-0.5 text-[9px] font-bold ${
                routineFilterDay === 'all' ? 'bg-[#1A1C19] text-[#E2FA96]' : 'bg-[#FAFBF8]'
              }`}
            >
              TÜMÜ
            </button>
            {DAY_LABELS.map((lbl, idx) => {
              const d = idx + 1;
              return (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => setRoutineFilterDay(d)}
                  className={`border border-[#1A1C19] px-1.5 py-0.5 text-[9px] font-bold ${
                    routineFilterDay === d ? 'bg-[#1A1C19] text-[#E2FA96]' : 'bg-[#FAFBF8]'
                  }`}
                >
                  {lbl}
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5">
            {app.state.profile.routine
              .filter((rt) =>
                routineFilterDay === 'all' ? true : rt.days.includes(routineFilterDay),
              )
              .map((rt) => {
                const isDeneme = rt.type === 'deneme';
                const isOzel = rt.type === 'ozel_ders';
                const timeText =
                  routineFilterDay === 'all'
                    ? formatRoutineScheduleSummary(rt)
                    : (() => {
                        const slot = getRoutineTimeForDay(rt, routineFilterDay);
                        return `${DAY_LABELS[routineFilterDay - 1]} ${slot.startTime}–${slot.endTime}`;
                      })();
                return (
                  <div
                    key={rt.id}
                    className={`flex items-start justify-between gap-2 border border-[#1A1C19] px-2.5 py-2 text-[11px] ${
                      isDeneme
                        ? 'bg-[#E2FA96]/45'
                        : isOzel
                          ? 'bg-[#F0F0EC]'
                          : 'bg-[#FAFBF8]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1">
                        <span
                          className={`border border-[#1A1C19] px-1 py-0.5 text-[8px] font-bold uppercase ${
                            isDeneme
                              ? 'bg-[#1A1C19] text-[#E2FA96]'
                              : isOzel
                                ? 'bg-[#E2FA96] text-[#1A1C19]'
                                : 'bg-white text-[#1A1C19]'
                          }`}
                        >
                          {ROUTINE_TYPE_LABELS[rt.type]}
                        </span>
                        <p className="font-bold truncate">{rt.title}</p>
                      </div>
                      <p className="mt-1 text-[10px] text-[#1A1C19]/75 leading-snug">{timeText}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditRoutine(rt)}
                        className="text-[#8A8F86] hover:text-[#1A1C19]"
                        aria-label={`${rt.title} düzenle`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => app.deleteRoutineBlock(rt.id)}
                        className="text-[#8A8F86] hover:text-[#DC2626]"
                        aria-label={`${rt.title} sil`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            {app.state.profile.routine.filter((rt) =>
              routineFilterDay === 'all' ? true : rt.days.includes(routineFilterDay),
            ).length === 0 && (
              <p className="py-2 text-center text-[10px] text-[#8A8F86]">
                Bu gün için kayıtlı okul/kurs/özel ders/deneme yok.
              </p>
            )}
          </div>

          <div className="border-t border-dashed border-[#D6DEC8] pt-2.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold">
                {editingRoutineId ? 'RUTİNİ DÜZENLE' : 'YENİ RUTİN / ÖZEL DERS / DENEME EKLE'}
              </span>
              {editingRoutineId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingRoutineId(null);
                    setRtTitle('');
                  }}
                  className="text-[10px] underline"
                >
                  Vazgeç
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                value={rtTitle}
                onChange={(e) => setRtTitle(e.target.value)}
                placeholder={
                  rtType === 'deneme'
                    ? 'örn: Cumartesi LGS Deneme'
                    : rtType === 'ozel_ders'
                      ? 'örn: Matematik Özel Ders'
                      : 'örn: Dershane / Kurs'
                }
                className="border-2 border-[#1A1C19] bg-[#FAFBF8] px-2 py-1 text-[11px]"
              />
              <select
                value={rtType}
                onChange={(e) => {
                  const nextType = e.target.value as RoutineType;
                  setRtType(nextType);
                  if (!editingRoutineId) {
                    const slot = defaultSlotForType(nextType);
                    const nextMap: Record<number, DayTimeSlot> = {};
                    for (const d of rtDays) nextMap[d] = { ...slot };
                    setRtDayTimes(nextMap);
                  }
                }}
                aria-label="Rutin türü"
                className="border-2 border-[#1A1C19] bg-[#FAFBF8] px-1.5 py-1 text-[11px] font-bold"
              >
                <option value="okul">Okul</option>
                <option value="dershane">Dershane / Kurs</option>
                <option value="ozel_ders">Özel Ders</option>
                <option value="deneme">Deneme Sınavı</option>
              </select>
            </div>

            {/* Gün seçici */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-bold text-[#8A8F86]">
                  GÜNLERİ SEÇ (HER GÜNÜN SAATİNİ AYRI AYARLA)
                </span>
                {rtDays.length > 1 && (
                  <button
                    type="button"
                    onClick={applyFirstDayToAll}
                    className="text-[9px] font-bold underline hover:bg-[#E2FA96] px-1"
                  >
                    İlk saati tümüne uygula
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1">
                {DAY_LABELS.map((lbl, idx) => {
                  const dayNum = idx + 1;
                  const active = rtDays.includes(dayNum);
                  return (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => toggleRoutineDay(dayNum)}
                      className={`border border-[#1A1C19] px-2 py-0.5 text-[10px] font-bold ${
                        active ? 'bg-[#E2FA96]' : 'bg-white'
                      }`}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Seçili her gün için ayrı başlangıç-bitiş saat satırı */}
            {rtDays.length > 0 && (
              <div className="space-y-1.5 border-2 border-[#1A1C19] bg-[#FAFBF8] p-2">
                {rtDays.map((dayNum) => {
                  const slot = rtDayTimes[dayNum] ?? defaultSlotForType(rtType);
                  return (
                    <div
                      key={dayNum}
                      className="grid grid-cols-[44px_1fr_auto_1fr] items-center gap-1.5"
                    >
                      <span className="border border-[#1A1C19] bg-[#E2FA96] py-1 text-center text-[10px] font-bold">
                        {DAY_LABELS[dayNum - 1]}
                      </span>
                      <input
                        type="time"
                        value={slot.startTime}
                        onChange={(e) => updateRoutineDayTime(dayNum, 'startTime', e.target.value)}
                        aria-label={`${DAY_LABELS[dayNum - 1]} başlangıç saati`}
                        className="border-2 border-[#1A1C19] bg-white px-1.5 py-1 text-[11px] tabular-nums"
                      />
                      <span className="text-[10px] font-bold">–</span>
                      <input
                        type="time"
                        value={slot.endTime}
                        onChange={(e) => updateRoutineDayTime(dayNum, 'endTime', e.target.value)}
                        aria-label={`${DAY_LABELS[dayNum - 1]} bitiş saati`}
                        className="border-2 border-[#1A1C19] bg-white px-1.5 py-1 text-[11px] tabular-nums"
                      />
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={handleSaveRoutine}
              className="brutal-btn flex w-full items-center justify-center gap-1.5 bg-[#E2FA96] py-2 text-xs font-bold"
            >
              <Plus className="h-3.5 w-3.5" />
              {editingRoutineId ? 'RUTİNİ GÜNCELLE' : 'RUTİN BLOĞU EKLE'}
            </button>
          </div>
        </section>

        {/* Ders Bazlı Kaynak Kütüphanesi + İlerleme Takibi */}
        <section className="brutal-card bg-white p-3 space-y-3">
          <h2 className="font-pixel text-base font-bold flex items-center gap-1.5">
            <BookOpen className="h-4 w-4" />
            KAYNAK KÜTÜPHANESİ (LGS 6 DERS)
          </h2>

          <div className="flex flex-wrap gap-1 pb-1">
            {[...LGS_SUBJECTS, 'Genel' as const].map((sub) => {
              const count = app.state.resources.filter(
                (r) =>
                  r.subject === sub &&
                  (sub === 'Genel' ||
                    (r.category !== 'meb_ders' &&
                      r.category !== 'meb_calisma' &&
                      r.category !== 'meb_ornek')),
              ).length;
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() => {
                    setSelectedSubject(sub);
                    setNewResCat(sub === 'Genel' ? 'deneme_genel' : 'yedek_kaynak');
                  }}
                  className={`shrink-0 border-2 border-[#1A1C19] px-2.5 py-1 text-[10px] font-bold ${
                    selectedSubject === sub
                      ? 'bg-[#1A1C19] text-[#E2FA96]'
                      : 'bg-[#FAFBF8] text-[#1A1C19]'
                  }`}
                >
                  {sub === 'Genel' ? 'GENEL DENEME' : LGS_SUBJECT_SHORT[sub]} ({count})
                </button>
              );
            })}
          </div>

          {selectedSubject !== 'Genel' && (
            <div className="border-2 border-[#1A1C19] bg-[#FAFBF8] p-2 space-y-1.5">
              <p className="text-[10px] font-bold">MEB KİTAPLARI (PROGRAMA DAHİL ET)</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { cat: 'meb_ders', label: 'Ders Kitabı' },
                    { cat: 'meb_calisma', label: 'Çalışma Kit.' },
                    { cat: 'meb_ornek', label: 'Örnek Sorular' },
                  ] as const
                ).map(({ cat, label }) => {
                  const found = subjectResources.find((r) => r.category === cat);
                  const active = found?.status === 'aktif';
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => app.toggleMebBook(selectedSubject, cat)}
                      className={`border-2 border-[#1A1C19] px-1.5 py-1.5 text-[9px] font-bold ${
                        active ? 'bg-[#E2FA96]' : 'bg-white text-[#8A8F86]'
                      }`}
                    >
                      {active ? '✓ ' : ''}
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Çoklu ana kaynak sayacı */}
          {selectedSubject !== 'Genel' && (() => {
            const primaryCount = subjectResources.filter(
              (r) => r.category === 'ana_kaynak' && r.status !== 'bitti',
            ).length;
            return (
              <div className="flex items-center justify-between border-2 border-[#1A1C19] bg-[#E2FA96]/50 px-2.5 py-1.5 text-[10px] font-bold">
                <span>ANA KAYNAK: {primaryCount} KİTAP SEÇİLİ</span>
                <span className="text-[9px] text-[#4B5246]">birden fazla seçebilirsin</span>
              </div>
            );
          })()}

          {/* Kaynak listesi + Çözülen/Toplam Test ve % İlerleme */}
          <div className="space-y-2">
            {subjectResources
              .filter(
                (r) =>
                  selectedSubject === 'Genel' ||
                  !['meb_ders', 'meb_calisma', 'meb_ornek'].includes(r.category),
              )
              .sort((a, b) => {
                const rank = (r: typeof a) =>
                  r.status === 'bitti' ? 3 : r.category === 'ana_kaynak' ? 0 : r.status === 'aktif' ? 1 : 2;
                return rank(a) - rank(b);
              })
              .map((res) => {
                const pct = res.progressPct ?? (res.status === 'bitti' ? 100 : 0);
                return (
                  <div
                    key={res.id}
                    className={`border-2 border-[#1A1C19] p-2.5 space-y-2 ${
                      res.status === 'bitti'
                        ? 'bg-[#F0F0EC] text-[#8A8F86]'
                        : res.category === 'ana_kaynak'
                          ? 'bg-[#E2FA96]/55'
                          : 'bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-bold leading-snug ${
                            res.status === 'bitti' ? 'line-through' : ''
                          }`}
                        >
                          {res.name}
                        </p>
                        <p className="text-[9px] font-bold text-[#8A8F86]">
                          {RESOURCE_CATEGORY_LABELS[res.category]}
                          {res.note ? ` · ${res.note}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => app.deleteResource(res.id)}
                        className="text-[#8A8F86] hover:text-[#DC2626]"
                        aria-label={`${res.name} sil`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* İlerleme çubuğu & çözülen/toplam test */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                        <span className="tabular-nums">İLERLEME: %{pct}</span>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            max={res.totalCount || 999}
                            value={res.solvedCount ?? 0}
                            onChange={(e) => {
                              const out = app.updateResource(res.id, {
                                solvedCount: Math.max(0, Number(e.target.value) || 0),
                                totalCount: res.totalCount || 50,
                              });
                              if (out.promotedName) {
                                showNotice(
                                  `${res.name} bitti! Yedek "${out.promotedName}" otomatik Ana Kaynak oldu.`,
                                );
                              }
                            }}
                            aria-label={`${res.name} çözülen test`}
                            className="w-11 border border-[#1A1C19] bg-white px-1 py-0.5 text-center text-[10px] text-[#1A1C19] tabular-nums"
                          />
                          <span>/</span>
                          <input
                            type="number"
                            min={1}
                            max={999}
                            value={res.totalCount ?? 50}
                            onChange={(e) => {
                              app.updateResource(res.id, {
                                totalCount: Math.max(1, Number(e.target.value) || 50),
                              });
                            }}
                            aria-label={`${res.name} toplam test`}
                            className="w-11 border border-[#1A1C19] bg-white px-1 py-0.5 text-center text-[10px] text-[#1A1C19] tabular-nums"
                          />
                          <span className="text-[9px] text-[#8A8F86]">test</span>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={pct}
                        onChange={(e) => {
                          const out = app.updateResource(res.id, {
                            progressPct: Number(e.target.value),
                          });
                          if (out.promotedName) {
                            showNotice(
                              `${res.name} %100 oldu! Yedek "${out.promotedName}" otomatik Ana Kaynak oldu.`,
                            );
                          }
                        }}
                        aria-label={`${res.name} ilerleme yüzdesi`}
                        className="w-full accent-[#1A1C19] h-2"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      {(['aktif', 'yedekte', 'bitti'] as ResourceStatus[]).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => {
                            const out = app.updateResource(res.id, { status: st });
                            if (out.promotedName) {
                              showNotice(
                                `${res.name} bitti! Yedek "${out.promotedName}" otomatik Ana Kaynak oldu.`,
                              );
                            }
                          }}
                          className={`border border-[#1A1C19] px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                            res.status === st
                              ? 'bg-[#1A1C19] text-[#E2FA96]'
                              : 'bg-white text-[#1A1C19]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                      {selectedSubject !== 'Genel' &&
                        res.category === 'yedek_kaynak' &&
                        res.status !== 'bitti' && (
                          <button
                            type="button"
                            onClick={() => {
                              app.promoteBackupToPrimary(res.id);
                              showNotice(`${res.name} ana kaynaklara eklendi!`);
                            }}
                            className="ml-auto flex items-center gap-0.5 border border-[#1A1C19] bg-[#E2FA96] px-1.5 py-0.5 text-[9px] font-bold text-[#1A1C19]"
                          >
                            <ArrowUpCircle className="h-3 w-3" />
                            ANA EKLE
                          </button>
                        )}
                      {selectedSubject !== 'Genel' &&
                        res.category === 'ana_kaynak' &&
                        res.status !== 'bitti' && (
                          <button
                            type="button"
                            onClick={() => {
                              app.updateResource(res.id, {
                                category: 'yedek_kaynak',
                                status: 'yedekte',
                              });
                              showNotice(`${res.name} yedeğe alındı.`);
                            }}
                            className="ml-auto flex items-center gap-0.5 border border-[#1A1C19] bg-white px-1.5 py-0.5 text-[9px] font-bold text-[#1A1C19]"
                          >
                            <ArrowDownCircle className="h-3 w-3" />
                            YEDEĞE AL
                          </button>
                        )}
                    </div>
                  </div>
                );
              })}
          </div>

          {/* Yeni kaynak ekle (sekmeye göre doğru kategoriler) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newResName.trim()) return;
              const safeCat: ResourceCategory =
                selectedSubject === 'Genel' ? 'deneme_genel' : newResCat;
              app.addResource({
                subject: selectedSubject,
                name: newResName.trim(),
                category: safeCat,
                status: safeCat === 'yedek_kaynak' ? 'yedekte' : 'aktif',
                solvedCount: 0,
                totalCount: Math.max(1, Number(newResTotal) || 50),
                progressPct: 0,
                note: newResNote.trim() || undefined,
              });
              setNewResName('');
              setNewResNote('');
              showNotice('Yeni kaynak eklendi.');
            }}
            className="border-t border-dashed border-[#D6DEC8] pt-2.5 space-y-2"
          >
            <p className="text-[10px] font-bold uppercase">
              YENİ KAYNAK EKLE ({selectedSubject === 'Genel' ? 'GENEL DENEME' : LGS_SUBJECT_SHORT[selectedSubject]})
            </p>
            <input
              type="text"
              value={newResName}
              onChange={(e) => setNewResName(e.target.value)}
              placeholder="örn: Mozaik Yeni Nesil Soru Bankası"
              className="w-full border-2 border-[#1A1C19] bg-[#FAFBF8] px-2.5 py-1.5 text-xs"
            />
            <div className="grid grid-cols-3 gap-1.5">
              <select
                value={selectedSubject === 'Genel' ? 'deneme_genel' : newResCat}
                onChange={(e) => setNewResCat(e.target.value as ResourceCategory)}
                className="col-span-2 border-2 border-[#1A1C19] bg-[#FAFBF8] px-2 py-1.5 text-[11px]"
              >
                {selectedSubject === 'Genel' ? (
                  <option value="deneme_genel">Genel Karma Deneme</option>
                ) : (
                  <>
                    <option value="ana_kaynak">Ana Kaynak</option>
                    <option value="yedek_kaynak">Yedek Kaynak</option>
                    <option value="fasikul">Okul/Dershane Fasikülü</option>
                    <option value="deneme_brans">Branş Denemesi</option>
                  </>
                )}
              </select>
              <input
                type="number"
                min={1}
                max={500}
                value={newResTotal}
                onChange={(e) => setNewResTotal(e.target.value)}
                placeholder="Test"
                aria-label="Toplam test sayısı"
                className="border-2 border-[#1A1C19] bg-[#FAFBF8] px-2 py-1.5 text-[11px]"
              />
            </div>
            <input
              type="text"
              value={newResNote}
              onChange={(e) => setNewResNote(e.target.value)}
              placeholder="kısa not (isteğe bağlı)..."
              className="w-full border-2 border-[#1A1C19] bg-[#FAFBF8] px-2.5 py-1.5 text-[11px]"
            />
            <button
              type="submit"
              className="brutal-btn flex w-full items-center justify-center gap-1.5 bg-[#E2FA96] py-2 text-xs font-bold"
            >
              <Plus className="h-3.5 w-3.5" />
              KAYNAK EKLE
            </button>
          </form>
        </section>

        {/* Yedekleme & Kurulum Sihirbazı */}
        <section className="brutal-card bg-white p-3 space-y-2.5">
          <h2 className="font-pixel text-base font-bold">VERİ &amp; YEDEKLEME</h2>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            onChange={handleImportBackup}
            className="hidden"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="brutal-btn flex items-center justify-center gap-1.5 bg-[#FAFBF8] py-2 text-[11px] font-bold"
            >
              <Download className="h-3.5 w-3.5" />
              JSON YEDEK AL
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="brutal-btn flex items-center justify-center gap-1.5 bg-[#FAFBF8] py-2 text-[11px] font-bold"
            >
              <Upload className="h-3.5 w-3.5" />
              GERİ YÜKLE
            </button>
          </div>
          <button
            type="button"
            onClick={onOpenWizard}
            className="brutal-btn flex w-full items-center justify-center gap-1.5 bg-[#E2FA96] py-2 text-[11px] font-bold"
          >
            <Sparkles className="h-3.5 w-3.5" />
            3 ADIMLI KURULUM SİHİRBAZINI BAŞLAT
          </button>
          <button
            type="button"
            onClick={() => {
              app.resetDemoData();
              showNotice('Demo LGS verisi sıfırlandı.');
            }}
            className="brutal-btn flex w-full items-center justify-center gap-1.5 bg-[#F0F0EC] py-2 text-[11px] font-bold"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            DEMO VERİSİNİ SIFIRLA
          </button>
        </section>
      </main>
    </div>
  );
}
