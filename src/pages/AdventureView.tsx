import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CalendarPlus,
  Flame,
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
  LGS_CURRICULUM,
  LGS_QUESTION_LIMITS,
  LGS_SUBJECT_SHORT,
  LGS_SUBJECTS,
  toLocalISODate,
} from '../data/lgsCurriculum';
import type { LgsSubject, PageRoute, PixelArtEntry, SubjectScore } from '../types/lala';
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
  const [chartMode, setChartMode] = useState<'net' | 'score'>('net');
  const [examModalOpen, setExamModalOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [selectedArt, setSelectedArt] = useState<PixelArtEntry | null>(null);

  const examDialogRef = useRef<HTMLDialogElement>(null);
  const artDialogRef = useRef<HTMLDialogElement>(null);

  const [examName, setExamName] = useState('');
  const [examDate, setExamDate] = useState(toLocalISODate());
  const [examScores, setExamScores] = useState<SubjectScore[]>(emptyScores);
  const [weakTopicSubject, setWeakTopicSubject] = useState<LgsSubject>('Matematik');
  const [weakTopicChoice, setWeakTopicChoice] = useState(LGS_CURRICULUM.Matematik[0]);
  const [weakTopics, setWeakTopics] = useState<string[]>([]);
  const [examNotes, setExamNotes] = useState('');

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
    setToast(msg);
    window.setTimeout(() => setToast(''), 2600);
  };

  const kalanGun = daysUntil(app.state.profile.examDate);

  const chartData = useMemo(
    () =>
      app.state.mockExams.map((ex, i) => ({
        name: ex.name.length > 10 ? `D${i + 1}` : ex.name,
        fullName: ex.name,
        net: calcTotalNet(ex.scores),
        score: calcEstimatedLgsScore(ex.scores),
      })),
    [app.state.mockExams],
  );

  // Son 12 haftalık (84 gün) çalışma ısı haritası
  const heatmapCells = useMemo(() => {
    const today = toLocalISODate();
    return Array.from({ length: 84 }, (_, idx) => {
      const iso = addDaysISO(today, idx - 83);
      const count = app.state.dailyActivity[iso] ?? 0;
      return { iso, count };
    });
  }, [app.state.dailyActivity]);

  const updateScore = (subject: LgsSubject, field: 'correct' | 'wrong', value: number) => {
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
    app.addMockExam({
      name: examName.trim() || `LGS Deneme ${app.state.mockExams.length + 1}`,
      date: examDate,
      scores: examScores,
      weakTopics,
      notes: examNotes.trim() || undefined,
    });
    setExamModalOpen(false);
    setExamName('');
    setExamScores(emptyScores());
    setWeakTopics([]);
    setExamNotes('');
    showToast('Deneme 3Y 1D hesabıyla kaydedildi!');
  };

  const previewNet = calcTotalNet(examScores);
  const previewScore = calcEstimatedLgsScore(examScores);

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFBF8] text-[#1A1C19] pb-8">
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
          onClick={() => setExamModalOpen(true)}
          className="brutal-btn flex h-9 items-center gap-1 bg-[#E2FA96] px-2.5 text-[10px] font-bold"
        >
          <Plus className="h-3.5 w-3.5" />
          DENEME
        </button>
      </header>

      <main className="px-3 py-3 space-y-4">
        {toast && (
          <div className="brutal-card bg-[#1A1C19] px-3 py-2 text-xs font-bold text-[#E2FA96]">
            {toast}
          </div>
        )}

        {/* LGS Geri Sayım & Hedef Lise */}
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

        {/* Grafik (Recharts — Siyah/Lime Retro) */}
        <section className="brutal-card bg-white p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="font-pixel text-base font-bold">GELİŞİM GRAFİĞİ</h2>
            <div className="flex border-2 border-[#1A1C19]">
              <button
                type="button"
                onClick={() => setChartMode('net')}
                className={`px-2 py-0.5 text-[10px] font-bold border-r-2 border-[#1A1C19] ${
                  chartMode === 'net' ? 'bg-[#1A1C19] text-[#E2FA96]' : 'bg-white'
                }`}
              >
                NET (90)
              </button>
              <button
                type="button"
                onClick={() => setChartMode('score')}
                className={`px-2 py-0.5 text-[10px] font-bold ${
                  chartMode === 'score' ? 'bg-[#1A1C19] text-[#E2FA96]' : 'bg-white'
                }`}
              >
                PUAN (500)
              </button>
            </div>
          </div>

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
                    domain={chartMode === 'net' ? [0, 90] : [200, 500]}
                    tick={{ fill: '#1A1C19', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                    stroke="#1A1C19"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#E2FA96',
                      border: '2px solid #1A1C19',
                      borderRadius: '2px',
                      fontSize: '11px',
                      fontFamily: 'JetBrains Mono',
                      boxShadow: '2px 2px 0px #1A1C19',
                    }}
                  />
                  <Line
                    type="linear"
                    dataKey={chartMode}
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

        {/* 12 Haftalık Çalışma Isı Haritası */}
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
          <div className="grid grid-flow-col grid-rows-7 gap-1 overflow-x-auto pb-1">
            {heatmapCells.map((cell) => {
              const bg =
                cell.count === 0
                  ? 'bg-[#F0F0EC]'
                  : cell.count === 1
                    ? 'bg-[#E2FA96]'
                    : cell.count === 2
                      ? 'bg-[#BFE65C]'
                      : cell.count === 3
                        ? 'bg-[#7EA624]'
                        : 'bg-[#1A1C19]';
              return (
                <div
                  key={cell.iso}
                  title={`${cell.iso}: ${cell.count} çalışma`}
                  className={`h-4 w-4 border border-[#1A1C19]/50 ${bg}`}
                />
              );
            })}
          </div>
        </section>

        {/* LGS Denemeleri Listesi */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-pixel text-lg font-bold">LGS DENEMELERİ (3Y 1D)</h2>
            <button
              type="button"
              onClick={() => setExamModalOpen(true)}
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
                    <div>
                      <p className="text-xs font-bold">{ex.name}</p>
                      <p className="text-[10px] text-[#8A8F86]">{ex.date}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-right">
                        <p className="border-2 border-[#1A1C19] bg-[#E2FA96] px-2 py-0.5 text-xs font-bold tabular-nums">
                          {totalNet} NET
                        </p>
                        <p className="mt-0.5 text-[10px] font-bold tabular-nums">~{est} PUAN</p>
                      </div>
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
                          showToast(`${count} eksik konu programa eklendi!`);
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
                    <span className="whitespace-nowrap">· {art.date}</span>
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Deneme Ekle Dialog */}
      <dialog
        ref={examDialogRef}
        aria-labelledby="exam-modal-title"
        onCancel={(e) => {
          e.preventDefault();
          setExamModalOpen(false);
        }}
        className="m-auto w-[calc(100%-1rem)] max-w-[410px] max-h-[92vh] border-2 border-[#1A1C19] bg-[#FAFBF8] p-0 text-[#1A1C19] shadow-[5px_5px_0px_#1A1C19] open:flex open:flex-col"
      >
        <div className="flex items-center justify-between border-b-2 border-[#1A1C19] bg-[#E2FA96] px-3 py-2.5">
          <h1 id="exam-modal-title" className="font-pixel text-lg font-bold">
            LGS DENEMESİ EKLE
          </h1>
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
                  onChange={(e) => updateScore(row.subject, 'correct', Number(e.target.value))}
                  aria-label={`${row.subject} doğru`}
                  className="w-full border border-[#1A1C19] bg-[#FAFBF8] px-1 py-0.5 text-center text-xs tabular-nums"
                />
                <input
                  type="number"
                  min={0}
                  max={LGS_QUESTION_LIMITS[row.subject]}
                  value={row.wrong}
                  onChange={(e) => updateScore(row.subject, 'wrong', Number(e.target.value))}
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

          {/* Yanlış konu etiketleme */}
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

          <button
            type="submit"
            className="brutal-btn w-full bg-[#1A1C19] py-2.5 text-xs font-bold text-[#E2FA96]"
          >
            DENEMEYİ KAYDET
          </button>
        </form>
      </dialog>

      {/* Galeri büyütme modalı */}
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
              <h1 id="art-modal-title" className="font-pixel text-base font-bold uppercase truncate">
                {selectedArt.title}
              </h1>
              <button
                type="button"
                onClick={() => setSelectedArt(null)}
                className="flex h-7 w-7 items-center justify-center border-2 border-[#1A1C19] bg-white"
                aria-label="Kapat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 flex flex-col items-center gap-2">
              <div className="border-2 border-[#1A1C19] p-2 bg-white">
                <PixelArtCanvas grid={selectedArt.grid} size={220} />
              </div>
              <p className="text-xs font-bold">
                {selectedArt.subject} · {selectedArt.durationMin} dk odak
              </p>
              <p className="text-[10px] text-[#8A8F86]">{selectedArt.date}</p>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
