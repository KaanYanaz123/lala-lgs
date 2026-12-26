import { useEffect, useRef, useState } from 'react';
import {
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
  LGS_SUBJECT_SHORT,
  LGS_SUBJECTS,
  RESOURCE_CATEGORY_LABELS,
  toLocalISODate,
} from '../data/lgsCurriculum';
import { testGeminiApiKey } from '../services/geminiService';
import type {
  LgsSubject,
  PageRoute,
  ResourceCategory,
  ResourceStatus,
  RoutineBlock,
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

  // Rutin ekleme / düzenleme
  const [editingRoutineId, setEditingRoutineId] = useState<string | null>(null);
  const [rtTitle, setRtTitle] = useState('');
  const [rtType, setRtType] = useState<'okul' | 'dershane' | 'ozel_ders'>('dershane');
  const [rtStart, setRtStart] = useState('16:30');
  const [rtEnd, setRtEnd] = useState('19:15');
  const [rtDays, setRtDays] = useState<number[]>([1, 3, 5]);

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

  const startEditRoutine = (rt: RoutineBlock) => {
    setEditingRoutineId(rt.id);
    setRtTitle(rt.title);
    setRtType(rt.type);
    setRtDays([...rt.days]);
    setRtStart(rt.startTime);
    setRtEnd(rt.endTime);
  };

  const handleSaveRoutine = () => {
    if (!rtTitle.trim() || rtDays.length === 0) {
      showNotice('Başlık ve en az 1 gün seç.');
      return;
    }
    if (rtStart >= rtEnd) {
      showNotice('Bitiş saati başlangıç saatinden sonra olmalı.');
      return;
    }
    const payload = {
      title: rtTitle.trim().toLocaleUpperCase('tr-TR'),
      type: rtType,
      days: rtDays,
      startTime: rtStart,
      endTime: rtEnd,
    };
    if (editingRoutineId) {
      app.updateRoutineBlock(editingRoutineId, payload);
      setEditingRoutineId(null);
      showNotice('Rutin bloğu güncellendi.');
    } else {
      app.addRoutineBlock(payload);
      showNotice('Rutin bloğu eklendi.');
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
          <div className="brutal-card bg-[#1A1C19] px-3 py-2 text-xs font-bold text-[#E2FA96]">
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

        {/* Okul / Dershane / Özel Ders Rutini */}
        <section className="brutal-card bg-white p-3 space-y-2.5">
          <h2 className="font-pixel text-base font-bold">OKUL / KURS RUTİNİ</h2>
          <div className="space-y-1.5">
            {app.state.profile.routine.map((rt) => (
              <div
                key={rt.id}
                className="flex items-center justify-between gap-2 border border-[#1A1C19] bg-[#FAFBF8] px-2.5 py-2 text-[11px]"
              >
                <div className="min-w-0">
                  <p className="font-bold truncate">{rt.title}</p>
                  <p className="text-[10px] text-[#8A8F86]">
                    {rt.days.map((d) => DAY_LABELS[d - 1]).join(', ')} · {rt.startTime}–
                    {rt.endTime}
                  </p>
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
            ))}
          </div>

          <div className="border-t border-dashed border-[#D6DEC8] pt-2 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold">
                {editingRoutineId ? 'RUTİNİ DÜZENLE' : 'YENİ RUTİN BLOĞU'}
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
                placeholder="örn: Fen Özel Ders"
                className="border-2 border-[#1A1C19] bg-[#FAFBF8] px-2 py-1 text-[11px]"
              />
              <select
                value={rtType}
                onChange={(e) => setRtType(e.target.value as 'okul' | 'dershane' | 'ozel_ders')}
                className="border-2 border-[#1A1C19] bg-[#FAFBF8] px-1.5 py-1 text-[11px]"
              >
                <option value="okul">Okul</option>
                <option value="dershane">Dershane / Kurs</option>
                <option value="ozel_ders">Özel Ders</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-1">
              {DAY_LABELS.map((lbl, idx) => {
                const dayNum = idx + 1;
                const active = rtDays.includes(dayNum);
                return (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() =>
                      setRtDays((prev) =>
                        prev.includes(dayNum)
                          ? prev.filter((d) => d !== dayNum)
                          : [...prev, dayNum].sort(),
                      )
                    }
                    className={`border border-[#1A1C19] px-1.5 py-0.5 text-[10px] font-bold ${
                      active ? 'bg-[#E2FA96]' : 'bg-white'
                    }`}
                  >
                    {lbl}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-[1fr_1fr_auto] gap-1.5">
              <input
                type="time"
                value={rtStart}
                onChange={(e) => setRtStart(e.target.value)}
                className="border-2 border-[#1A1C19] px-1.5 py-1 text-[11px]"
              />
              <input
                type="time"
                value={rtEnd}
                onChange={(e) => setRtEnd(e.target.value)}
                className="border-2 border-[#1A1C19] px-1.5 py-1 text-[11px]"
              />
              <button
                type="button"
                onClick={handleSaveRoutine}
                className="brutal-btn bg-[#E2FA96] px-2.5 py-1 text-[10px] font-bold"
              >
                {editingRoutineId ? 'GÜNCELLE' : '+ EKLE'}
              </button>
            </div>
          </div>
        </section>

        {/* Ders Bazlı Kaynak Kütüphanesi + İlerleme Takibi */}
        <section className="brutal-card bg-white p-3 space-y-3">
          <h2 className="font-pixel text-base font-bold flex items-center gap-1.5">
            <BookOpen className="h-4 w-4" />
            KAYNAK KÜTÜPHANESİ (LGS 6 DERS)
          </h2>

          <div className="flex flex-wrap gap-1 pb-1">
            {[...LGS_SUBJECTS, 'Genel' as const].map((sub) => (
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
                {sub === 'Genel' ? 'GENEL DENEME' : LGS_SUBJECT_SHORT[sub]}
              </button>
            ))}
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

          {/* Kaynak listesi + Çözülen/Toplam Test ve % İlerleme */}
          <div className="space-y-2">
            {subjectResources
              .filter(
                (r) =>
                  selectedSubject === 'Genel' ||
                  !['meb_ders', 'meb_calisma', 'meb_ornek'].includes(r.category),
              )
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
                              showNotice(`${res.name} ana kaynak yapıldı!`);
                            }}
                            className="ml-auto flex items-center gap-0.5 border border-[#1A1C19] bg-[#E2FA96] px-1.5 py-0.5 text-[9px] font-bold text-[#1A1C19]"
                          >
                            <ArrowUpCircle className="h-3 w-3" />
                            ANA YAP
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
