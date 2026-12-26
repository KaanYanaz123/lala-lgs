import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useApp, type RepeatEditScope } from '../context/AppContext';
import {
  addDaysISO,
  formatDateTR,
  formatTimeDot,
  getDayOfWeekMon1,
  getRoutineTimeForDay,
  LGS_CURRICULUM,
  LGS_SUBJECT_SHORT,
  LGS_SUBJECTS,
  parseISODateLocal,
  ROUTINE_TYPE_LABELS,
  toLocalISODate,
  toMinutesHHMM,
  TR_DAYS_SHORT,
  TR_MONTHS_UPPER,
} from '../data/lgsCurriculum';
import { generatePlanWithLala } from '../services/geminiService';
import type { LgsSubject, PageRoute, PlanTask, RepeatRule } from '../types/lala';
import { PixelLala } from '../components/PixelLala';

interface PlanViewProps {
  onNavigate: (route: PageRoute) => void;
  onStartFocus: (task: PlanTask | null) => void;
}

const HOURS = Array.from({ length: 18 }, (_, i) => i + 6); // 06..23 (07:00 öncesi de görünür)

export function PlanView({ onNavigate, onStartFocus }: PlanViewProps) {
  const app = useApp();
  const today = toLocalISODate();
  const [selectedDate, setSelectedDate] = useState(today);
  const [weekOffset, setWeekOffset] = useState(0);
  const [viewMode, setViewMode] = useState<'list' | 'time'>('list');
  const [banner, setBanner] = useState('');
  const bannerTimerRef = useRef<number | null>(null);

  // Görev Ekle / Düzenle modalı
  const taskDialogRef = useRef<HTMLDialogElement>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<PlanTask | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formSubject, setFormSubject] = useState<LgsSubject>('Matematik');
  const [formTime, setFormTime] = useState('19:45');
  const [formDate, setFormDate] = useState(today);
  const [formSourceNote, setFormSourceNote] = useState('');
  const [formDuration, setFormDuration] = useState('40');
  const [formRepeat, setFormRepeat] = useState<RepeatRule>('none');
  const [editScope, setEditScope] = useState<RepeatEditScope>('single');

  // Lala'ya Program Oluşturt modalı
  const wizardDialogRef = useRef<HTMLDialogElement>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizScope, setWizScope] = useState<'today' | 'tomorrow' | 'week'>('today');
  const [wizFocus, setWizFocus] = useState<LgsSubject | 'all'>('all');
  const [wizNote, setWizNote] = useState('');
  const [wizBusy, setWizBusy] = useState(false);
  const wizAbortRef = useRef<AbortController | null>(null);

  const showBanner = (msg: string) => {
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    setBanner(msg);
    bannerTimerRef.current = window.setTimeout(() => setBanner(''), 3400);
  };

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
      wizAbortRef.current?.abort();
    };
  }, []);

  // 7 günlük şerit: haftalar arası ileri/geri kaydırılabilir
  const weekDays = useMemo(() => {
    const startShift = weekOffset * 7 - 2;
    return Array.from({ length: 7 }, (_, i) => {
      const iso = addDaysISO(today, startShift + i);
      const dt = parseISODateLocal(iso);
      return {
        iso,
        dayShort: TR_DAYS_SHORT[dt.getDay()],
        dayNum: dt.getDate(),
      };
    });
  }, [today, weekOffset]);

  const activeMonth =
    TR_MONTHS_UPPER[parseISODateLocal(selectedDate).getMonth()] ?? 'ARALIK';

  const headerTitle = useMemo(() => {
    if (selectedDate === today) return 'BUGÜNÜN PLANI';
    if (selectedDate === addDaysISO(today, 1)) return 'YARININ PLANI';
    if (selectedDate === addDaysISO(today, -1)) return 'DÜNÜN PLANI';
    return `${formatDateTR(selectedDate)} PLANI`;
  }, [selectedDate, today]);

  const dayTasks = useMemo(
    () =>
      app.state.tasks
        .filter((t) => t.date === selectedDate)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [app.state.tasks, selectedDate],
  );

  const doneCount = dayTasks.filter((t) => t.completed).length;

  const dayDow = getDayOfWeekMon1(selectedDate);
  const dayRoutine = useMemo(
    () => app.state.profile.routine.filter((r) => r.days.includes(dayDow)),
    [app.state.profile.routine, dayDow],
  );

  useEffect(() => {
    const dlg = taskDialogRef.current;
    if (!dlg) return;
    if (modalOpen && !dlg.open) dlg.showModal();
    else if (!modalOpen && dlg.open) dlg.close();
  }, [modalOpen]);

  useEffect(() => {
    const dlg = wizardDialogRef.current;
    if (!dlg) return;
    if (wizardOpen && !dlg.open) dlg.showModal();
    else if (!wizardOpen && dlg.open) dlg.close();
  }, [wizardOpen]);

  const openAddModal = () => {
    setEditingTask(null);
    setFormTitle('');
    setFormSubject('Matematik');
    setFormTime('19:45');
    setFormDate(selectedDate);
    setFormSourceNote(app.getSuggestedSourceNote('Matematik'));
    setFormDuration('40');
    setFormRepeat('none');
    setEditScope('single');
    setModalOpen(true);
  };

  const openEditModal = (task: PlanTask) => {
    setEditingTask(task);
    setFormTitle(task.title);
    setFormSubject(task.subject);
    setFormTime(task.time);
    setFormDate(task.date);
    setFormSourceNote(task.sourceNote);
    setFormDuration(String(task.durationMin ?? 35));
    setFormRepeat('none');
    setEditScope('single');
    setModalOpen(true);
  };

  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    const dur = Math.max(10, Math.min(180, Number(formDuration) || 35));
    if (editingTask) {
      app.updateTask(
        editingTask.id,
        {
          title: formTitle,
          subject: formSubject,
          time: formTime,
          date: formDate,
          sourceNote: formSourceNote,
          durationMin: dur,
        },
        editingTask.repeatGroupId ? editScope : 'single',
      );
      showBanner(
        editingTask.repeatGroupId && editScope === 'future'
          ? 'Bu ve sonraki tekrarlayan görevler güncellendi.'
          : 'Görev güncellendi.',
      );
    } else {
      app.addTask({
        title: formTitle,
        subject: formSubject,
        time: formTime,
        date: formDate,
        sourceNote: formSourceNote,
        durationMin: dur,
        repeatRule: formRepeat,
      });
      showBanner(
        formRepeat === 'none' ? 'Görev plana eklendi.' : 'Tekrarlayan görev serisi eklendi.',
      );
    }
    setSelectedDate(formDate);
    setModalOpen(false);
  };

  const handleRunWizard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (wizBusy) return;
    setWizBusy(true);
    wizAbortRef.current?.abort();
    const controller = new AbortController();
    wizAbortRef.current = controller;

    try {
      const res = await generatePlanWithLala({
        apiKey: app.effectiveApiKey,
        state: app.getLiveState(),
        scope: wizScope,
        startDate: selectedDate,
        focusSubject: wizFocus,
        extraNote: wizNote,
        signal: controller.signal,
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
      if (wizScope === 'tomorrow') {
        setSelectedDate(addDaysISO(selectedDate, 1));
      }
      setWizardOpen(false);
      setWizNote('');
      showBanner(
        `${res.addedCount} görev eklendi${res.usedAi ? ' (Lala AI)' : ' (akıllı çakışmasız plan)'}.`,
      );
    } catch {
      showBanner('Program oluşturma durduruldu.');
    } finally {
      setWizBusy(false);
    }
  };

  const liveEditingTask = editingTask
    ? app.state.tasks.find((t) => t.id === editingTask.id) ?? editingTask
    : null;

  return (
    <div className="flex min-h-dvh flex-col bg-[#FAFBF8] text-[#1A1C19] pb-36">
      {/* Üst bar */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b-2 border-[#1A1C19] bg-[#FAFBF8] px-3 py-3">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="brutal-btn flex h-9 w-9 items-center justify-center bg-white"
          aria-label="Ana sayfaya dön"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="font-pixel text-xl font-bold tracking-wide truncate px-2">
          {headerTitle}
        </h1>
        <span className="border-2 border-[#1A1C19] bg-white px-2 py-1 text-[10px] font-bold">
          {activeMonth}
        </span>
      </header>

      {/* Hafta gezinme + 7 günlük şerit */}
      <div className="border-b-2 border-[#1A1C19] bg-white px-3 py-2.5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w - 1)}
            className="flex items-center gap-0.5 border border-[#1A1C19] bg-[#FAFBF8] px-2 py-0.5 text-[10px] font-bold hover:bg-[#E2FA96]"
            aria-label="Önceki hafta"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            ÖNCEKİ
          </button>
          <button
            type="button"
            onClick={() => {
              setWeekOffset(0);
              setSelectedDate(today);
            }}
            className={`border border-[#1A1C19] px-2.5 py-0.5 text-[10px] font-bold ${
              weekOffset === 0 && selectedDate === today
                ? 'bg-[#E2FA96]'
                : 'bg-white hover:bg-[#E2FA96]'
            }`}
          >
            BUGÜN
          </button>
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w + 1)}
            className="flex items-center gap-0.5 border border-[#1A1C19] bg-[#FAFBF8] px-2 py-0.5 text-[10px] font-bold hover:bg-[#E2FA96]"
            aria-label="Sonraki hafta"
          >
            SONRAKİ
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {weekDays.map((d) => {
            const selected = d.iso === selectedDate;
            const hasTasks = app.state.tasks.some((t) => t.date === d.iso);
            const isToday = d.iso === today;
            return (
              <button
                key={d.iso}
                type="button"
                onClick={() => setSelectedDate(d.iso)}
                className={`flex flex-col items-center justify-center border-2 py-2 transition-all ${
                  selected
                    ? 'border-[#1A1C19] bg-[#E2FA96] shadow-[3px_3px_0px_#1A1C19] -translate-y-[1px]'
                    : isToday
                      ? 'border-[#1A1C19] bg-[#F0F0EC]'
                      : 'border-[#1A1C19]/30 bg-[#FAFBF8] hover:border-[#1A1C19]'
                }`}
              >
                <span className="text-[9px] font-bold text-[#1A1C19]/70">{d.dayShort}</span>
                <span className="mt-0.5 text-sm font-bold tabular-nums">{d.dayNum}</span>
                <span
                  className={`mt-1 h-1.5 w-1.5 ${hasTasks ? 'bg-[#1A1C19]' : 'bg-transparent'}`}
                />
              </button>
            );
          })}
        </div>

        {/* Görünüm geçişi & sayaç */}
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-xs font-bold tracking-wide">
            GÖREVLER{' '}
            <span className="border-2 border-[#1A1C19] bg-[#E2FA96] px-1.5 py-0.5 tabular-nums">
              {doneCount} / {dayTasks.length}
            </span>
          </span>
          <div className="flex border-2 border-[#1A1C19] bg-white">
            <button
              type="button"
              onClick={() => setViewMode('time')}
              className={`px-3 py-1 text-[11px] font-bold border-r-2 border-[#1A1C19] ${
                viewMode === 'time' ? 'bg-[#1A1C19] text-white' : 'bg-white text-[#1A1C19]'
              }`}
            >
              SAAT
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-3 py-1 text-[11px] font-bold ${
                viewMode === 'list' ? 'bg-[#1A1C19] text-white' : 'bg-white text-[#1A1C19]'
              }`}
            >
              LİSTE
            </button>
          </div>
        </div>
      </div>

      {/* İçerik */}
      <main className="flex-1 px-3 py-3 space-y-3">
        {banner && (
          <div className="brutal-card animate-toast-in bg-[#1A1C19] px-3 py-2 text-xs font-bold text-[#E2FA96]">
            {banner}
          </div>
        )}

        {/* Tek tık Lala'ya Program Oluşturt */}
        <button
          type="button"
          onClick={() => setWizardOpen(true)}
          className="brutal-btn flex w-full items-center justify-between bg-[#1A1C19] px-3.5 py-2.5 text-left text-[#E2FA96]"
        >
          <span className="flex items-center gap-2 text-xs font-bold">
            <Sparkles className="h-4 w-4 shrink-0" />
            LALA&apos;YA PROGRAM OLUŞTURT
          </span>
          <span className="border border-[#E2FA96] px-1.5 py-0.5 text-[9px] font-bold">
            GÜN / HAFTA
          </span>
        </button>

        {viewMode === 'list' ? (
          dayTasks.length === 0 ? (
            <div className="brutal-card animate-panel-in bg-white p-6 text-center space-y-2">
              <p className="font-pixel text-lg font-bold">BU GÜN BOŞ GÖRÜNÜYOR</p>
              <p className="text-xs text-[#8A8F86]">
                Yukarıdan tek tıkla Lala&apos;ya program oluşturt ya da aşağıdan manuel görev ekle.
              </p>
            </div>
          ) : (
            <div key={`list-${selectedDate}`} className="space-y-2.5">
              {dayTasks.map((task, idx) => (
                <div
                  key={task.id}
                  style={{ animationDelay: `${Math.min(idx * 35, 220)}ms` }}
                  className={`brutal-card brutal-card-hover animate-card-in p-3 flex items-start gap-2.5 ${
                    task.completed ? 'bg-[#F0F0EC] text-[#8A8F86]' : 'bg-white text-[#1A1C19]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => app.toggleTaskCompleted(task.id)}
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center border-2 border-[#1A1C19] transition-colors ${
                      task.completed ? 'bg-[#E2FA96]' : 'bg-white hover:bg-[#FAFBF8]'
                    }`}
                    aria-label={task.completed ? 'Tamamlanmadı yap' : 'Tamamlandı işaretle'}
                  >
                    {task.completed && (
                      <Check className="h-4 w-4 stroke-[3] text-[#1A1C19] animate-check-pop" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditModal(task)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p
                      className={`text-xs font-bold leading-snug ${
                        task.completed ? 'line-through text-[#8A8F86]' : ''
                      }`}
                    >
                      {task.title}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`border border-[#1A1C19] px-1.5 py-0.5 text-[10px] font-bold ${
                          task.completed
                            ? 'bg-white text-[#8A8F86]'
                            : 'bg-[#E2FA96] text-[#1A1C19]'
                        }`}
                      >
                        [{LGS_SUBJECT_SHORT[task.subject]}]
                      </span>
                      <span className="flex items-center gap-1 text-[11px] font-bold tabular-nums">
                        <Clock className="h-3 w-3" />
                        {formatTimeDot(task.time)}
                      </span>
                      {task.durationMin && (
                        <span className="text-[10px] text-[#8A8F86] tabular-nums">
                          · {task.durationMin} dk
                        </span>
                      )}
                      {task.repeatGroupId && (
                        <span className="border border-[#8A8F86] px-1 text-[9px] font-bold text-[#8A8F86]">
                          TEKRAR
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-[10px] text-[#8A8F86] leading-snug">
                      {task.sourceNote}
                    </p>
                  </button>

                  {!task.completed && (
                    <button
                      type="button"
                      onClick={() => onStartFocus(task)}
                      className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center border-2 border-[#1A1C19] bg-[#FAFBF8] transition-colors hover:bg-[#E2FA96]"
                      title="Bu görevle Odak Modunu başlat"
                      aria-label={`${task.title} odak modu`}
                    >
                      <Flame className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )
        ) : (
          /* SAAT Görünümü (06:00 - 23:30; görev tamamlama dahil, rutin etiketi yalnızca başlangıç saatinde) */
          <div key={`time-${selectedDate}`} className="brutal-card animate-panel-in bg-white overflow-hidden">
            {HOURS.map((hour) => {
              const hLabel = `${String(hour).padStart(2, '0')}:00`;
              const slotStart = hour * 60;
              const slotEnd = (hour + 1) * 60;
              const routineHere = dayRoutine.filter((r) => {
                const slot = getRoutineTimeForDay(r, dayDow);
                return toMinutesHHMM(slot.startTime) < slotEnd && toMinutesHHMM(slot.endTime) > slotStart;
              });
              const routineStartingHere = routineHere.filter((r) => {
                const slot = getRoutineTimeForDay(r, dayDow);
                const s = toMinutesHHMM(slot.startTime);
                return s >= slotStart || (hour === HOURS[0] && s < slotStart);
              });
              const tasksHere = dayTasks.filter((t) => {
                const tm = toMinutesHHMM(t.time);
                if (hour === HOURS[0] && tm < slotStart) return true;
                return tm >= slotStart && tm < slotEnd;
              });

              return (
                <div
                  key={hour}
                  className={`flex min-h-[42px] border-b border-[#1A1C19]/20 last:border-b-0 ${
                    routineHere.length > 0 && tasksHere.length === 0 ? 'hatch-bg' : 'bg-white'
                  }`}
                >
                  <div className="w-14 shrink-0 border-r-2 border-[#1A1C19] bg-[#FAFBF8] px-2 py-2 text-[10px] font-bold tabular-nums">
                    {formatTimeDot(hLabel)}
                  </div>
                  <div className="min-w-0 flex-1 px-2 py-1.5 space-y-1">
                    {routineStartingHere.map((r) => {
                      const slot = getRoutineTimeForDay(r, dayDow);
                      const isExam = r.type === 'deneme';
                      const isPrivate = r.type === 'ozel_ders';
                      return (
                        <div
                          key={r.id}
                          className={`inline-block border px-1.5 py-0.5 text-[10px] font-bold mr-1 ${
                            isExam
                              ? 'border-[#1A1C19] bg-[#1A1C19] text-[#E2FA96]'
                              : isPrivate
                                ? 'border-[#1A1C19] bg-[#E2FA96]/70 text-[#1A1C19]'
                                : 'border-[#1A1C19]/50 bg-[#F0F0EC]/95 text-[#1A1C19]/80'
                          }`}
                        >
                          [{ROUTINE_TYPE_LABELS[r.type].toLocaleUpperCase('tr-TR')}] {r.title} (
                          {formatTimeDot(slot.startTime)}–{formatTimeDot(slot.endTime)})
                        </div>
                      );
                    })}
                    {tasksHere.map((t) => (
                      <div
                        key={t.id}
                        className={`flex items-start gap-2 border-2 border-[#1A1C19] px-2 py-1 shadow-[2px_2px_0px_#1A1C19] ${
                          t.completed ? 'bg-[#F0F0EC] text-[#8A8F86]' : 'bg-[#E2FA96]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => app.toggleTaskCompleted(t.id)}
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border border-[#1A1C19] ${
                            t.completed ? 'bg-[#1A1C19] text-[#E2FA96]' : 'bg-white'
                          }`}
                          aria-label="Görevi tamamla"
                        >
                          {t.completed && <Check className="h-3 w-3 stroke-[3]" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(t)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div
                            className={`flex items-center justify-between gap-2 text-[11px] font-bold ${
                              t.completed ? 'line-through' : ''
                            }`}
                          >
                            <span className="truncate">{t.title}</span>
                            <span className="shrink-0 tabular-nums">{formatTimeDot(t.time)}</span>
                          </div>
                          <p className="truncate text-[9px] font-normal text-[#1A1C19]/80">
                            {t.subject} · {t.sourceNote}
                          </p>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Alt aksiyon butonları */}
        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => onStartFocus(dayTasks.find((t) => !t.completed) ?? null)}
            className="brutal-btn flex items-center justify-center gap-1.5 bg-[#E2FA96] py-3 text-xs font-bold"
          >
            <Flame className="h-4 w-4" />
            ODAK MODU
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="brutal-btn flex items-center justify-center gap-1.5 bg-white py-3 text-xs font-bold"
          >
            <Plus className="h-4 w-4" />
            GÖREV EKLE
          </button>
        </div>
      </main>

      {/* En alt sabit bar */}
      <nav
        aria-label="Hızlı gezinme"
        className="fixed bottom-0 left-1/2 z-30 w-full max-w-[430px] -translate-x-1/2 border-t-2 border-x-2 border-[#1A1C19] bg-white px-2.5 pt-2 safe-pb"
      >
        <div className="grid grid-cols-[1fr_1.6fr_1fr] items-end gap-2">
          <button
            type="button"
            onClick={() => onNavigate('adventure')}
            className="brutal-btn bg-[#FAFBF8] py-2 text-[10px] font-bold tracking-wide"
          >
            SERÜVEN
          </button>
          <div className="relative">
            <div className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2">
              <PixelLala mood={app.lalaMood} size={42} peek showGlow={false} showShadow={false} />
            </div>
            <button
              type="button"
              onClick={() => onNavigate('chat')}
              className="brutal-btn w-full bg-[#E2FA96] py-2 text-[11px] font-bold"
            >
              Lala&apos;ya yaz...
            </button>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="brutal-btn bg-[#FAFBF8] py-2 text-[10px] font-bold tracking-wide"
          >
            AYARLAR
          </button>
        </div>
      </nav>

      {/* Görev Ekle / Düzenle Dialog */}
      <dialog
        ref={taskDialogRef}
        aria-labelledby="task-modal-title"
        onCancel={(e) => {
          e.preventDefault();
          setModalOpen(false);
        }}
        className="m-auto w-[calc(100%-1.5rem)] max-w-[400px] border-2 border-[#1A1C19] bg-[#FAFBF8] p-0 text-[#1A1C19] shadow-[5px_5px_0px_#1A1C19]"
      >
        <div className="flex items-center justify-between border-b-2 border-[#1A1C19] bg-[#E2FA96] px-3 py-2.5">
          <h2 id="task-modal-title" className="font-pixel text-lg font-bold">
            {editingTask ? 'GÖREVİ DÜZENLE' : 'YENİ GÖREV EKLE'}
          </h2>
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            className="flex h-7 w-7 items-center justify-center border-2 border-[#1A1C19] bg-white"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSaveTask} className="p-3.5 space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-[10px] font-bold">DERS</span>
              <select
                value={formSubject}
                onChange={(e) => {
                  const sub = e.target.value as LgsSubject;
                  setFormSubject(sub);
                  if (!editingTask) {
                    setFormSourceNote(app.getSuggestedSourceNote(sub));
                  }
                }}
                className="mt-1 w-full border-2 border-[#1A1C19] bg-white px-2 py-1.5 text-xs font-bold"
              >
                {LGS_SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[10px] font-bold">HIZLI KONU SEÇ</span>
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) setFormTitle(`${e.target.value} + soru çözümü`);
                }}
                className="mt-1 w-full border-2 border-[#1A1C19] bg-white px-2 py-1.5 text-xs"
              >
                <option value="">Konu öner...</option>
                {LGS_CURRICULUM[formSubject].map((topic) => (
                  <option key={topic} value={topic}>
                    {topic}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block">
            <span className="text-[10px] font-bold">GÖREV BAŞLIĞI</span>
            <input
              type="text"
              required
              autoFocus
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="örn: cebirsel ifadeler 40 soru"
              className="mt-1 w-full border-2 border-[#1A1C19] bg-white px-2.5 py-2 text-xs"
            />
          </label>

          <div className="grid grid-cols-3 gap-2">
            <label className="block">
              <span className="text-[10px] font-bold">TARİH</span>
              <input
                type="date"
                required
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="mt-1 w-full border-2 border-[#1A1C19] bg-white px-1.5 py-1.5 text-[11px]"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-bold">SAAT</span>
              <input
                type="time"
                required
                value={formTime}
                onChange={(e) => setFormTime(e.target.value)}
                className="mt-1 w-full border-2 border-[#1A1C19] bg-white px-1.5 py-1.5 text-[11px]"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-bold">SÜRE (DK)</span>
              <input
                type="number"
                min={10}
                max={180}
                value={formDuration}
                onChange={(e) => setFormDuration(e.target.value)}
                className="mt-1 w-full border-2 border-[#1A1C19] bg-white px-1.5 py-1.5 text-[11px]"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-[10px] font-bold">KAYNAK NOTU (ANA / YEDEK / MEB)</span>
            <input
              type="text"
              value={formSourceNote}
              onChange={(e) => setFormSourceNote(e.target.value)}
              placeholder="ana kaynak + meb çalışma kitabı karışık"
              className="mt-1 w-full border-2 border-[#1A1C19] bg-white px-2.5 py-2 text-xs"
            />
          </label>

          {!editingTask ? (
            <label className="block">
              <span className="text-[10px] font-bold">TEKRARLA</span>
              <select
                value={formRepeat}
                onChange={(e) => setFormRepeat(e.target.value as RepeatRule)}
                className="mt-1 w-full border-2 border-[#1A1C19] bg-white px-2 py-1.5 text-xs"
              >
                <option value="none">Sadece bu gün</option>
                <option value="daily">Her gün (14 gün)</option>
                <option value="weekdays">Hafta içi (Pzt–Cum, 14 gün)</option>
                <option value="weekly">Haftada bir (4 hafta)</option>
              </select>
            </label>
          ) : (
            <>
              {editingTask.repeatGroupId && (
                <div className="border-2 border-[#1A1C19] bg-white p-2 space-y-1">
                  <p className="text-[10px] font-bold">TEKRARLAYAN GÖREV KAPSAMI</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditScope('single')}
                      className={`border border-[#1A1C19] py-1 text-[10px] font-bold ${
                        editScope === 'single' ? 'bg-[#1A1C19] text-[#E2FA96]' : 'bg-[#FAFBF8]'
                      }`}
                    >
                      Sadece bu gün
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditScope('future')}
                      className={`border border-[#1A1C19] py-1 text-[10px] font-bold ${
                        editScope === 'future' ? 'bg-[#1A1C19] text-[#E2FA96]' : 'bg-[#FAFBF8]'
                      }`}
                    >
                      Bu ve sonraki günler
                    </button>
                  </div>
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    if (liveEditingTask) app.toggleTaskCompleted(liveEditingTask.id);
                    setModalOpen(false);
                  }}
                  className="brutal-btn flex-1 bg-white py-2 text-[10px] font-bold"
                >
                  {liveEditingTask?.completed ? 'GERİ AÇ' : 'TAMAMLA ✓'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModalOpen(false);
                    onStartFocus(editingTask);
                  }}
                  className="brutal-btn flex-1 flex items-center justify-center gap-1 bg-[#E2FA96] py-2 text-[10px] font-bold"
                >
                  <Flame className="h-3.5 w-3.5" />
                  ODAK
                </button>
                <button
                  type="button"
                  onClick={() => {
                    app.deleteTask(
                      editingTask.id,
                      editingTask.repeatGroupId ? editScope : 'single',
                    );
                    setModalOpen(false);
                    showBanner(
                      editingTask.repeatGroupId && editScope === 'future'
                        ? 'Bu ve sonraki tekrarlayan görevler silindi.'
                        : 'Görev silindi.',
                    );
                  }}
                  className="brutal-btn flex items-center justify-center gap-1 bg-white px-2.5 py-2 text-[10px] font-bold text-[#DC2626]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  SİL
                </button>
              </div>
            </>
          )}

          <button
            type="submit"
            className="brutal-btn w-full bg-[#1A1C19] py-2.5 text-xs font-bold text-[#E2FA96]"
          >
            {editingTask ? 'DEĞİŞİKLİKLERİ KAYDET' : 'PLANA EKLE'}
          </button>
        </form>
      </dialog>

      {/* Lala'ya Program Oluşturt Sihirbaz Dialog'u */}
      <dialog
        ref={wizardDialogRef}
        aria-labelledby="plan-wizard-title"
        onCancel={(e) => {
          e.preventDefault();
          wizAbortRef.current?.abort();
          setWizardOpen(false);
        }}
        className="m-auto w-[calc(100%-1.5rem)] max-w-[400px] border-2 border-[#1A1C19] bg-[#FAFBF8] p-0 text-[#1A1C19] shadow-[5px_5px_0px_#1A1C19]"
      >
        <div className="flex items-center justify-between border-b-2 border-[#1A1C19] bg-[#E2FA96] px-3 py-2.5">
          <h2 id="plan-wizard-title" className="font-pixel text-lg font-bold flex items-center gap-1.5">
            <Sparkles className="h-4 w-4" />
            LALA&apos;YA PROGRAM OLUŞTURT
          </h2>
          <button
            type="button"
            onClick={() => {
              wizAbortRef.current?.abort();
              setWizardOpen(false);
            }}
            className="flex h-7 w-7 items-center justify-center border-2 border-[#1A1C19] bg-white"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleRunWizard} className="p-3.5 space-y-3">
          <p className="text-[11px] text-[#8A8F86]">
            Okul/dershane saatlerin ve mevcut görevlerin korunur; yeni görevler çakışmayan boş saatlere aktif ana + MEB kaynaklarınla yerleşir.
          </p>

          <div>
            <span className="text-[10px] font-bold">NE KADARLIK PLAN?</span>
            <div className="mt-1 grid grid-cols-3 border-2 border-[#1A1C19] bg-white">
              {(
                [
                  { id: 'today', label: 'SEÇİLİ GÜN' },
                  { id: 'tomorrow', label: 'ERTESİ GÜN' },
                  { id: 'week', label: '7 GÜNLÜK' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setWizScope(opt.id)}
                  className={`py-2 text-[10px] font-bold border-r-2 last:border-r-0 border-[#1A1C19] ${
                    wizScope === opt.id ? 'bg-[#1A1C19] text-[#E2FA96]' : 'bg-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="text-[10px] font-bold">ODAK DERSİ</span>
            <select
              value={wizFocus}
              onChange={(e) => setWizFocus(e.target.value as LgsSubject | 'all')}
              className="mt-1 w-full border-2 border-[#1A1C19] bg-white px-2 py-2 text-xs font-bold"
            >
              <option value="all">Tüm 6 LGS Dersi (Dengeli + Deneme Eksikleri)</option>
              {LGS_SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s} Ağırlıklı
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-[10px] font-bold">EK NOT (İSTEĞE BAĞLI)</span>
            <input
              type="text"
              value={wizNote}
              onChange={(e) => setWizNote(e.target.value)}
              placeholder="örn: akşam 21:30 sonrası hafif olsun, meb soruları ekle..."
              className="mt-1 w-full border-2 border-[#1A1C19] bg-white px-2.5 py-2 text-xs"
            />
          </label>

          <div className="flex gap-2">
            {wizBusy && (
              <button
                type="button"
                onClick={() => wizAbortRef.current?.abort()}
                className="brutal-btn bg-white px-3 py-2.5 text-xs font-bold text-[#DC2626]"
              >
                DURDUR
              </button>
            )}
            <button
              type="submit"
              disabled={wizBusy}
              className="brutal-btn flex-1 bg-[#1A1C19] py-2.5 text-xs font-bold text-[#E2FA96] disabled:opacity-60"
            >
              {wizBusy ? 'PROGRAM HAZIRLANIYOR...' : 'PROGRAMI OLUŞTUR'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
