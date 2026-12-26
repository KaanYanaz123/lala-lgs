import type {
  AppState,
  DayTimeSlot,
  LgsSubject,
  PlanTask,
  ResourceCategory,
  RoutineBlock,
  RoutineType,
  StudyResource,
  SubjectScore,
} from '../types/lala';

export const LGS_SUBJECTS: LgsSubject[] = [
  'Türkçe',
  'Matematik',
  'Fen Bilimleri',
  'T.C. İnkılap',
  'Din Kültürü',
  'İngilizce',
];

export const LGS_QUESTION_LIMITS: Record<LgsSubject, number> = {
  Türkçe: 20,
  Matematik: 20,
  'Fen Bilimleri': 20,
  'T.C. İnkılap': 10,
  'Din Kültürü': 10,
  İngilizce: 10,
};

export const LGS_SUBJECT_SHORT: Record<LgsSubject, string> = {
  Türkçe: 'TÜRKÇE',
  Matematik: 'MATEMATİK',
  'Fen Bilimleri': 'FEN BİLİMLERİ',
  'T.C. İnkılap': 'İNKILAP',
  'Din Kültürü': 'DİN KÜLTÜRÜ',
  İngilizce: 'İNGİLİZCE',
};

export const RESOURCE_CATEGORY_LABELS: Record<ResourceCategory, string> = {
  ana_kaynak: 'Ana Kaynak',
  yedek_kaynak: 'Yedek Kaynak',
  meb_ders: 'MEB Ders Kitabı',
  meb_calisma: 'MEB Çalışma Kitabı',
  meb_ornek: 'MEB Örnek Sorular',
  fasikul: 'Okul / Dershane Fasikülü',
  deneme_brans: 'Branş Denemesi',
  deneme_genel: 'Genel Karma Deneme',
};

export const LGS_CURRICULUM: Record<LgsSubject, string[]> = {
  Türkçe: [
    'Fiilimsiler (Eylemsiler)',
    'Sözcükte Anlam',
    'Cümlede Anlam',
    'Paragrafta Anlam ve Ana Düşünce',
    'Sözel Mantık ve Muhakeme',
    'Cümlenin Ögeleri',
    'Fiilde Çatı',
    'Cümle Türleri',
    'Yazım Kuralları',
    'Noktalama İşaretleri',
    'Metin Türleri ve Söz Sanatları',
    'Anlatım Bozuklukları',
  ],
  Matematik: [
    'Çarpanlar ve Katlar (EBOB-EKOK)',
    'Üslü İfadeler',
    'Kareköklü İfadeler',
    'Veri Analizi',
    'Basit Olayların Olma Olasılığı',
    'Cebirsel İfadeler ve Özdeşlikler',
    'Doğrusal Denklemler',
    'Eşitsizlikler',
    'Üçgenler',
    'Eşlik ve Benzerlik',
    'Dönüşüm Geometrisi',
    'Geometrik Cisimler',
  ],
  'Fen Bilimleri': [
    'Mevsimler ve İklim',
    'DNA ve Genetik Kod',
    'Basınç (Katı, Sıvı, Gaz)',
    'Madde ve Endüstri',
    'Basit Makineler',
    'Enerji Dönüşümleri ve Çevre Bilimi',
    'Elektrik Yükleri ve Elektrik Enerjisi',
  ],
  'T.C. İnkılap': [
    'Bir Kahraman Doğuyor',
    'Millî Uyanış: Bağımsızlık Yolunda Atılan Adımlar',
    'Millî Bir Destan: Ya İstiklal Ya Ölüm!',
    'Atatürkçülük ve Çağdaşlaşan Türkiye',
    'Demokratikleşme Çabaları',
    'Atatürk Dönemi Türk Dış Politikası',
    'Atatürk’ün Ölümü ve Sonrası',
  ],
  'Din Kültürü': [
    'Kader İnancı',
    'Zekât ve Sadaka',
    'Din ve Hayat',
    'Hz. Muhammed’in Örnekliği',
    'Kur’an-ı Kerim ve Özellikleri',
  ],
  İngilizce: [
    'Friendship',
    'Teen Life',
    'In the Kitchen',
    'On the Phone',
    'The Internet',
    'Adventures',
    'Tourism',
    'Chores',
    'Science',
    'Natural Forces',
  ],
};

export const TR_DAYS_SHORT = ['PAZ', 'PZT', 'SAL', 'ÇAR', 'PER', 'CUM', 'CMT'];
export const TR_MONTHS_UPPER = [
  'OCAK',
  'ŞUBAT',
  'MART',
  'NİSAN',
  'MAYIS',
  'HAZİRAN',
  'TEMMUZ',
  'AĞUSTOS',
  'EYLÜL',
  'EKİM',
  'KASIM',
  'ARALIK',
];

export function toLocalISODate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidISODate(val: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(val);
}

export function isValidHHMM(val: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(val);
}

