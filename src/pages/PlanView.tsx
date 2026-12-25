import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Flame,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  addDaysISO,
  formatTimeDot,
  getDayOfWeekMon1,
  LGS_CURRICULUM,
  LGS_SUBJECT_SHORT,
  LGS_SUBJECTS,
  parseISODateLocal,
  toLocalISODate,
  TR_DAYS_SHORT,
  TR_MONTHS_UPPER,
} from '../data/lgsCurriculum';
import type { LgsSubject, PageRoute, PlanTask, RepeatRule } from '../types/lala';
import { PixelLala } from '../components/PixelLala';

interface PlanViewProps {
  onNavigate: (route: PageRoute) => void;
  onStartFocus: (task: PlanTask | null) => void;
}

const HOURS = Array.from({ length: 17 }, (_, i) => i + 7); // 07..23

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function PlanView({ onNavigate, onStartFocus }: PlanViewProps) {
  const app = useApp();
  const today = toLocalISODate();
  const [selectedDate, setSelectedDate] = useState(today);
  const [viewMode, setViewMode] = useState<'list' | 'time'>('list');

  // Görev Ekle / Düzenle modalı
  const taskDialogRef = useRef<HTMLDialogElement>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<PlanTask | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formSubject, setFormSubject] = useState<LgsSubject>('Matematik');
  const [formTime, setFormTime] = useState('19:45');
  const [formDate, setFormDate] = useState(today);
  const [formSourceNote, setFormSourceNote] = useState('');
  const [formDuration, setFormDuration] = useState(40);
  const [formRepeat, setFormRepeat] = useState<RepeatRule>('none');

  // 7 günlük şerit: bugünden -2 .. +4
  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const iso = addDaysISO(today, i - 2);
      const dt = parseISODateLocal(iso);
      return {
        iso,
        dayShort: TR_DAYS_SHORT[dt.getDay()],
        dayNum: dt.getDate(),
      };
    });
  }, [today]);

  const activeMonth =
    TR_MONTHS_UPPER[parseISODateLocal(selectedDate).getMonth()] ?? 'ARALIK';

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

  const openAddModal = () => {
    setEditingTask(null);
    setFormTitle('');
    setFormSubject('Matematik');
    setFormTime('19:45');
    setFormDate(selectedDate);
    setFormSourceNote(app.getSuggestedSourceNote('Matematik'));
    setFormDuration(40);
    setFormRepeat('none');
    setModalOpen(true);
  };

  const openEditModal = (task: PlanTask) => {
    setEditingTask(task);
    setFormTitle(task.title);
    setFormSubject(task.subject);
    setFormTime(task.time);
    setFormDate(task.date);
    setFormSourceNote(task.sourceNote);
    setFormDuration(task.durationMin ?? 35);
    setFormRepeat('none');
    setModalOpen(true);
  };

  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    if (editingTask) {
      app.updateTask(editingTask.id, {
        title: formTitle,
        subject: formSubject,
        time: formTime,
        date: formDate,
        sourceNote: formSourceNote,
        durationMin: formDuration,
      });
    } else {
      app.addTask({
        title: formTitle,
        subject: formSubject,
        time: formTime,
        date: formDate,
        sourceNote: formSourceNote,
        durationMin: formDuration,
        repeatRule: formRepeat,
      });
    }
    setSelectedDate(formDate);
    setModalOpen(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFBF8] text-[#1A1C19] pb-32">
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
        <h1 className="font-pixel text-2xl font-bold tracking-wide">BUGÜNÜN PLANI</h1>
        <span className="border-2 border-[#1A1C19] bg-white px-2 py-1 text-[10px] font-bold">
          {activeMonth}
        </span>
      </header>

      {/* 7 Günlük şerit */}
      <div className="border-b-2 border-[#1A1C19] bg-white px-3 py-3">
        <div className="grid grid-cols-7 gap-1.5">
          {weekDays.map((d) => {
            const selected = d.iso === selectedDate;
            const hasTasks = app.state.tasks.some((t) => t.date === d.iso);
            return (
              <button
                key={d.iso}
                type="button"
                onClick={() => setSelectedDate(d.iso)}
                className={`flex flex-col items-center justify-center border-2 py-2 transition-all ${
                  selected
                    ? 'border-[#1A1C19] bg-[#E2FA96] shadow-[3px_3px_0px_#1A1C19] -translate-y-[1px]'
                    : 'border-[#1A1C19]/30 bg-[#FAFBF8] hover:border-[#1A1C19]'
                }`}
              >
                <span className="text-[9px] font-bold text-[#1A1C19]/70">{d.dayShort}</span>
                <span className="mt-0.5 text-sm font-bold tabular-nums">{d.dayNum}</span>
                <span
                  className={`mt-1 h-1.5 w-1.5 ${
                    hasTasks ? 'bg-[#1A1C19]' : 'bg-transparent'
                  }`}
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
        {viewMode === 'list' ? (
          dayTasks.length === 0 ? (
            <div className="brutal-card bg-white p-6 text-center space-y-2">
              <p className="font-pixel text-lg font-bold">BU GÜN BOŞ GÖRÜNÜYOR</p>
              <p className="text-xs text-[#8A8F86]">
                Aşağıdan görev ekle veya Lala&apos;ya yaz, okul ve kurs saatlerine göre planlasın.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {dayTasks.map((task) => (
                <div
                  key={task.id}
                  className={`brutal-card p-3 flex items-start gap-3 transition-colors ${
                    task.completed ? 'bg-[#F0F0EC] text-[#8A8F86]' : 'bg-white text-[#1A1C19]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => app.toggleTaskCompleted(task.id)}
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center border-2 border-[#1A1C19] ${
                      task.completed ? 'bg-[#E2FA96]' : 'bg-white'
                    }`}
                    aria-label={task.completed ? 'Tamamlanmadı yap' : 'Tamamlandı işaretle'}
                  >
                    {task.completed && <Check className="h-4 w-4 stroke-[3] text-[#1A1C19]" />}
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
                          task.completed ? 'bg-white text-[#8A8F86]' : 'bg-[#E2FA96] text-[#1A1C19]'
                        }`}
                      >
                        [{LGS_SUBJECT_SHORT[task.subject]}]
                      </span>
                      <span className="flex items-center gap-1 text-[11px] font-bold tabular-nums">
                        <Clock className="h-3 w-3" />
                        {formatTimeDot(task.time)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[10px] text-[#8A8F86] leading-snug">
                      {task.sourceNote}
                    </p>
                  </button>
                </div>
              ))}
            </div>
          )
        ) : (
          /* SAAT Görünümü (07:00 - 23:30) */
          <div className="brutal-card bg-white overflow-hidden">
            {HOURS.map((hour) => {
              const hLabel = `${String(hour).padStart(2, '0')}:00`;
              const slotStart = hour * 60;
              const slotEnd = (hour + 1) * 60;
              const routineHere = dayRoutine.filter(
                (r) => toMinutes(r.startTime) < slotEnd && toMinutes(r.endTime) > slotStart,
              );
              const tasksHere = dayTasks.filter((t) => {
                const tm = toMinutes(t.time);
                return tm >= slotStart && tm < slotEnd;
              });

              return (
                <div
                  key={hour}
                  className={`flex min-h-[44px] border-b border-[#1A1C19]/20 last:border-b-0 ${
                    routineHere.length > 0 && tasksHere.length === 0 ? 'hatch-bg' : 'bg-white'
                  }`}
                >
                  <div className="w-14 shrink-0 border-r-2 border-[#1A1C19] bg-[#FAFBF8] px-2 py-2 text-[10px] font-bold tabular-nums">
                    {formatTimeDot(hLabel)}
                  </div>
                  <div className="flex-1 px-2 py-1.5 space-y-1">
                    {routineHere.map((r) => (
                      <div
                        key={r.id}
                        className="inline-block border border-[#1A1C19]/50 bg-[#F0F0EC]/90 px-1.5 py-0.5 text-[10px] font-bold text-[#1A1C19]/75 mr-1"
                      >
                        {r.title} ({formatTimeDot(r.startTime)}–{formatTimeDot(r.endTime)})
                      </div>
                    ))}
                    {tasksHere.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => openEditModal(t)}
                        className={`block w-full border-2 border-[#1A1C19] px-2 py-1 text-left shadow-[2px_2px_0px_#1A1C19] ${
                          t.completed ? 'bg-[#F0F0EC] text-[#8A8F86] line-through' : 'bg-[#E2FA96]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                          <span className="truncate">{t.title}</span>
                          <span className="shrink-0 tabular-nums">{formatTimeDot(t.time)}</span>
                        </div>
                        <p className="truncate text-[9px] font-normal text-[#1A1C19]/80">
                          {t.subject} · {t.sourceNote}
                        </p>
                      </button>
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
        className="fixed bottom-0 left-1/2 z-30 w-full max-w-[430px] -translate-x-1/2 border-t-2 border-x-2 border-[#1A1C19] bg-white px-2.5 pb-2.5 pt-2"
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
          <h1 id="task-modal-title" className="font-pixel text-lg font-bold">
            {editingTask ? 'GÖREVİ DÜZENLE' : 'YENİ GÖREV EKLE'}
          </h1>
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
                onChange={(e) => setFormDuration(Number(e.target.value) || 35)}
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

          {!editingTask && (
            <label className="block">
              <span className="text-[10px] font-bold">TEKRARLA</span>
              <select
                value={formRepeat}
                onChange={(e) => setFormRepeat(e.target.value as RepeatRule)}
                className="mt-1 w-full border-2 border-[#1A1C19] bg-white px-2 py-1.5 text-xs"
              >
                <option value="none">Sadece bu gün</option>
                <option value="daily">Her gün (14 gün)</option>
                <option value="weekdays">Hafta içi (14 gün)</option>
                <option value="weekly">Haftada bir (2 hafta)</option>
              </select>
            </label>
          )}

          {editingTask && (
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  onStartFocus(editingTask);
                }}
                className="brutal-btn flex-1 flex items-center justify-center gap-1 bg-[#E2FA96] py-2 text-[11px] font-bold"
              >
                <Flame className="h-3.5 w-3.5" />
                ODAK BAŞLAT
              </button>
              <button
                type="button"
                onClick={() => {
                  app.deleteTask(editingTask.id);
                  setModalOpen(false);
                }}
                className="brutal-btn flex items-center justify-center gap-1 bg-white px-3 py-2 text-[11px] font-bold text-[#DC2626]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                SİL
              </button>
            </div>
          )}

          <button
            type="submit"
            className="brutal-btn w-full bg-[#1A1C19] py-2.5 text-xs font-bold text-[#E2FA96]"
          >
            {editingTask ? 'DEĞİŞİKLİKLERİ KAYDET' : 'PLANA EKLE'}
          </button>
        </form>
      </dialog>
    </div>
  );
}
