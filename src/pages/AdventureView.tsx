import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarPlus,
  Download,
  Flame,
  Pencil,
  Plus,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import {
  addDaysISO,
  calcEstimatedLgsScore,
  calcNet,
  calcTotalNet,
  daysUntil,
  formatDateTR,
  getDayOfWeekMon1,
  LGS_CURRICULUM,
  LGS_QUESTION_LIMITS,
  LGS_SUBJECT_SHORT,
  LGS_SUBJECTS,
  toLocalISODate,
} from '../data/lgsCurriculum';
import type { LgsSubject, MockExam, PageRoute, PixelArtEntry, SubjectScore } from '../types/lala';
import { PixelArtCanvas } from '../components/PixelLala';

interface AdventureViewProps {
  onNavigate: (route: PageRoute) => void;
}

function emptyScores(): SubjectScore[] {
  return LGS_SUBJECTS.map((subject) => ({
    subject,
    correct: 0,
    wrong: 0,
    blank: LGS_QUESTION_LIMITS[subject],
  }));
}

export function AdventureView({ onNavigate }: AdventureViewProps) {
  const app = useApp();
  const [chartMode, setChartMode] = useState<'net' | 'score' | 'subject'>('net');
  const [chartSubject, setChartSubject] = useState<LgsSubject>('Matematik');
  const [examModalOpen, setExamModalOpen] = useState(false);
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const toastTimerRef = useRef<number | null>(null);
  const [selectedArt, setSelectedArt] = useState<PixelArtEntry | null>(null);
  const [selectedCell, setSelectedCell] = useState<{ iso: string; count: number } | null>(null);

  const examDialogRef = useRef<HTMLDialogElement>(null);
  const artDialogRef = useRef<HTMLDialogElement>(null);

  const [examName, setExamName] = useState('');
  const [examDate, setExamDate] = useState(toLocalISODate());
  const [examScores, setExamScores] = useState<SubjectScore[]>(emptyScores);
  const [weakTopicSubject, setWeakTopicSubject] = useState<LgsSubject>('Matematik');
  const [weakTopicChoice, setWeakTopicChoice] = useState(LGS_CURRICULUM.Matematik[0]);
  const [customWeakTopic, setCustomWeakTopic] = useState('');
  const [weakTopics, setWeakTopics] = useState<string[]>([]);
  const [examNotes, setExamNotes] = useState('');

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const dlg = examDialogRef.current;
    if (!dlg) return;
    if (examModalOpen && !dlg.open) dlg.showModal();
    else if (!examModalOpen && dlg.open) dlg.close();
  }, [examModalOpen]);

  useEffect(() => {
    const dlg = artDialogRef.current;
    if (!dlg) return;
    if (selectedArt && !dlg.open) dlg.showModal();
    else if (!selectedArt && dlg.open) dlg.close();
  }, [selectedArt]);

  const showToast = (msg: string) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2800);
  };

  const kalanGun = daysUntil(app.state.profile.examDate);

  const chartData = useMemo(
    () =>
      app.state.mockExams.map((ex, i) => {
        const subRow = ex.scores.find((s) => s.subject === chartSubject);
        return {
          name: `D${i + 1}`,
          fullName: `${ex.name} (${formatDateTR(ex.date)})`,
          net: calcTotalNet(ex.scores),
          score: calcEstimatedLgsScore(ex.scores),
          subjectNet: subRow ? calcNet(subRow.correct, subRow.wrong) : 0,
        };
      }),
    [app.state.mockExams, chartSubject],
  );

  // Tüm denemelerden en sık yanlış yapılan konuları topla
  const aggregatedWeakTopics = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ex of app.state.mockExams) {
      for (const wt of ex.weakTopics) {
        const key = wt.trim();
        if (!key) continue;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr-TR'))
      .slice(0, 8);
  }, [app.state.mockExams]);

  // Pazartesi–Pazar hizalı 12 haftalık (84 günlük) ısı haritası
  const heatmapCells = useMemo(() => {
    const today = toLocalISODate();
    const todayDow = getDayOfWeekMon1(today); // 1=Pzt..7=Paz
    const startOfCurrentWeek = addDaysISO(today, -(todayDow - 1));
    const startOfGrid = addDaysISO(startOfCurrentWeek, -11 * 7);
    return Array.from({ length: 84 }, (_, idx) => {
      const iso = addDaysISO(startOfGrid, idx);
      const isFuture = iso > today;
      const count = isFuture ? -1 : (app.state.dailyActivity[iso] ?? 0);
      return { iso, count, isFuture };
    });
  }, [app.state.dailyActivity]);

  const openNewExamModal = () => {
    setEditingExamId(null);
    setExamName('');
    setExamDate(toLocalISODate());
    setExamScores(emptyScores());
    setWeakTopics([]);
    setCustomWeakTopic('');
    setExamNotes('');
    setExamModalOpen(true);
  };

  const openEditExamModal = (ex: MockExam) => {
    setEditingExamId(ex.id);
    setExamName(ex.name);
    setExamDate(ex.date);
    setExamScores(ex.scores.map((s) => ({ ...s })));
    setWeakTopics([...ex.weakTopics]);
    setCustomWeakTopic('');
    setExamNotes(ex.notes ?? '');
    setExamModalOpen(true);
  };

  const updateScore = (subject: LgsSubject, field: 'correct' | 'wrong', rawVal: string) => {
    const value = rawVal === '' ? 0 : Number(rawVal);
    if (!Number.isFinite(value)) return;
    const limit = LGS_QUESTION_LIMITS[subject];
    setExamScores((prev) =>
      prev.map((row) => {
        if (row.subject !== subject) return row;
        const nextC = field === 'correct' ? Math.max(0, Math.min(limit, value)) : row.correct;
        const nextW =
          field === 'wrong'
            ? Math.max(0, Math.min(limit - nextC, value))
            : Math.min(row.wrong, limit - nextC);
        return { ...row, correct: nextC, wrong: nextW, blank: Math.max(0, limit - nextC - nextW) };
      }),
    );
  };

  const handleSaveExam = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: examName.trim() || `LGS Deneme ${app.state.mockExams.length + 1}`,
      date: examDate,
      scores: examScores,
      weakTopics,
      notes: examNotes.trim() || undefined,
    };
    if (editingExamId) {
      app.updateMockExam(editingExamId, payload);
      showToast('Deneme güncellendi!');
    } else {
      app.addMockExam(payload);
      showToast('Deneme 3Y 1D hesabıyla kaydedildi!');
    }
    setExamModalOpen(false);
  };

  const handleDownloadArtPng = (art: PixelArtEntry) => {
    const canvas = document.createElement('canvas');
    const scale = 20;
    canvas.width = 16 * scale;
    canvas.height = 16 * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    art.grid.forEach((row, y) => {
      row.forEach((col, x) => {
        ctx.fillStyle = col;
        ctx.fillRect(x * scale, y * scale, scale, scale);
      });
    });
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `lala-piksel-${art.date}.png`;
    link.click();
  };

  const previewNet = calcTotalNet(examScores);
  const previewScore = calcEstimatedLgsScore(examScores);

  const activeDataKey =
    chartMode === 'net' ? 'net' : chartMode === 'score' ? 'score' : 'subjectNet';
  const activeYDomain: [number, number] =
    chartMode === 'net'
      ? [0, 90]
      : chartMode === 'score'
        ? [100, 500]
        : [0, LGS_QUESTION_LIMITS[chartSubject]];

  return (
    <div className="flex min-h-dvh flex-col bg-[#FAFBF8] text-[#1A1C19] pb-8">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b-2 border-[#1A1C19] bg-[#FAFBF8] px-3 py-3">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="brutal-btn flex h-9 w-9 items-center justify-center bg-white"
          aria-label="Ana sayfaya dön"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="font-pixel text-2xl font-bold tracking-wide">SERÜVEN</h1>
        <button
          type="button"
          onClick={openNewExamModal}
          className="brutal-btn flex h-9 items-center gap-1 bg-[#E2FA96] px-2.5 text-[10px] font-bold"
        >
          <Plus className="h-3.5 w-3.5" />
          DENEME
        </button>
      </header>

      <main className="px-3 py-3 space-y-4">
        {toast && (
          <div className="brutal-card animate-toast-in bg-[#1A1C19] px-3 py-2 text-xs font-bold text-[#E2FA96]">
            {toast}
          </div>
        )}

        {/* LGS Geri Sayım & Seri */}
        <section className="grid grid-cols-3 gap-2">
          <div className="brutal-card col-span-2 bg-[#E2FA96] p-3">
            <p className="text-[10px] font-bold flex items-center gap-1">
              <Target className="h-3.5 w-3.5" />
              LGS GERİ SAYIM
            </p>
            <p className="mt-1 font-pixel text-4xl font-bold leading-none tabular-nums">
              {kalanGun} GÜN
            </p>
            <p className="mt-1.5 truncate text-[11px] font-bold">
              {app.state.profile.targetSchool} · {app.state.profile.targetScore} puan
            </p>
          </div>
          <div className="brutal-card bg-white p-3 flex flex-col justify-between">
            <p className="text-[10px] font-bold text-[#8A8F86]">SERİ</p>
            <p className="font-pixel text-3xl font-bold leading-none flex items-center gap-1 tabular-nums">
              <Flame className="h-6 w-6 fill-[#E2FA96]" />
              {app.state.streakDays}
            </p>
            <p className="text-[9px] font-bold text-[#8A8F86]">GÜN ÜST ÜSTE</p>
          </div>
        </section>

        {/* Grafik (Recharts — 3 Sekme: NET / PUAN / DERS BAZLI) */}
        <section className="brutal-card bg-white p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-pixel text-base font-bold">GELİŞİM GRAFİĞİ</h2>
            <div className="flex border-2 border-[#1A1C19]">
              {(
                [
                  { id: 'net', label: 'NET (90)' },
                  { id: 'score', label: 'PUAN' },
                  { id: 'subject', label: 'DERS' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChartMode(tab.id)}
                  className={`px-2 py-0.5 text-[10px] font-bold border-r-2 last:border-r-0 border-[#1A1C19] ${
                    chartMode === tab.id ? 'bg-[#1A1C19] text-[#E2FA96]' : 'bg-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {chartMode === 'subject' && (
            <div className="flex flex-wrap gap-1">
              {LGS_SUBJECTS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setChartSubject(s)}
                  className={`border border-[#1A1C19] px-2 py-0.5 text-[9px] font-bold ${
                    chartSubject === s ? 'bg-[#E2FA96]' : 'bg-[#FAFBF8]'
                  }`}
                >
                  {LGS_SUBJECT_SHORT[s]}
                </button>
              ))}
            </div>
          )}

          {chartData.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#8A8F86]">
              Grafik için ilk LGS denemeni ekle.
            </p>
          ) : (
            <div className="h-[190px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke="#D6DEC8" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#1A1C19', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                    stroke="#1A1C19"
                  />
                  <YAxis
                    domain={activeYDomain}
                    tick={{ fill: '#1A1C19', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                    stroke="#1A1C19"
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const item = payload[0];
                      const fullName =
                        (item.payload as { fullName?: string } | undefined)?.fullName ?? '';
                      const label =
                        chartMode === 'net'
                          ? 'Toplam Net'
                          : chartMode === 'score'
                            ? 'Tahmini Puan'
                            : `${chartSubject} Neti`;
                      return (
                        <div className="border-2 border-[#1A1C19] bg-[#E2FA96] px-2.5 py-1.5 text-[11px] font-bold shadow-[2px_2px_0px_#1A1C19]">
                          <p>{fullName}</p>
                          <p className="mt-0.5 tabular-nums">
                            {label}: {String(item.value ?? '')}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Line
                    type="linear"
                    dataKey={activeDataKey}
                    stroke="#1A1C19"
                    strokeWidth={3}
                    dot={{ r: 5, fill: '#E2FA96', stroke: '#1A1C19', strokeWidth: 2 }}
                    activeDot={{ r: 6, fill: '#1A1C19' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* En Çok Yanlış Yapılan Konular Özeti */}
        {aggregatedWeakTopics.length > 0 && (
          <section className="brutal-card bg-white p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-pixel text-base font-bold flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4" />
                EN ÇOK YANLIŞ YAPILAN KONULAR
              </h2>
            </div>
            <div className="space-y-1.5">
              {aggregatedWeakTopics.map(([topic, count]) => (
                <div
                  key={topic}
                  className="flex items-center justify-between gap-2 border border-[#1A1C19] bg-[#FAFBF8] px-2.5 py-1.5 text-[11px]"
                >
                  <span className="truncate font-bold">{topic}</span>
                  <span className="shrink-0 border border-[#1A1C19] bg-[#E2FA96] px-1.5 py-0.5 text-[9px] font-bold tabular-nums">
                    {count}× DENEME
                  </span>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                const topTopics = aggregatedWeakTopics.slice(0, 4).map(([t]) => t);
                const added = app.addTopicsListToPlan(topTopics);
                showToast(
                  added > 0
                    ? `${added} eksik konu boş saatlere eklendi!`
                    : 'Bu eksik konular zaten planında görünüyor.',
                );
              }}
              className="brutal-btn flex w-full items-center justify-center gap-1.5 bg-[#E2FA96] py-2 text-[10px] font-bold"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              ÖNCELİKLİ EKSİKLERİ PROGRAMA EKLE
            </button>
          </section>
        )}

        {/* 12 Haftalık Çalışma Isı Haritası (Pzt-Paz hizalı) */}
        <section className="brutal-card bg-white p-3">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-pixel text-base font-bold">SON 12 HAFTA</h2>
            <div className="flex items-center gap-1 text-[9px] font-bold text-[#8A8F86]">
              <span>AZ</span>
              <span className="h-2.5 w-2.5 border border-[#1A1C19] bg-[#F0F0EC]" />
              <span className="h-2.5 w-2.5 border border-[#1A1C19] bg-[#E2FA96]" />
              <span className="h-2.5 w-2.5 border border-[#1A1C19] bg-[#9FC938]" />
              <span className="h-2.5 w-2.5 border border-[#1A1C19] bg-[#1A1C19]" />
              <span>ÇOK</span>
            </div>
          </div>
          <div className="flex items-start gap-1.5">
            <div className="grid grid-rows-7 gap-1 pt-0.5 text-[8px] font-bold text-[#8A8F86] leading-4">
              <span>Pzt</span>
              <span />
              <span>Çar</span>
              <span />
              <span>Cum</span>
              <span />
              <span>Paz</span>
            </div>
            <div className="grid grid-flow-col grid-rows-7 gap-1 overflow-x-auto pb-1 flex-1">
              {heatmapCells.map((cell) => {
                const bg = cell.isFuture
                  ? 'bg-transparent border-dashed border-[#D6DEC8]'
                  : cell.count === 0
                    ? 'bg-[#F0F0EC] border-[#1A1C19]/40'
                    : cell.count === 1
                      ? 'bg-[#E2FA96] border-[#1A1C19]/60'
                      : cell.count === 2
                        ? 'bg-[#BFE65C] border-[#1A1C19]/70'
                        : cell.count === 3
                          ? 'bg-[#7EA624] border-[#1A1C19]/80'
                          : 'bg-[#1A1C19] border-[#1A1C19]';
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    disabled={cell.isFuture}
                    onClick={() => setSelectedCell({ iso: cell.iso, count: cell.count })}
                    title={cell.isFuture ? '' : `${formatDateTR(cell.iso)}: ${cell.count} çalışma`}
                    aria-label={`${formatDateTR(cell.iso)}: ${Math.max(0, cell.count)} çalışma`}
                    className={`h-4 w-4 border ${bg}`}
                  />
                );
              })}
            </div>
          </div>
          {selectedCell && (
            <p className="mt-1.5 text-[10px] font-bold text-[#1A1C19]">
              {formatDateTR(selectedCell.iso)}: {selectedCell.count} tamamlanan çalışma
            </p>
          )}
        </section>

        {/* LGS Denemeleri Listesi */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-pixel text-lg font-bold">LGS DENEMELERİ (3Y 1D)</h2>
            <button
              type="button"
              onClick={openNewExamModal}
              className="border-2 border-[#1A1C19] bg-white px-2 py-1 text-[10px] font-bold hover:bg-[#E2FA96]"
            >
              + EKLE
            </button>
          </div>

          {app.state.mockExams.length === 0 ? (
            <div className="brutal-card bg-white p-4 text-center text-xs text-[#8A8F86]">
              Henüz deneme kaydı yok.
            </div>
          ) : (
            [...app.state.mockExams].reverse().map((ex) => {
              const totalNet = calcTotalNet(ex.scores);
              const est = calcEstimatedLgsScore(ex.scores);
              return (
                <article key={ex.id} className="brutal-card bg-white p-3 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{ex.name}</p>
                      <p className="text-[10px] text-[#8A8F86]">{formatDateTR(ex.date)}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="text-right">
                        <p className="border-2 border-[#1A1C19] bg-[#E2FA96] px-2 py-0.5 text-xs font-bold tabular-nums">
                          {totalNet} NET
                        </p>
                        <p className="mt-0.5 text-[10px] font-bold tabular-nums">~{est} PUAN</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openEditExamModal(ex)}
                        className="p-1 text-[#8A8F86] hover:text-[#1A1C19]"
                        aria-label="Denemeyi düzenle"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => app.deleteMockExam(ex.id)}
                        className="p-1 text-[#8A8F86] hover:text-[#DC2626]"
                        aria-label="Denemeyi sil"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {ex.scores.map((s) => (
                      <div
                        key={s.subject}
                        className="border border-[#1A1C19] bg-[#FAFBF8] px-1.5 py-1 text-[10px]"
                      >
                        <p className="font-bold truncate">{LGS_SUBJECT_SHORT[s.subject]}</p>
                        <p className="tabular-nums text-[#8A8F86]">
                          {s.correct}D {s.wrong}Y ·{' '}
                          <span className="font-bold text-[#1A1C19]">
                            {calcNet(s.correct, s.wrong)}N
                          </span>
                        </p>
                      </div>
                    ))}
                  </div>

                  {ex.notes && (
                    <p className="border-l-2 border-[#1A1C19] bg-[#FAFBF8] px-2 py-1 text-[10px] text-[#1A1C19]/85">
                      Not: {ex.notes}
                    </p>
                  )}

                  {ex.weakTopics.length > 0 && (
                    <div className="space-y-1.5 pt-1 border-t border-dashed border-[#D6DEC8]">
                      <div className="flex flex-wrap gap-1">
                        {ex.weakTopics.map((wt, i) => (
                          <span
                            key={i}
                            className="border border-[#1A1C19] bg-[#F0F0EC] px-1.5 py-0.5 text-[9px] font-bold"
                          >
                            {wt}
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const count = app.addWeakTopicsToPlan(ex.id);
                          showToast(
                            count > 0
                              ? `${count} eksik konu çakışmadan programa eklendi!`
                              : 'Bu denemenin eksikleri zaten planında.',
                          );
                        }}
                        className="brutal-btn flex w-full items-center justify-center gap-1.5 bg-[#E2FA96] py-1.5 text-[10px] font-bold"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        EKSİKLERİ PROGRAMA EKLE
                      </button>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>

        {/* Piksel Galeri Duvarı */}
        <section className="space-y-2.5">
          <h2 className="font-pixel text-lg font-bold">PİKSEL GALERİ DUVARI</h2>
          {app.state.gallery.length === 0 ? (
            <div className="brutal-card bg-white p-4 text-center text-xs text-[#8A8F86]">
              Odak modunu bitirdikçe Lala&apos;nın çizdiği piksel resimler burada birikir.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {app.state.gallery.map((art) => (
                <button
                  key={art.id}
                  type="button"
                  onClick={() => setSelectedArt(art)}
                  className="brutal-card bg-white p-2 text-left hover:bg-[#FAFBF8]"
                >
                  <div className="border-2 border-[#1A1C19] p-1 bg-white">
                    <PixelArtCanvas grid={art.grid} size={140} className="mx-auto w-full h-auto" />
                  </div>
                  <p className="mt-1.5 truncate text-[11px] font-bold uppercase">{art.title}</p>
                  <p className="text-[9px] text-[#8A8F86] flex flex-wrap items-center gap-x-1">
                    <span>{art.subject}</span>
                    <span>· {art.durationMin} dk</span>
                    <span className="whitespace-nowrap">· {formatDateTR(art.date)}</span>
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Deneme Ekle / Düzenle Dialog */}
      <dialog
        ref={examDialogRef}
        aria-labelledby="exam-modal-title"
        onCancel={(e) => {
          e.preventDefault();
          setExamModalOpen(false);
        }}
        className="m-auto w-[calc(100%-1rem)] max-w-[410px] max-h-[92dvh] border-2 border-[#1A1C19] bg-[#FAFBF8] p-0 text-[#1A1C19] shadow-[5px_5px_0px_#1A1C19] open:flex open:flex-col"
      >
        <div className="flex items-center justify-between border-b-2 border-[#1A1C19] bg-[#E2FA96] px-3 py-2.5">
          <h2 id="exam-modal-title" className="font-pixel text-lg font-bold">
            {editingExamId ? 'LGS DENEMESİNİ DÜZENLE' : 'LGS DENEMESİ EKLE'}
          </h2>
          <button
            type="button"
            onClick={() => setExamModalOpen(false)}
            className="flex h-7 w-7 items-center justify-center border-2 border-[#1A1C19] bg-white"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSaveExam} className="flex-1 overflow-y-auto p-3 space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-[10px] font-bold">DENEME ADI</span>
              <input
                type="text"
                autoFocus
                required
                value={examName}
                onChange={(e) => setExamName(e.target.value)}
                placeholder="örn: Özdebir LGS 3"
                className="mt-1 w-full border-2 border-[#1A1C19] bg-white px-2 py-1.5 text-xs"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-bold">TARİH</span>
              <input
                type="date"
                required
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="mt-1 w-full border-2 border-[#1A1C19] bg-white px-2 py-1.5 text-xs"
              />
            </label>
          </div>

          <div className="border-2 border-[#1A1C19] bg-white divide-y divide-[#1A1C19]/20">
            <div className="grid grid-cols-[1.5fr_0.7fr_0.7fr_0.7fr] gap-1 bg-[#F0F0EC] px-2 py-1 text-[9px] font-bold">
              <span>DERS (MAX)</span>
              <span className="text-center">D</span>
              <span className="text-center">Y</span>
              <span className="text-right">NET</span>
            </div>
            {examScores.map((row) => (
              <div
                key={row.subject}
                className="grid grid-cols-[1.5fr_0.7fr_0.7fr_0.7fr] items-center gap-1 px-2 py-1.5 text-[11px]"
              >
                <span className="font-bold truncate">
                  {LGS_SUBJECT_SHORT[row.subject]}{' '}
                  <span className="text-[#8A8F86]">({LGS_QUESTION_LIMITS[row.subject]})</span>
                </span>
                <input
                  type="number"
                  min={0}
                  max={LGS_QUESTION_LIMITS[row.subject]}
                  value={row.correct}
                  onChange={(e) => updateScore(row.subject, 'correct', e.target.value)}
                  aria-label={`${row.subject} doğru`}
                  className="w-full border border-[#1A1C19] bg-[#FAFBF8] px-1 py-0.5 text-center text-xs tabular-nums"
                />
                <input
                  type="number"
                  min={0}
                  max={LGS_QUESTION_LIMITS[row.subject]}
                  value={row.wrong}
                  onChange={(e) => updateScore(row.subject, 'wrong', e.target.value)}
                  aria-label={`${row.subject} yanlış`}
                  className="w-full border border-[#1A1C19] bg-[#FAFBF8] px-1 py-0.5 text-center text-xs tabular-nums"
                />
                <span className="text-right font-bold tabular-nums">
                  {calcNet(row.correct, row.wrong)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between border-2 border-[#1A1C19] bg-[#E2FA96] px-3 py-2 text-xs font-bold tabular-nums">
            <span>TOPLAM: {previewNet} / 90 NET</span>
            <span>~{previewScore} PUAN</span>
          </div>

          {/* Yanlış konu etiketleme (müfredat + özel metin) */}
          <div className="border-2 border-[#1A1C19] bg-white p-2 space-y-1.5">
            <p className="text-[10px] font-bold">YANLIŞ / EKSİK KONU ETİKETİ</p>
            <div className="grid grid-cols-[1fr_1.4fr_auto] gap-1">
              <select
                value={weakTopicSubject}
                onChange={(e) => {
                  const s = e.target.value as LgsSubject;
                  setWeakTopicSubject(s);
                  setWeakTopicChoice(LGS_CURRICULUM[s][0]);
                }}
                className="border border-[#1A1C19] px-1 py-1 text-[10px]"
              >
                {LGS_SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={weakTopicChoice}
                onChange={(e) => setWeakTopicChoice(e.target.value)}
                className="border border-[#1A1C19] px-1 py-1 text-[10px]"
              >
                {LGS_CURRICULUM[weakTopicSubject].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const tag = `${weakTopicSubject}: ${weakTopicChoice}`;
                  if (!weakTopics.includes(tag)) setWeakTopics((p) => [...p, tag]);
                }}
                className="border border-[#1A1C19] bg-[#E2FA96] px-2 py-1 text-[10px] font-bold"
              >
                +
              </button>
            </div>
            <div className="flex gap-1">
              <input
                type="text"
                value={customWeakTopic}
                onChange={(e) => setCustomWeakTopic(e.target.value)}
                placeholder="veya özel eksik konu yaz..."
                className="flex-1 border border-[#1A1C19] bg-[#FAFBF8] px-2 py-1 text-[10px]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!customWeakTopic.trim()) return;
                  const tag = `${weakTopicSubject}: ${customWeakTopic.trim()}`;
                  if (!weakTopics.includes(tag)) setWeakTopics((p) => [...p, tag]);
                  setCustomWeakTopic('');
                }}
                className="border border-[#1A1C19] bg-white px-2 py-1 text-[10px] font-bold"
              >
                EKLE
              </button>
            </div>
            {weakTopics.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {weakTopics.map((wt) => (
                  <button
                    key={wt}
                    type="button"
                    onClick={() => setWeakTopics((p) => p.filter((x) => x !== wt))}
                    className="border border-[#1A1C19] bg-[#F0F0EC] px-1.5 py-0.5 text-[9px] font-bold"
                  >
                    {wt} ×
                  </button>
                ))}
              </div>
            )}
          </div>

          <label className="block">
            <span className="text-[10px] font-bold">DENEME NOTU (İSTEĞE BAĞLI)</span>
            <input
              type="text"
              value={examNotes}
              onChange={(e) => setExamNotes(e.target.value)}
              placeholder="örn: matematikte süre son 10 dk sıkıştı..."
              className="mt-1 w-full border-2 border-[#1A1C19] bg-white px-2 py-1.5 text-xs"
            />
          </label>

          <button
            type="submit"
            className="brutal-btn w-full bg-[#1A1C19] py-2.5 text-xs font-bold text-[#E2FA96]"
          >
            {editingExamId ? 'DEĞİŞİKLİKLERİ KAYDET' : 'DENEMEYİ KAYDET'}
          </button>
        </form>
      </dialog>

      {/* Galeri büyütme modalı (indirme + silme) */}
      <dialog
        ref={artDialogRef}
        aria-labelledby="art-modal-title"
        onCancel={(e) => {
          e.preventDefault();
          setSelectedArt(null);
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-[340px] border-2 border-[#1A1C19] bg-white p-0 text-[#1A1C19] shadow-[5px_5px_0px_#1A1C19]"
      >
        {selectedArt && (
          <div>
            <div className="flex items-center justify-between border-b-2 border-[#1A1C19] bg-[#E2FA96] px-3 py-2">
              <h2 id="art-modal-title" className="font-pixel text-base font-bold uppercase truncate">
                {selectedArt.title}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedArt(null)}
                className="flex h-7 w-7 items-center justify-center border-2 border-[#1A1C19] bg-white"
                aria-label="Kapat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 flex flex-col items-center gap-2.5">
              <div className="border-2 border-[#1A1C19] p-2 bg-white">
                <PixelArtCanvas grid={selectedArt.grid} size={220} />
              </div>
              <p className="text-xs font-bold">
                {selectedArt.subject} · {selectedArt.durationMin} dk odak
              </p>
              <p className="text-[10px] text-[#8A8F86]">{formatDateTR(selectedArt.date)}</p>
              <div className="flex w-full gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleDownloadArtPng(selectedArt)}
                  className="brutal-btn flex-1 flex items-center justify-center gap-1 bg-[#E2FA96] py-1.5 text-[10px] font-bold"
                >
                  <Download className="h-3.5 w-3.5" />
                  PNG İNDİR
                </button>
                <button
                  type="button"
                  onClick={() => {
                    app.deleteGalleryEntry(selectedArt.id);
                    setSelectedArt(null);
                    showToast('Çizim galeriden silindi.');
                  }}
                  className="brutal-btn flex items-center justify-center gap-1 bg-white px-3 py-1.5 text-[10px] font-bold text-[#DC2626]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  SİL
                </button>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