export function normalizeHHMM(val: string, fallback = '19:45'): string {
  const cleaned = val.trim().replace('.', ':');
  const match = cleaned.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return fallback;
  const h = Math.min(23, Math.max(0, Number(match[1])));
  const m = Math.min(59, Math.max(0, Number(match[2])));
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function parseISODateLocal(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

export function formatDateTR(iso: string): string {
  if (!isValidISODate(iso)) return iso;
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

export function addDaysISO(iso: string, delta: number): string {
  const dt = parseISODateLocal(iso);
  dt.setDate(dt.getDate() + delta);
  return toLocalISODate(dt);
}

export function formatTimeDot(hhmm: string): string {
  return hhmm.replace(':', '.');
}

export function formatTimeNow(date: Date = new Date()): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function getDayOfWeekMon1(iso: string): number {
  const jsDay = parseISODateLocal(iso).getDay(); // 0=Paz..6=Cmt
  return jsDay === 0 ? 7 : jsDay; // 1=Pzt..7=Paz
}

export function toMinutesHHMM(hhmm: string): number {
  const [h, m] = normalizeHHMM(hhmm, '00:00').split(':').map(Number);
  return h * 60 + m;
}

export function fromMinutesHHMM(mins: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 55, Math.round(mins)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getNextLgsExamDate(from: Date = new Date()): string {
  const year = from.getFullYear();
  const candidate = new Date(year, 5, 7); // Haziran başı
  if (candidate.getTime() <= from.getTime() + 86400_000 * 3) {
    return `${year + 1}-06-06`;
  }
  return toLocalISODate(candidate);
}

export function daysUntil(targetIso: string, from: Date = new Date()): number {
  const today = parseISODateLocal(toLocalISODate(from));
  const target = parseISODateLocal(targetIso);
  // Math.round avoids DST off-by-one drift
  const diff = Math.round((target.getTime() - today.getTime()) / 86400_000);
  return Math.max(0, diff);
}

/** dailyActivity haritasından güncel ardışık gün serisini türetir */
export function calculateStreakDays(
  dailyActivity: Record<string, number>,
  todayIso: string = toLocalISODate(),
): number {
  let streak = 0;
  let cursor = todayIso;
  // Bugün henüz tamamlanan yoksa dünden geriye say (seri gün bitmeden kopmasın)
  if ((dailyActivity[cursor] ?? 0) <= 0) {
    cursor = addDaysISO(todayIso, -1);
  }
  for (let i = 0; i < 365; i++) {
    if ((dailyActivity[cursor] ?? 0) > 0) {
      streak += 1;
      cursor = addDaysISO(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

/** LGS 3 yanlış 1 doğruyu götürür kuralı */
export function calcNet(correct: number, wrong: number): number {
  const net = correct - wrong / 3;
  return Math.round(Math.max(0, net) * 100) / 100;
}

export function calcTotalNet(scores: SubjectScore[]): number {
  const total = scores.reduce((acc, s) => acc + calcNet(s.correct, s.wrong), 0);
  return Math.round(total * 100) / 100;
}

/**
 * 500 tam puan üzerinden tahmini LGS puanı:
 * Türkçe (20), Matematik (20), Fen (20) -> katsayı 4 (240 ağırlık)
 * İnkılap (10), Din (10), İngilizce (10) -> katsayı 1 (30 ağırlık)
 * Toplam ağırlık = 270 -> 100 + (ağırlıklı net / 270) * 400
 */
export function calcEstimatedLgsScore(scores: SubjectScore[]): number {
  const weights: Record<LgsSubject, number> = {
    Türkçe: 4,
    Matematik: 4,
    'Fen Bilimleri': 4,
    'T.C. İnkılap': 1,
    'Din Kültürü': 1,
    İngilizce: 1,
  };
  let weightedNet = 0;
  for (const s of scores) {
    weightedNet += calcNet(s.correct, s.wrong) * weights[s.subject];
  }
  const raw = 100 + (weightedNet / 270) * 400;
  return Math.round(Math.min(500, Math.max(100, raw)) * 10) / 10;
}

/** Ders için aktif ana kaynaklar (birden fazla olabilir) + MEB kitabı notu önerir */
export function suggestSourceNoteFromResources(
  resources: StudyResource[],
  subject: LgsSubject,
): string {
  const list = resources.filter((r) => r.subject === subject);
  const primaries = list.filter((r) => r.category === 'ana_kaynak' && r.status === 'aktif');
  const fallbackPrimary =
    primaries.length > 0
      ? primaries.slice(0, 2)
      : [
          list.find((r) => r.category === 'yedek_kaynak' && r.status === 'aktif') ??
            list.find((r) => r.category === 'yedek_kaynak' && r.status === 'yedekte'),
        ].filter((x): x is StudyResource => Boolean(x));
  const meb = list.find(
    (r) =>
      (r.category === 'meb_calisma' || r.category === 'meb_ornek') && r.status === 'aktif',
  );
  const parts: string[] = fallbackPrimary.map((p) => p.name.toLocaleLowerCase('tr-TR'));
  if (meb) {
    parts.push(
      meb.category === 'meb_ornek' ? 'meb örnek sorular' : 'meb çalışma kitabı',
    );
  }
  if (parts.length === 0) return 'ana kaynak + meb çalışma kitabı karışık';
  return parts.join(' + ');
}

export const ROUTINE_TYPE_LABELS: Record<RoutineType, string> = {
  okul: 'Okul',
  dershane: 'Dershane / Kurs',
  ozel_ders: 'Özel Ders',
  deneme: 'Deneme Sınavı',
};

const TR_DOW_MON1 = ['', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

/** Verilen haftanın günü (1=Pzt..7=Paz) için rutin bloğunun o güne özel saatini döndürür */
export function getRoutineTimeForDay(block: RoutineBlock, dow: number): DayTimeSlot {
  const override = block.dayTimes?.[dow];
  if (override && override.startTime && override.endTime) {
    return override;
  }
  return { startTime: block.startTime, endTime: block.endTime };
}

/** Rutin bloğunun gün bazlı saat özetini insan-okunur döndürür */
export function formatRoutineScheduleSummary(block: RoutineBlock): string {
  const sortedDays = [...block.days].sort((a, b) => a - b);
  if (sortedDays.length === 0) return '';
  const pairs = sortedDays.map((d) => {
    const slot = getRoutineTimeForDay(block, d);
    return { day: d, range: `${slot.startTime}–${slot.endTime}` };
  });
  const allSame = pairs.every((p) => p.range === pairs[0].range);
  if (allSame) {
    return `${sortedDays.map((d) => TR_DOW_MON1[d]).join(', ')} · ${pairs[0].range}`;
  }
  return pairs.map((p) => `${TR_DOW_MON1[p.day]} ${p.range}`).join(' · ');
}

/** Verilen gün için okul/kurs/özel ders/deneme ve mevcut görevlerle çakışmayan en uygun saati bulur */
export function findNextFreeSlot(params: {
  date: string;
  routine: RoutineBlock[];
  existingTasks: PlanTask[];
  durationMin: number;
  preferredTime?: string;
}): string | null {
  const { date, routine, existingTasks, durationMin, preferredTime } = params;
  const dow = getDayOfWeekMon1(date);
  const busy: Array<{ start: number; end: number }> = [];

  for (const r of routine) {
    if (!r.days.includes(dow)) continue;
    const slot = getRoutineTimeForDay(r, dow);
    const s = toMinutesHHMM(slot.startTime);
    const e = toMinutesHHMM(slot.endTime);
    if (e > s) busy.push({ start: s - 5, end: e + 10 }); // 10 dk geçiş payı
  }
  for (const t of existingTasks) {
    if (t.date !== date) continue;
    const s = toMinutesHHMM(t.time);
    const e = s + (t.durationMin ?? 35) + 10;
    busy.push({ start: s, end: e });
  }

  const isFree = (start: number) => {
    const end = start + durationMin;
    if (start < 6 * 60 + 30 || end > 23 * 60) return false;
    return !busy.some((b) => start < b.end && end > b.start);
  };

  if (preferredTime && isValidHHMM(preferredTime)) {
    const pref = toMinutesHHMM(preferredTime);
    if (isFree(pref)) return preferredTime;
  }

  // Öncelikli LGS çalışma pencereleri: akşam 19:30..22:15, öğleden sonra 15:30..19:15, sabah 07:00..08:15, hafta sonu gündüz 10:00..15:30
  const candidateStarts = [
    19 * 60 + 30,
    19 * 60 + 45,
    20 * 60 + 15,
    20 * 60 + 45,
    21 * 60 + 15,
    21 * 60 + 30,
    15 * 60 + 30,
    16 * 60 + 15,
    17 * 60 + 0,
    17 * 60 + 45,
    18 * 60 + 30,
    7 * 60 + 0,
    7 * 60 + 30,
    10 * 60 + 0,
    11 * 60 + 0,
    13 * 60 + 30,
    14 * 60 + 30,
    22 * 60 + 0,
  ];
  for (const cand of candidateStarts) {
    if (isFree(cand)) return fromMinutesHHMM(cand);
  }
  // 15 dakikalık tarama
  for (let m = 7 * 60; m <= 22 * 60 + 15; m += 15) {
    if (isFree(m)) return fromMinutesHHMM(m);
  }
  return null;
}

/** Akıllı yerel LGS program üretici (API anahtarı yokken veya fallback olarak çakışmasız plan üretir) */
export function generateSmartLocalPlan(params: {
  state: AppState;
  scope: 'today' | 'tomorrow' | 'week';
  startDate: string;
  focusSubject?: LgsSubject | 'all';
}): Array<Omit<PlanTask, 'id' | 'completed'>> {
  const { state, scope, startDate, focusSubject = 'all' } = params;
  const dayCount = scope === 'week' ? 7 : 1;
  const baseDate = scope === 'tomorrow' ? addDaysISO(startDate, 1) : startDate;

  // Zayıf konuları topla
  const weakQueue: Array<{ subject: LgsSubject; topic: string }> = [];
  for (const exam of [...state.mockExams].reverse()) {
    for (const wt of exam.weakTopics) {
      const [subRaw, ...rest] = wt.split(':');
      const sub = LGS_SUBJECTS.find((s) =>
        s.toLocaleLowerCase('tr-TR').includes((subRaw || '').trim().toLocaleLowerCase('tr-TR')),
      );
      if (sub && rest.length > 0) {
        weakQueue.push({ subject: sub, topic: rest.join(':').trim() });
      }
    }
  }

  const rotation: Array<{ subject: LgsSubject; topic: string; dur: number; pref: string }> = [
    { subject: 'Türkçe', topic: 'Paragraf + Sözel Mantık (20 soru)', dur: 25, pref: '07:00' },
    { subject: 'Matematik', topic: 'Yeni Nesil Soru Çözümü (35 soru)', dur: 45, pref: '19:45' },
    { subject: 'Fen Bilimleri', topic: 'Konu Tekrarı + 35 Soru', dur: 40, pref: '20:45' },
    { subject: 'T.C. İnkılap', topic: 'Ünite Özeti + 20 Soru', dur: 25, pref: '21:30' },
    { subject: 'İngilizce', topic: 'Kelime + 2 Test (20 soru)', dur: 25, pref: '21:30' },
    { subject: 'Din Kültürü', topic: 'Kavram Tekrarı + 20 Soru', dur: 25, pref: '21:30' },
  ];

  const created: Array<Omit<PlanTask, 'id' | 'completed'>> = [];
  const simulatedTasks: PlanTask[] = [...state.tasks];

  for (let d = 0; d < dayCount; d++) {
    const date = addDaysISO(baseDate, d);
    const dow = getDayOfWeekMon1(date);
    const isWeekend = dow === 6 || dow === 7;
    const perDayTarget = isWeekend ? 4 : 3;

    const picks: Array<{ subject: LgsSubject; title: string; dur: number; pref: string }> = [];

    const existingOnDay = simulatedTasks.filter((t) => t.date === date);
    const hasParagrafToday = existingOnDay.some((t) =>
      t.title.toLocaleLowerCase('tr-TR').includes('paragraf'),
    );

    // 1. Sabah paragraf (o gün zaten paragraf görevi yoksa)
    if (!hasParagrafToday && (focusSubject === 'all' || focusSubject === 'Türkçe')) {
      picks.push({
        subject: 'Türkçe',
        title: 'SABAH PARAGRAF RUTİNİ (20 SORU)',
        dur: 25,
        pref: isWeekend ? '10:00' : '07:00',
      });
    }

    // 2. Zayıf konu veya odak dersi
    if (focusSubject !== 'all') {
      const topics = LGS_CURRICULUM[focusSubject];
      const topic = topics[d % topics.length];
      picks.push({
        subject: focusSubject,
        title: `${topic} + 35 SORU`.toLocaleUpperCase('tr-TR'),
        dur: 45,
        pref: '19:45',
      });
    } else if (weakQueue.length > 0) {
      const w = weakQueue[d % weakQueue.length];
      picks.push({
        subject: w.subject,
        title: `EKSİK KONU: ${w.topic} + 30 SORU`.toLocaleUpperCase('tr-TR'),
        dur: 45,
        pref: isWeekend ? '11:00' : '19:45',
      });
    } else {
      const mTopic = LGS_CURRICULUM.Matematik[d % LGS_CURRICULUM.Matematik.length];
      picks.push({
        subject: 'Matematik',
        title: `${mTopic} + 35 SORU`.toLocaleUpperCase('tr-TR'),
        dur: 45,
        pref: '19:45',
      });
    }

    // 3. Fen veya ara dersler
    const extraSubjects: LgsSubject[] =
      d % 2 === 0
        ? ['Fen Bilimleri', 'T.C. İnkılap', 'İngilizce']
        : ['Matematik', 'Fen Bilimleri', 'Din Kültürü'];

    for (const sub of extraSubjects) {
      if (picks.length >= perDayTarget) break;
      if (picks.some((p) => p.subject === sub)) continue;
      const item = rotation.find((r) => r.subject === sub);
      const currTopic = LGS_CURRICULUM[sub][(d + 2) % LGS_CURRICULUM[sub].length];
      picks.push({
        subject: sub,
        title: `${currTopic} (${item?.topic ?? '30 soru'})`.toLocaleUpperCase('tr-TR'),
        dur: item?.dur ?? 35,
        pref: item?.pref ?? '20:45',
      });
    }

    for (const p of picks) {
      const slot = findNextFreeSlot({
        date,
        routine: state.profile.routine,
        existingTasks: simulatedTasks,
        durationMin: p.dur,
        preferredTime: p.pref,
      });
      if (!slot) continue;
      const newTask: Omit<PlanTask, 'id' | 'completed'> = {
        date,
        time: slot,
        title: p.title,
        subject: p.subject,
        sourceNote: suggestSourceNoteFromResources(state.resources, p.subject),
        durationMin: p.dur,
      };
      created.push(newTask);
      simulatedTasks.push({ ...newTask, id: `sim-${d}-${slot}`, completed: false });
    }
  }

  return created;
}

/** Deterministik tohumlu rastgele sayı üreticisi */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 16x16 prosedürel retro piksel sanat üreticisi (Odak Modu ödülü & Galeri) */
export function generatePixelArtwork(seedInput: string, subject: LgsSubject): string[][] {
  let seed = 0;
  for (let i = 0; i < seedInput.length; i++) {
    seed = (seed * 31 + seedInput.charCodeAt(i)) | 0;
  }
  const rand = mulberry32(seed);
  const bg = '#FFFFFF';
  const grid: string[][] = Array.from({ length: 16 }, () => Array(16).fill(bg));

  const ink = '#1A1C19';
  const lime = '#E2FA96';
  const soft = '#D6DEC8';
  const darkSoft = '#8A8F86';

  grid[1][1] = soft;
  grid[1][14] = soft;
  grid[14][1] = soft;
  grid[14][14] = soft;

  const setSym = (x: number, y: number, color: string) => {
    if (x < 0 || x > 15 || y < 0 || y > 15) return;
    grid[y][x] = color;
    grid[y][15 - x] = color;
  };

  if (subject === 'Matematik') {
    for (let y = 3; y <= 12; y++) {
      for (let x = 3; x <= 7; x++) {
        if (y === 3 || y === 12 || x === 3) setSym(x, y, ink);
        else if (rand() > 0.35) setSym(x, y, rand() > 0.45 ? lime : soft);
      }
    }
    setSym(5, 6, ink);
    setSym(6, 7, ink);
    setSym(7, 8, ink);
    setSym(6, 9, ink);
    setSym(5, 10, ink);
  } else if (subject === 'Fen Bilimleri') {
    for (let x = 6; x <= 7; x++) setSym(x, 2, ink);
    for (let y = 3; y <= 6; y++) {
      setSym(6, y, ink);
      setSym(7, y, lime);
    }
    for (let y = 7; y <= 12; y++) {
      const span = Math.min(5, y - 5);
      for (let x = 7 - span; x <= 7; x++) {
        if (x === 7 - span || y === 12) setSym(x, y, ink);
        else if (y >= 9) setSym(x, y, rand() > 0.25 ? lime : soft);
      }
    }
    if (rand() > 0.3) setSym(7, 1, lime);
    setSym(5, 1, darkSoft);
  } else if (subject === 'Türkçe') {
    for (let x = 2; x <= 7; x++) {
      setSym(x, 4, ink);
      setSym(x, 11, ink);
    }
    for (let y = 4; y <= 11; y++) {
      setSym(2, y, ink);
      setSym(7, y, ink);
      for (let x = 3; x <= 6; x++) {
        if (y === 6 || y === 8 || y === 10) setSym(x, y, rand() > 0.3 ? darkSoft : bg);
        else if (y === 5) setSym(x, y, lime);
      }
    }
    setSym(4, 12, lime);
    setSym(5, 12, ink);
    setSym(6, 12, ink);
    setSym(7, 12, ink);
  } else {
    for (let y = 3; y <= 12; y++) {
      for (let x = 3; x <= 7; x++) {
        const dist = Math.hypot(x - 7.5, y - 7.5);
        if (dist <= 5.2 && rand() > 0.32) {
          const r = rand();
          setSym(x, y, r > 0.6 ? ink : r > 0.25 ? lime : soft);
        }
      }
    }
  }

  for (let i = 0; i < 4; i++) {
    const sx = 2 + Math.floor(rand() * 5);
    const sy = 1 + Math.floor(rand() * 3);
    if (grid[sy][sx] === bg) setSym(sx, sy, rand() > 0.5 ? lime : darkSoft);
  }

  return grid;
}

function buildDemoActivity(todayIso: string): Record<string, number> {
  const activity: Record<string, number> = {};
  const rand = mulberry32(20261225);
  for (let i = 83; i >= 0; i--) {
    const d = addDaysISO(todayIso, -i);
    // Son 6 gün kesintisiz seri (ısı haritasıyla %100 tutarlı)
    if (i <= 5) {
      activity[d] = i === 0 ? 1 : (i % 3) + 1;
      continue;
    }
    if (i === 6) {
      activity[d] = 0;
      continue;
    }
    const r = rand();
    if (r < 0.18) activity[d] = 0;
    else if (r < 0.42) activity[d] = 1;
    else if (r < 0.7) activity[d] = 2;
    else if (r < 0.88) activity[d] = 3;
    else activity[d] = 4;
  }
  return activity;
}

export function createPresetRoutine(): RoutineBlock[] {
  return [
    {
      id: 'rt-okul',
      title: 'OKUL',
      type: 'okul',
      days: [1, 2, 3, 4, 5],
      startTime: '08:30',
      endTime: '15:10',
    },
    {
      id: 'rt-ozel',
      title: 'ÖZEL DERS',
      type: 'ozel_ders',
      days: [1, 2, 3],
      startTime: '16:00',
      endTime: '19:30',
      dayTimes: {
        1: { startTime: '16:00', endTime: '19:30' },
        2: { startTime: '17:00', endTime: '19:30' },
        3: { startTime: '18:00', endTime: '20:00' },
      },
    },
    {
      id: 'rt-deneme',
      title: 'PAZAR LGS DENEME',
      type: 'deneme',
      days: [7],
      startTime: '10:00',
      endTime: '12:50',
      dayTimes: {
        7: { startTime: '10:00', endTime: '12:50' },
      },
    },
  ];
}

export function createPresetResources(): StudyResource[] {
  return [
    // Matematik (Fotoğraf 1 — 10 kitap + MEB Ders & Örnek Sorular)
    { id: 'r-ma-1', subject: 'Matematik', name: 'Fenomen Matematik Soru Bankası A', category: 'ana_kaynak', status: 'aktif', progressPct: 0 },
    { id: 'r-ma-2', subject: 'Matematik', name: 'Fenomen Matematik Soru Bankası B', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-ma-3', subject: 'Matematik', name: 'Sinan Kuzucu 2027 LGS 8. Sınıf Matematik Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-ma-4', subject: 'Matematik', name: 'Sinan Kuzucu 2027 LGS 8. Sınıf Matematik Kazanımmatik Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-ma-5', subject: 'Matematik', name: 'Hız Yayınları 8. Sınıf Matematik Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-ma-6', subject: 'Matematik', name: 'Bilfen Pro & Test 8. Sınıf Matematik Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-ma-7', subject: 'Matematik', name: 'İntro 8. Sınıf Matematik Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-ma-8', subject: 'Matematik', name: '8. Sınıf Matematik Soru Bankası (Onur Halit Türkan)', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-ma-9', subject: 'Matematik', name: 'Regro 8. Sınıf Matematik LGS Tarzı Stratejik 15 Deneme', category: 'deneme_brans', status: 'aktif', solvedCount: 0, totalCount: 15, progressPct: 0 },
    { id: 'r-ma-10', subject: 'Matematik', name: 'MEB 8. Sınıf Matematik Ders Kitabı', category: 'meb_ders', status: 'aktif' },
    { id: 'r-ma-11', subject: 'Matematik', name: 'MEB 2027 Sayısal Matematik LGS Çalışma Kitabı', category: 'meb_calisma', status: 'aktif' },
    { id: 'r-ma-12', subject: 'Matematik', name: 'MEB Matematik Örnek Sorular', category: 'meb_ornek', status: 'aktif' },

    // Türkçe (Fotoğraf 2 — 17 kitap + MEB Ders & Örnek Sorular)
    { id: 'r-tr-1', subject: 'Türkçe', name: 'Fenomen Türkçe Soru Bankası A', category: 'ana_kaynak', status: 'aktif', progressPct: 0 },
    { id: 'r-tr-2', subject: 'Türkçe', name: 'Fenomen Türkçe Soru Bankası B', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-tr-3', subject: 'Türkçe', name: 'İntro 8. Sınıf Türkçe Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-tr-4', subject: 'Türkçe', name: 'Sinan Kuzucu 2027 LGS 8. Sınıf Türkçe Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-tr-5', subject: 'Türkçe', name: 'Ankara Yayıncılık 8. Sınıf Türkçe Güçlendiren Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-tr-6', subject: 'Türkçe', name: 'Tudem 8. Sınıf Beceri Temelli Türkçe Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-tr-7', subject: 'Türkçe', name: 'Fenomen Paragraf Soru Bankası A', category: 'yedek_kaynak', status: 'aktif', note: 'paragraf', progressPct: 0 },
    { id: 'r-tr-8', subject: 'Türkçe', name: 'Fenomen Paragraf Soru Bankası B', category: 'yedek_kaynak', status: 'yedekte', note: 'paragraf', progressPct: 0 },
    { id: 'r-tr-9', subject: 'Türkçe', name: 'Fenomen Her Güne Bir Paragraf', category: 'yedek_kaynak', status: 'aktif', note: 'günlük paragraf', progressPct: 0 },
    { id: 'r-tr-10', subject: 'Türkçe', name: 'Fenomen Anlam Bilgisi Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', note: 'anlam bilgisi', progressPct: 0 },
    { id: 'r-tr-11', subject: 'Türkçe', name: 'Fenomen Görsel, Grafik Tablo Okuma ve Sözel Mantık Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', note: 'sözel mantık & grafik', progressPct: 0 },
    { id: 'r-tr-12', subject: 'Türkçe', name: 'Sinan Kuzucu 2027 LGS 8. Sınıf Anlam Bilgisi Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', note: 'anlam bilgisi', progressPct: 0 },
    { id: 'r-tr-13', subject: 'Türkçe', name: 'Ankara Yayıncılık 8. Sınıf Paragraf Güçlendiren Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', note: 'paragraf', progressPct: 0 },
    { id: 'r-tr-14', subject: 'Türkçe', name: 'Gizli Yayınları 8. Sınıf Usta İşi Paragraf Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', note: 'paragraf', progressPct: 0 },
    { id: 'r-tr-15', subject: 'Türkçe', name: 'Sinan Kuzucu 2027 LGS 8. Sınıf Türkçe İlk Doz 20 Sarmal Deneme', category: 'deneme_brans', status: 'aktif', solvedCount: 0, totalCount: 20, progressPct: 0 },
    { id: 'r-tr-16', subject: 'Türkçe', name: 'Liderler Karması LGS Paragraf 20 Yayın 20 Deneme', category: 'deneme_brans', status: 'aktif', solvedCount: 0, totalCount: 20, progressPct: 0 },
    { id: 'r-tr-17', subject: 'Türkçe', name: 'MEB 8. Sınıf Türkçe Ders Kitabı', category: 'meb_ders', status: 'aktif' },
    { id: 'r-tr-18', subject: 'Türkçe', name: 'MEB 2027 Sözel Türkçe LGS Çalışma Kitabı', category: 'meb_calisma', status: 'aktif' },
    { id: 'r-tr-19', subject: 'Türkçe', name: 'MEB Türkçe Örnek Sorular', category: 'meb_ornek', status: 'aktif' },

    // Fen Bilimleri (Fotoğraf 4 — 13 kitap + MEB Ders & Örnek Sorular)
    { id: 'r-fe-1', subject: 'Fen Bilimleri', name: 'Fenomen Fen Bilimleri Soru Bankası A', category: 'ana_kaynak', status: 'aktif', progressPct: 0 },
    { id: 'r-fe-2', subject: 'Fen Bilimleri', name: 'Fenomen Fen Bilimleri Soru Bankası B', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-fe-3', subject: 'Fen Bilimleri', name: 'Mozaik 8. Sınıf Fen Bilimleri Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-fe-4', subject: 'Fen Bilimleri', name: 'Okyanus Master 8. Sınıf Fen Bilimleri Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-fe-5', subject: 'Fen Bilimleri', name: 'Sinan Kuzucu 2027 LGS 8. Sınıf Fen Bilimleri Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-fe-6', subject: 'Fen Bilimleri', name: 'Nitelik Süper 8 Fen Bilimleri Soru Kitabı', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-fe-7', subject: 'Fen Bilimleri', name: 'Son Viraj F1 8. Sınıf Fen Bilimleri Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-fe-8', subject: 'Fen Bilimleri', name: '8. Sınıf Premium Fen Bilimleri Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-fe-9', subject: 'Fen Bilimleri', name: 'Dinamo Predatör 8. Sınıf Fen Bilimleri Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-fe-10', subject: 'Fen Bilimleri', name: 'Fenomen Kurumsal Fen Bilimleri Fasikülleri (4. Fasikül)', category: 'fasikul', status: 'aktif', progressPct: 0 },
    { id: 'r-fe-11', subject: 'Fen Bilimleri', name: 'Altın Karma 8. Sınıf 22 Adet Konu Bazlı Fen Bilimleri Deneme Seti', category: 'deneme_brans', status: 'aktif', solvedCount: 0, totalCount: 22, progressPct: 0 },
    { id: 'r-fe-12', subject: 'Fen Bilimleri', name: 'Newton Kondisyon 8. Sınıf Fen Bilimleri Deneme', category: 'deneme_brans', status: 'aktif', progressPct: 0 },
    { id: 'r-fe-13', subject: 'Fen Bilimleri', name: 'MEB 8. Sınıf Fen Bilimleri Ders Kitabı', category: 'meb_ders', status: 'aktif' },
    { id: 'r-fe-14', subject: 'Fen Bilimleri', name: 'MEB 2027 Sayısal Fen Bilimleri LGS Çalışma Kitabı', category: 'meb_calisma', status: 'aktif' },
    { id: 'r-fe-15', subject: 'Fen Bilimleri', name: 'MEB Fen Bilimleri Örnek Sorular', category: 'meb_ornek', status: 'aktif' },

    // T.C. İnkılap (Fotoğraf 3 — 5 kitap + MEB Sözel Çalışma Kitabı + Ders & Örnek Sorular)
    { id: 'r-in-1', subject: 'T.C. İnkılap', name: 'Fenomen T.C. İnkılap Tarihi ve Atatürkçülük Soru Bankası', category: 'ana_kaynak', status: 'aktif', progressPct: 0 },
    { id: 'r-in-2', subject: 'T.C. İnkılap', name: 'Fenomen KOZ T.C. İnkılap Tarihi ve Atatürkçülük Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-in-3', subject: 'T.C. İnkılap', name: 'Ankara Yayıncılık 8. Sınıf T.C. İnkılap Tarihi Güçlendiren Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-in-4', subject: 'T.C. İnkılap', name: 'Nitelik Süper 8 T.C. İnkılap Tarihi Soru Kitabı', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-in-5', subject: 'T.C. İnkılap', name: '8. Sınıf T.C. İnkılap Tarihi Soru Bankası (Mustafa Yılmaz)', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-in-6', subject: 'T.C. İnkılap', name: 'MEB 8. Sınıf T.C. İnkılap Ders Kitabı', category: 'meb_ders', status: 'aktif' },
    { id: 'r-in-7', subject: 'T.C. İnkılap', name: 'MEB 2027 Sözel (İnkılap/Din/İngilizce) LGS Çalışma Kitabı', category: 'meb_calisma', status: 'aktif' },
    { id: 'r-in-8', subject: 'T.C. İnkılap', name: 'MEB T.C. İnkılap Örnek Sorular', category: 'meb_ornek', status: 'aktif' },

    // Din Kültürü (Fotoğraf 3 — 6 kitap + MEB Sözel Çalışma Kitabı + Ders & Örnek Sorular)
    { id: 'r-di-1', subject: 'Din Kültürü', name: 'Fenomen Din Kültürü ve Ahlak Bilgisi Soru Bankası', category: 'ana_kaynak', status: 'aktif', progressPct: 0 },
    { id: 'r-di-2', subject: 'Din Kültürü', name: 'Ankara Yayıncılık 8. Sınıf Din Kültürü Güçlendiren Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-di-3', subject: 'Din Kültürü', name: 'Günay Yayınları Zoom 8. Sınıf Din Kültürü Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-di-4', subject: 'Din Kültürü', name: 'KR Akademi Cebrail Hoca LGS Din Kültürü Video Ders Kitabı & Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-di-5', subject: 'Din Kültürü', name: 'Nitelik Süper 8 Din Kültürü ve Ahlak Bilgisi Soru Kitabı', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-di-6', subject: 'Din Kültürü', name: '8. Sınıf Din Kültürü ve Ahlak Bilgisi Soru Bankası (Muhammed Taha Kızılova)', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-di-7', subject: 'Din Kültürü', name: 'MEB 8. Sınıf Din Kültürü Ders Kitabı', category: 'meb_ders', status: 'aktif' },
    { id: 'r-di-8', subject: 'Din Kültürü', name: 'MEB 2027 Sözel (İnkılap/Din/İngilizce) LGS Çalışma Kitabı', category: 'meb_calisma', status: 'aktif' },
    { id: 'r-di-9', subject: 'Din Kültürü', name: 'MEB Din Kültürü Örnek Sorular', category: 'meb_ornek', status: 'aktif' },

    // İngilizce (Fotoğraf 3 — 4 kitap + MEB Sözel Çalışma Kitabı + Ders & Örnek Sorular)
    { id: 'r-en-1', subject: 'İngilizce', name: 'Kurmay More & More Fame 8 The Best English Test Book', category: 'ana_kaynak', status: 'aktif', progressPct: 0 },
    { id: 'r-en-2', subject: 'İngilizce', name: 'Karekök LGS İngilizce Soru Bankası', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-en-3', subject: 'İngilizce', name: '8. Sınıf English Test Book (Zeynep Koca)', category: 'yedek_kaynak', status: 'yedekte', progressPct: 0 },
    { id: 'r-en-4', subject: 'İngilizce', name: 'Bilfen 8. Sınıf İngilizce Konu Anlatımlı Föyler', category: 'fasikul', status: 'aktif', progressPct: 0 },
    { id: 'r-en-5', subject: 'İngilizce', name: 'MEB 8. Sınıf İngilizce Ders Kitabı', category: 'meb_ders', status: 'aktif' },
    { id: 'r-en-6', subject: 'İngilizce', name: 'MEB 2027 Sözel (İnkılap/Din/İngilizce) LGS Çalışma Kitabı', category: 'meb_calisma', status: 'aktif' },
    { id: 'r-en-7', subject: 'İngilizce', name: 'MEB İngilizce Örnek Sorular', category: 'meb_ornek', status: 'aktif' },
  ];
}

export function createDemoState(
  now: Date = new Date(),
  options: { onboarded?: boolean } = {},
): AppState {
  const today = toLocalISODate(now);
  const yesterday = addDaysISO(today, -1);
  const tomorrow = addDaysISO(today, 1);
  const tenDaysAgo = addDaysISO(today, -10);
  const twentyFourDaysAgo = addDaysISO(today, -24);
  const dailyActivity = buildDemoActivity(today);

  return {
    profile: {
      name: 'Deniz',
      targetSchool: 'İstanbul Erkek Lisesi',
      targetScore: 475,
      examDate: getNextLgsExamDate(now),
      onboarded: options.onboarded ?? true,
      routine: createPresetRoutine(),
    },
    apiKey: '',
    tasks: [
      {
        id: 't-today-1',
        date: today,
        time: '07:00',
        title: 'SABAH PARAGRAF RUTİNİ (20 SORU)',
        subject: 'Türkçe',
        sourceNote: 'fenomen her güne bir paragraf + fenomen paragraf a',
        completed: true,
        durationMin: 25,
      },
      {
        id: 't-today-2',
        date: today,
        time: '19:45',
        title: 'ÖZEL DERS KONU TEKRARI + 40 SORU',
        subject: 'Matematik',
        sourceNote: 'fenomen matematik a + meb 2027 çalışma kitabı',
        completed: false,
        durationMin: 45,
      },
      {
        id: 't-today-3',
        date: today,
        time: '20:45',
        title: 'CÜMLENİN ÖGELERİ + DİL BİLGİSİ',
        subject: 'Türkçe',
        sourceNote: 'fenomen türkçe a + meb 2027 çalışma kitabı',
        completed: false,
        durationMin: 35,
      },
      {
        id: 't-today-4',
        date: today,
        time: '21:25',
        title: 'BASINÇ VE DNA TEKRAR SORU ÇÖZÜMÜ',
        subject: 'Fen Bilimleri',
        sourceNote: 'fenomen fen bilimleri a + meb 2027 çalışma kitabı',
        completed: false,
        durationMin: 40,
      },
      {
        id: 't-yest-1',
        date: yesterday,
        time: '07:00',
        title: 'PARAGRAF 2 TEST (20 SORU)',
        subject: 'Türkçe',
        sourceNote: 'fenomen paragraf a',
        completed: true,
        durationMin: 25,
      },
      {
        id: 't-yest-2',
        date: yesterday,
        time: '19:45',
        title: 'OLASILIK + ÇARPANLAR PEKİŞTİRME',
        subject: 'Matematik',
        sourceNote: 'fenomen matematik a + meb örnek sorular',
        completed: true,
        durationMin: 45,
      },
      {
        id: 't-yest-3',
        date: yesterday,
        time: '21:00',
        title: 'MİLLİ UYANIŞ KISA TEKRAR',
        subject: 'T.C. İnkılap',
        sourceNote: 'fenomen inkılap + meb çalışma kitabı',
        completed: true,
        durationMin: 25,
      },
      {
        id: 't-tmr-1',
        date: tomorrow,
        time: '07:00',
        title: 'SABAH PARAGRAF + SÖZEL MANTIK',
        subject: 'Türkçe',
        sourceNote: 'fenomen görsel grafik sözel mantık + her güne bir paragraf',
        completed: false,
        durationMin: 25,
      },
      {
        id: 't-tmr-2',
        date: tomorrow,
        time: '20:15',
        title: 'CEBİRSEL İFADELER YENİ NESİL',
        subject: 'Matematik',
        sourceNote: 'fenomen matematik a + sinan kuzucu kazanımmatik',
        completed: false,
        durationMin: 45,
      },
      {
        id: 't-tmr-3',
        date: tomorrow,
        time: '21:15',
        title: 'ON THE PHONE KELİME + TEST',
        subject: 'İngilizce',
        sourceNote: 'more & more fame 8 + bilfen föyler',
        completed: false,
        durationMin: 25,
      },
    ],
    resources: createPresetResources(),
    mockExams: [
      {
        id: 'ex-1',
        name: 'Özdebir LGS Deneme 1',
        date: twentyFourDaysAgo,
        scores: [
          { subject: 'Türkçe', correct: 17, wrong: 2, blank: 1 },
          { subject: 'Matematik', correct: 13, wrong: 4, blank: 3 },
          { subject: 'Fen Bilimleri', correct: 16, wrong: 3, blank: 1 },
          { subject: 'T.C. İnkılap', correct: 9, wrong: 1, blank: 0 },
          { subject: 'Din Kültürü', correct: 9, wrong: 1, blank: 0 },
          { subject: 'İngilizce', correct: 8, wrong: 2, blank: 0 },
        ],
        weakTopics: [
          'Matematik: Kareköklü İfadeler',
          'Fen Bilimleri: Basınç (Katı, Sıvı, Gaz)',
          'Türkçe: Cümlenin Ögeleri',
        ],
        notes: 'matematikte süre son 15 dk sıkıştı.',
      },
      {
        id: 'ex-2',
        name: 'Pazar LGS Deneme 2',
        date: tenDaysAgo,
        scores: [
          { subject: 'Türkçe', correct: 18, wrong: 2, blank: 0 },
          { subject: 'Matematik', correct: 15, wrong: 3, blank: 2 },
          { subject: 'Fen Bilimleri', correct: 18, wrong: 1, blank: 1 },
          { subject: 'T.C. İnkılap', correct: 10, wrong: 0, blank: 0 },
          { subject: 'Din Kültürü', correct: 9, wrong: 1, blank: 0 },
          { subject: 'İngilizce', correct: 9, wrong: 1, blank: 0 },
        ],
        weakTopics: [
          'Matematik: Basit Olayların Olma Olasılığı',
          'Matematik: Kareköklü İfadeler',
          'Türkçe: Fiilde Çatı',
        ],
        notes: 'fen ve inkılap temiz geçti.',
      },
    ],
    messages: [
      {
        id: 'm-init-1',
        role: 'lala',
        text: 'kitaplığındaki tüm kaynakları ve özel ders + pazar deneme saatlerini kaydettim',
        timestamp: `${today}T07:28:00`,
        dateKey: today,
        timeLabel: '07:28',
      },
      {
        id: 'm-init-2',
        role: 'lala',
        text: 'pzt 16:00-19:30, sal 17:00-19:30, çar 18:00-20:00 özel ders ve pazar 10:00-12:50 deneme çakışmayacak şekilde planı kurarız',
        timestamp: `${today}T07:28:15`,
        dateKey: today,
        timeLabel: '07:28',
      },
      {
        id: 'm-init-3',
        role: 'lala',
        text: 'ayarlardan hangi kitabın bittiğini ya da ana kaynak olduğunu değiştirirsen programda direkt ona geçerim',
        timestamp: `${today}T07:28:25`,
        dateKey: today,
        timeLabel: '07:28',
      },
    ],
    gallery: [
      {
        id: 'gal-1',
        date: yesterday,
        subject: 'Matematik',
        durationMin: 40,
        title: 'olasılık bloğu',
        grid: generatePixelArtwork('olasılık-mat-1', 'Matematik'),
      },
      {
        id: 'gal-2',
        date: addDaysISO(today, -3),
        subject: 'Fen Bilimleri',
        durationMin: 25,
        title: 'dna ve basınç',
        grid: generatePixelArtwork('fen-basinc-2', 'Fen Bilimleri'),
      },
    ],
    firstSteps: [
      {
        id: 'fs-1',
        title: 'Yeni deneme sonucunu ekle',
        description: "Sonucunu Lala'ya yaz ya da fotoğrafını at, birlikte ekleyelim.",
        completed: false,
        targetRoute: 'chat',
      },
      {
        id: 'fs-2',
        title: 'Yedek kaynak ve MEB kitaplarını kontrol et',
        description: 'Biten kitapları işaretle ki program otomatik yedeğe geçsin.',
        completed: false,
        targetRoute: 'settings',
      },
    ],
    dailyActivity,
    streakDays: calculateStreakDays(dailyActivity, today),
  };
}
