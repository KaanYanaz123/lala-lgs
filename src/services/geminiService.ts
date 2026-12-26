import { GoogleGenAI, type Interactions } from '@google/genai';
import {
  addDaysISO,
  calcEstimatedLgsScore,
  calcNet,
  calcTotalNet,
  daysUntil,
  formatRoutineScheduleSummary,
  formatTimeNow,
  generateSmartLocalPlan,
  isValidISODate,
  LGS_SUBJECTS,
  normalizeHHMM,
  RESOURCE_CATEGORY_LABELS,
  ROUTINE_TYPE_LABELS,
  toLocalISODate,
} from '../data/lgsCurriculum';
import { loadChatImage } from './imageStore';
import type {
  AppState,
  ChatMessage,
  DayTimeSlot,
  LgsSubject,
  ResourceCategory,
  RoutineBlock,
  RoutineType,
  SubjectScore,
} from '../types/lala';
import type { AddTaskInput, BatchTaskInput } from '../context/AppContext';

// Birincil hızlı model + arka planda otomatik yedek zinciri (deprecated 2.5 kullanılmaz)
export const LALA_MODEL = 'gemini-helium';
const MODEL_FALLBACK_CHAIN: Array<{ model: string; thinkingLevel: 'low' | 'minimal' }> = [
  { model: 'gemini-helium', thinkingLevel: 'low' },
  { model: 'gemini-3.5-flash-lite', thinkingLevel: 'minimal' },
  { model: 'gemini-4-hydrogen', thinkingLevel: 'low' },
];

const REQUEST_TIMEOUT_MS = 20_000;

function normalizeSubject(raw: string | undefined): LgsSubject {
  const val = (raw ?? '').toLocaleLowerCase('tr-TR');
  if (val.includes('mat')) return 'Matematik';
  if (val.includes('fen')) return 'Fen Bilimleri';
  if (val.includes('türk') || val.includes('turk') || val.includes('para')) return 'Türkçe';
  if (val.includes('ink') || val.includes('tar')) return 'T.C. İnkılap';
  if (val.includes('din')) return 'Din Kültürü';
  if (val.includes('ing') || val.includes('eng')) return 'İngilizce';
  return 'Matematik';
}

function summarizeResources(state: AppState): string {
  const lines: string[] = [];
  for (const subject of LGS_SUBJECTS) {
    const items = state.resources.filter((r) => r.subject === subject);
    const active = items.filter((r) => r.status === 'aktif');
    const backup = items.filter((r) => r.status === 'yedekte');
    const done = items.filter((r) => r.status === 'bitti');
    const formatList = (arr: typeof items) =>
      arr
        .map((x) => {
          const prog = x.progressPct !== undefined ? ` %${x.progressPct}` : '';
          return `${x.name} [${RESOURCE_CATEGORY_LABELS[x.category]}${prog}]`;
        })
        .join(', ') || 'yok';
    lines.push(
      `- ${subject}: AKTİF=(${formatList(active)}) | YEDEK=(${formatList(backup)}) | BİTTİ=(${formatList(done)})`,
    );
  }
  const general = state.resources.filter((r) => r.subject === 'Genel');
  if (general.length > 0) {
    lines.push(
      `- Genel Denemeler: ${general.map((g) => `${g.name} (${g.status})`).join(', ')}`,
    );
  }
  return lines.join('\n');
}

export function buildLalaSystemInstruction(state: AppState, now: Date = new Date()): string {
  const today = toLocalISODate(now);
  const kalanGun = daysUntil(state.profile.examDate, now);

  const routineText =
    state.profile.routine.length === 0
      ? 'henüz okul/kurs/özel ders/deneme saati girilmemiş'
      : state.profile.routine
          .map(
            (r) =>
              `- ${r.title} (${ROUTINE_TYPE_LABELS[r.type]}): ${formatRoutineScheduleSummary(r)}`,
          )
          .join('\n');

  // 7 günlük pencere (dün .. +5 gün) böylece Lala tüm haftayı görür
  const weekSections: string[] = [];
  for (let d = -1; d <= 5; d++) {
    const iso = addDaysISO(today, d);
    const label = d === -1 ? 'DÜN' : d === 0 ? 'BUGÜN' : d === 1 ? 'YARIN' : iso;
    const list = state.tasks
      .filter((t) => t.date === iso)
      .sort((a, b) => a.time.localeCompare(b.time));
    if (list.length === 0) {
      if (d === 0 || d === 1) weekSections.push(`${label} (${iso}): (planlı görev yok)`);
    } else {
      const items = list
        .map(
          (t) =>
            `  - [id:${t.id}] ${t.time} | ${t.subject} | ${t.title} | kaynak: ${t.sourceNote} | ${t.completed ? 'TAMAMLANDI' : 'bekliyor'}`,
        )
        .join('\n');
      weekSections.push(`${label} (${iso}):\n${items}`);
    }
  }

  const recentExams = state.mockExams.slice(-4);
  const examsText =
    recentExams.length === 0
      ? 'henüz deneme kaydı yok'
      : recentExams
          .map((e) => {
            const totalNet = calcTotalNet(e.scores);
            const score = calcEstimatedLgsScore(e.scores);
            const detail = e.scores
              .map((s) => `${s.subject} ${calcNet(s.correct, s.wrong)}N`)
              .join(', ');
            return `- ${e.date} ${e.name}: Toplam ${totalNet}N (~${score} puan) [${detail}] | zayıf: ${e.weakTopics.join('; ') || 'yok'}`;
          })
          .join('\n');

  return `sen lala'sın. sadece 8. sınıf lgs'ye hazırlanan bir öğrencinin yapay zeka çalışma arkadaşısın.
yks, tyt, ayt veya üniversite sınavıyla ilgili hiçbir şey söyleme. sadece 6 lgs dersi vardır: türkçe (20), matematik (20), fen bilimleri (20), t.c. inkılap (10), din kültürü (10), ingilizce (10). toplam 90 soru ve 3 yanlış 1 doğruyu götürür kuralı geçerlidir.

konuşma ve kişilik kuralları (kesin uy):
- profesyonel veya kurumsal asistan dili yasak. sakin, zeki, gerçekçi, lafı uzatmayan bir çalışma arkadaşı gibi konuş.
- çoğunlukla küçük harf kullan.
- madde işaretli uzun listeler, kalın başlıklar, aşırı emoji veya yapay motivasyon klişeleri ("harikasın!", "başarabilirsin!", "muhteşem!") kesinlikle kullanma.
- yanıtını 1 veya 2 kısa baloncuk halinde ver ve baloncukları "|||" ile ayır. her baloncuk en fazla 2-3 kısa cümle olsun.
- referans üslup örnekleri:
  * "matematik bloğunu tamam işaretledim, olasılık ve çarpanlar zaten dikkat isteyen yerler, iyi giriş oldu ||| fen'i boş derste halletmek mantıklı, sınıf gürültülü olursa tek sayfa bile olur, orada takılma"
  * "okulda ara dersleri götür bence, inkılap din ingilizce kısa sorular, teneffüste bile birkaç sayfa gider. paragraf kafa isteyen iş, onu evde sabah 07:00'de yaparsın"
  * "yarına yazdım, 19:45 matematik 40 soru (meb kitabı dahil), 20:45 türkçe 20 soru, 21:25 fen 40 soru ||| bunlar kurs bitiminden sonra oturuyor. bu kadarı yeter, daha fazlasını koyarsam altından kalkılmaz"
  * "tamam, türkçede ana kaynağı intro yapalım o zaman, sinan kuzucu bittiyse boşuna tekrar etmenin anlamı yok. paragrafta da elindekilerden devam edersin"
  * "meb kitabını çözmen çok doğru, hocalar boşuna demiyor, soruları da tam sınav tarzı. matematikte meb + ana kaynak götür, gerisine gerek yok"

kaynak ve program zekası:
- birden fazla görevli günlük veya haftalık program istendiğinde TEK SEFERDE create_study_plan aracını çağır (tek tek manage_plan_tasks çağırma).
- tekil görev ekleme, tamamlama, kaydırma veya silme için manage_plan_tasks kullan.
- plan oluştururken mutlaka öğrencinin aktif ana kaynak, yedek kaynak, meb kitabı ve fasiküllerinden uygun olanları görevin sourceNote alanına yaz.
- bir kitap bittiğinde otomatik yedek kaynağa geç.
- okul/dershane/özel ders saatleriyle çakışan veya öğrenciyi boğacak saatlere ağır görev koyma; saat geçse ertesi güne veya sabah/okul boş derslerine mantıklıca böl.

sokratik fotoğraf çözümü:
- soru fotoğrafı geldiğinde direkt cevabı yapıştırma. kısa ve samimi bir ipucu verip öğrenciyle adım adım çöz.
- deneme karnesi / sonuç fotoğrafı gelirse sayıları okuyup log_lgs_mock_exam aracıyla kaydet.

anlık bağlam:
- gerçek tarih ve saat: ${today} ${formatTimeNow(now)}
- öğrenci: ${state.profile.name} | hedef: ${state.profile.targetSchool} (${state.profile.targetScore} puan)
- lgs tarihine kalan gün: ${kalanGun} (${state.profile.examDate})

okul / dershane / özel ders saatleri:
${routineText}

haftalık plan (dün + bugün + 5 gün):
${weekSections.join('\n')}

ders bazlı kaynak envanteri:
${summarizeResources(state)}

son denemeler:
${examsText}`;
}

export const LALA_TOOLS: Interactions.Tool[] = [
  {
    type: 'function',
    name: 'create_study_plan',
    description:
      'Tek seferde birden fazla LGS çalışma görevini günlük veya haftalık olarak programa toplu ekler. Okul/kurs saatleriyle çakışan saatler otomatik boş saate kaydırılır.',
    parameters: {
      type: 'object',
      properties: {
        tasks: {
          type: 'array',
          description: 'Eklenecek görev listesi (en fazla 25 görev).',
          items: {
            type: 'object',
            properties: {
              date: { type: 'string', description: 'YYYY-MM-DD' },
              time: { type: 'string', description: 'HH:MM (örn 19:45)' },
              title: { type: 'string', description: 'Kısa net görev başlığı' },
              subject: { type: 'string', enum: LGS_SUBJECTS },
              sourceNote: { type: 'string', description: 'Aktif ana/yedek + MEB kaynağı' },
              durationMin: { type: 'number', description: 'Tahmini süre (dk)' },
            },
            required: ['date', 'title', 'subject'],
          },
        },
      },
      required: ['tasks'],
    },
  },
  {
    type: 'function',
    name: 'manage_plan_tasks',
    description:
      'Tek bir çalışma görevini ekler, günceller, tamamlandı işaretler, saat/gün kaydırır veya siler.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['add', 'update', 'complete', 'uncomplete', 'delete', 'move'],
          description: 'Yapılacak işlem.',
        },
        taskId: { type: 'string', description: 'Varsa hedef görevin id değeri.' },
        matchTitle: {
          type: 'string',
          description: 'taskId yoksa başlık veya ders eşleştirmesi için kısa ifade.',
        },
        date: { type: 'string', description: 'Hedef tarih YYYY-MM-DD.' },
        time: { type: 'string', description: 'Saat HH:MM (örn 19:45).' },
        title: { type: 'string', description: 'Görev başlığı.' },
        subject: { type: 'string', enum: LGS_SUBJECTS, description: 'LGS dersi.' },
        sourceNote: {
          type: 'string',
          description: 'Kullanılacak ana/yedek kaynak ve MEB kitabı notu.',
        },
        durationMin: { type: 'number', description: 'Tahmini süre (dakika).' },
      },
      required: ['action'],
    },
  },
  {
    type: 'function',
    name: 'update_resource_inventory',
    description:
      'Ders bazlı kaynak ekler, bir kitabı bitti yapar, yedek kaynağı ana kaynak yapar veya MEB kitabını programa dahil eder/çıkarır.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['add', 'mark_finished', 'make_primary', 'toggle_meb', 'set_backup'],
        },
        subject: { type: 'string', enum: [...LGS_SUBJECTS, 'Genel'] },
        resourceName: { type: 'string', description: 'Kaynak adı.' },
        category: {
          type: 'string',
          enum: [
            'ana_kaynak',
            'yedek_kaynak',
            'meb_ders',
            'meb_calisma',
            'meb_ornek',
            'fasikul',
            'deneme_brans',
            'deneme_genel',
          ],
        },
        enabled: { type: 'boolean', description: 'toggle_meb için aktif/pasif.' },
        note: { type: 'string' },
      },
      required: ['action', 'subject'],
    },
  },
  {
    type: 'function',
    name: 'log_lgs_mock_exam',
    description:
      'LGS deneme sonucunu 6 dersin doğru/yanlış/boş sayılarıyla (3Y 1D hesabı) ve zayıf konularla kaydeder.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Deneme adı.' },
        date: { type: 'string', description: 'Tarih YYYY-MM-DD.' },
        turkceCorrect: { type: 'number' },
        turkceWrong: { type: 'number' },
        matCorrect: { type: 'number' },
        matWrong: { type: 'number' },
        fenCorrect: { type: 'number' },
        fenWrong: { type: 'number' },
        inkilapCorrect: { type: 'number' },
        inkilapWrong: { type: 'number' },
        dinCorrect: { type: 'number' },
        dinWrong: { type: 'number' },
        ingCorrect: { type: 'number' },
        ingWrong: { type: 'number' },
        weakTopics: {
          type: 'array',
          items: { type: 'string' },
          description: 'Örn ["Matematik: Olasılık", "Türkçe: Cümlenin Ögeleri"]',
        },
        notes: { type: 'string' },
      },
      required: ['name'],
    },
  },
  {
    type: 'function',
    name: 'update_student_schedule',
    description:
      'Okul, dershane/kurs, özel ders veya deneme sınavı saatlerini ekler, günceller veya kaldırır. Her gün farklı saat varsa daySchedules dizisiyle güne özel saat verilebilir.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['add', 'update', 'remove'] },
        title: { type: 'string' },
        type: { type: 'string', enum: ['okul', 'dershane', 'ozel_ders', 'deneme'] },
        days: {
          type: 'array',
          items: { type: 'number' },
          description: '1=Pazartesi ... 7=Pazar (tüm günler aynı saatse kullanılır)',
        },
        startTime: { type: 'string', description: 'Varsayılan başlangıç HH:MM' },
        endTime: { type: 'string', description: 'Varsayılan bitiş HH:MM' },
        daySchedules: {
          type: 'array',
          description: 'Her gün farklı saat olduğunda gün bazlı saat listesi.',
          items: {
            type: 'object',
            properties: {
              day: { type: 'number', description: '1=Pzt ... 7=Paz' },
              startTime: { type: 'string', description: 'HH:MM' },
              endTime: { type: 'string', description: 'HH:MM' },
            },
            required: ['day', 'startTime', 'endTime'],
          },
        },
      },
      required: ['action', 'title'],
    },
  },
];

export interface LalaToolExecutors {
  getState: () => AppState;
  addTask: (input: AddTaskInput) => void;
  addTasksBatch: (inputs: BatchTaskInput[], options?: { avoidConflicts?: boolean }) => { length: number };
  updateTask: (
    id: string,
    patch: {
      date?: string;
      time?: string;
      title?: string;
      subject?: LgsSubject;
      sourceNote?: string;
      completed?: boolean;
      durationMin?: number;
    },
  ) => void;
  setTaskCompleted: (id: string, completed: boolean) => void;
  deleteTask: (id: string) => void;
  getSuggestedSourceNote: (subject: LgsSubject) => string;
  addResource: (input: {
    subject: LgsSubject | 'Genel';
    name: string;
    category: ResourceCategory;
    status: 'aktif' | 'yedekte' | 'bitti';
    note?: string;
  }) => void;
  updateResource: (
    id: string,
    patch: { status?: 'aktif' | 'yedekte' | 'bitti'; category?: ResourceCategory; note?: string },
  ) => { promotedName?: string };
  promoteBackupToPrimary: (id: string) => void;
  toggleMebBook: (
    subject: LgsSubject,
    category: 'meb_ders' | 'meb_calisma' | 'meb_ornek',
    enabled?: boolean,
  ) => void;
  addMockExam: (exam: {
    name: string;
    date: string;
    scores: SubjectScore[];
    weakTopics: string[];
    notes?: string;
  }) => void;
  addRoutineBlock: (block: Omit<RoutineBlock, 'id'>) => void;
  updateRoutineBlock: (id: string, patch: Partial<RoutineBlock>) => void;
  deleteRoutineBlock: (id: string) => void;
}

function executeToolCall(
  name: string,
  args: Record<string, unknown>,
  executors: LalaToolExecutors,
): { result: string; badge: string } {
  const st = executors.getState();
  const today = toLocalISODate();

  if (name === 'create_study_plan') {
    const rawTasks = Array.isArray(args.tasks) ? args.tasks : [];
    const batch: BatchTaskInput[] = [];
    for (const item of rawTasks.slice(0, 25)) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const subject = normalizeSubject(String(obj.subject || 'Matematik'));
      const rawDate = String(obj.date || today);
      const date = isValidISODate(rawDate) ? rawDate : today;
      const time = obj.time ? normalizeHHMM(String(obj.time), '19:45') : undefined;
      const title = String(obj.title || `${subject} soru çözümü`).trim();
      if (!title) continue;
      const sourceNote = String(
        obj.sourceNote || executors.getSuggestedSourceNote(subject),
      );
      const durationMin = Number(obj.durationMin) || 35;
      batch.push({ date, time, title, subject, sourceNote, durationMin });
    }
    const added = executors.addTasksBatch(batch, { avoidConflicts: true });
    return {
      result: `${added.length} görev okul/kurs saatleriyle çakışmadan programa eklendi.`,
      badge: `PROGRAM +${added.length} GÖREV`,
    };
  }

  if (name === 'manage_plan_tasks') {
    const action = String(args.action || 'add');
    if (action === 'add') {
      const subject = normalizeSubject(String(args.subject || 'Matematik'));
      const rawDate = String(args.date || today);
      const date = isValidISODate(rawDate) ? rawDate : today;
      const time = normalizeHHMM(String(args.time || '19:45'), '19:45');
      const title = String(args.title || `${subject} soru çözümü`);
      const sourceNote = String(
        args.sourceNote || executors.getSuggestedSourceNote(subject),
      );
      const durationMin = Number(args.durationMin) || 35;
      executors.addTasksBatch([{ date, time, title, subject, sourceNote, durationMin }], {
        avoidConflicts: true,
      });
      return {
        result: `Görev eklendi: ${date} ${time} ${subject} - ${title} (${sourceNote})`,
        badge: `PLAN + ${time} ${subject}`,
      };
    }

    const taskId = args.taskId ? String(args.taskId).trim() : '';
    const matchText = String(args.matchTitle || args.title || args.subject || '')
      .trim()
      .toLocaleLowerCase('tr-TR');
    const targetDate =
      args.date && isValidISODate(String(args.date)) ? String(args.date) : '';

    // Güvenli eşleştirme: asla boş string veya kör fallback ile yanlış görevi silme
    let target = taskId ? st.tasks.find((t) => t.id === taskId) : undefined;
    if (!target && matchText) {
      target =
        st.tasks.find(
          (t) =>
            (!targetDate || t.date === targetDate || action === 'move') &&
            (t.title.toLocaleLowerCase('tr-TR').includes(matchText) ||
              t.subject.toLocaleLowerCase('tr-TR').includes(matchText)),
        ) ??
        st.tasks.find(
          (t) =>
            t.date === today &&
            (t.title.toLocaleLowerCase('tr-TR').includes(matchText) ||
              t.subject.toLocaleLowerCase('tr-TR').includes(matchText)),
        );
    }

    if (!target) {
      return {
        result: 'Eşleşen görev bulunamadı; öğrenciye hangi görevi kastettiğini kısaca sor.',
        badge: 'GÖREV BULUNAMADI',
      };
    }

    if (action === 'complete') {
      executors.setTaskCompleted(target.id, true);
      return { result: `Tamamlandı: ${target.title}`, badge: `TAMAM ✓ ${target.subject}` };
    }
    if (action === 'uncomplete') {
      executors.setTaskCompleted(target.id, false);
      return { result: `Geri açıldı: ${target.title}`, badge: `GERİ ALINDI ${target.subject}` };
    }
    if (action === 'delete') {
      executors.deleteTask(target.id);
      return { result: `Silindi: ${target.title}`, badge: `SİLİNDİ ${target.subject}` };
    }
    const patch: {
      date?: string;
      time?: string;
      title?: string;
      subject?: LgsSubject;
      sourceNote?: string;
      durationMin?: number;
    } = {};
    if (args.date && isValidISODate(String(args.date))) patch.date = String(args.date);
    if (args.time) patch.time = normalizeHHMM(String(args.time), target.time);
    if (args.title) patch.title = String(args.title);
    if (args.subject) patch.subject = normalizeSubject(String(args.subject));
    if (args.sourceNote) patch.sourceNote = String(args.sourceNote);
    if (args.durationMin) patch.durationMin = Number(args.durationMin);
    executors.updateTask(target.id, patch);
    return {
      result: `Güncellendi: ${target.title} -> ${JSON.stringify(patch)}`,
      badge: `GÜNCELLENDİ ${target.subject}`,
    };
  }

  if (name === 'update_resource_inventory') {
    const action = String(args.action || 'add');
    const rawSubject = String(args.subject || 'Matematik');
    const subject: LgsSubject | 'Genel' =
      rawSubject.toLocaleLowerCase('tr-TR') === 'genel'
        ? 'Genel'
        : normalizeSubject(rawSubject);
    const resName = String(args.resourceName || '').trim();
    const matchRes = resName
      ? st.resources.find(
          (r) =>
            r.subject === subject &&
            r.name.toLocaleLowerCase('tr-TR').includes(resName.toLocaleLowerCase('tr-TR')),
        )
      : undefined;

    if (action === 'toggle_meb' && subject !== 'Genel') {
      const cat =
        args.category === 'meb_ders' || args.category === 'meb_ornek'
          ? args.category
          : 'meb_calisma';
      const enabled = typeof args.enabled === 'boolean' ? args.enabled : true;
      executors.toggleMebBook(subject, cat, enabled);
      return {
        result: `${subject} ${RESOURCE_CATEGORY_LABELS[cat]} -> ${enabled ? 'aktif' : 'pasif'}`,
        badge: `MEB ${subject}`,
      };
    }

    if (action === 'mark_finished') {
      if (matchRes) {
        const res = executors.updateResource(matchRes.id, {
          status: 'bitti',
          note: String(args.note || 'bitti'),
        });
        if (res.promotedName) {
          return {
            result: `${matchRes.name} bitti yapıldı. Yedek "${res.promotedName}" otomatik ana kaynak oldu.`,
            badge: `YEDEK → ANA`,
          };
        }
        return { result: `${matchRes.name} bitti işaretlendi.`, badge: `BİTTİ: ${matchRes.name}` };
      }
      return { result: 'Kaynak bulunamadı.', badge: 'KAYNAK KONTROL' };
    }

    if (action === 'make_primary') {
      if (matchRes) {
        executors.promoteBackupToPrimary(matchRes.id);
        return { result: `${matchRes.name} ana kaynak yapıldı.`, badge: `ANA: ${resName}` };
      }
      if (resName && subject !== 'Genel') {
        executors.addResource({
          subject,
          name: resName,
          category: 'ana_kaynak',
          status: 'aktif',
          note: args.note ? String(args.note) : undefined,
        });
        return { result: `${resName} yeni ana kaynak olarak eklendi.`, badge: `ANA + ${subject}` };
      }
    }

    if (action === 'set_backup' && matchRes) {
      executors.updateResource(matchRes.id, { category: 'yedek_kaynak', status: 'yedekte' });
      return { result: `${matchRes.name} yedekte olarak işaretlendi.`, badge: `YEDEK: ${subject}` };
    }

    if (resName) {
      const cat = (args.category as ResourceCategory) || 'yedek_kaynak';
      executors.addResource({
        subject,
        name: resName,
        category: cat,
        status: cat === 'yedek_kaynak' ? 'yedekte' : 'aktif',
        note: args.note ? String(args.note) : undefined,
      });
      return { result: `${resName} (${subject}) eklendi.`, badge: `KAYNAK + ${subject}` };
    }
    return { result: 'Kaynak adı belirtilmedi.', badge: 'KAYNAK' };
  }

  if (name === 'log_lgs_mock_exam') {
    const clamp = (n: unknown, max: number) =>
      Math.max(0, Math.min(max, Math.round(Number(n) || 0)));
    const makeScore = (subject: LgsSubject, c: unknown, w: unknown, max: number): SubjectScore => {
      const correct = clamp(c, max);
      const wrong = clamp(w, max - correct);
      return { subject, correct, wrong, blank: Math.max(0, max - correct - wrong) };
    };
    const scores: SubjectScore[] = [
      makeScore('Türkçe', args.turkceCorrect, args.turkceWrong, 20),
      makeScore('Matematik', args.matCorrect, args.matWrong, 20),
      makeScore('Fen Bilimleri', args.fenCorrect, args.fenWrong, 20),
      makeScore('T.C. İnkılap', args.inkilapCorrect, args.inkilapWrong, 10),
      makeScore('Din Kültürü', args.dinCorrect, args.dinWrong, 10),
      makeScore('İngilizce', args.ingCorrect, args.ingWrong, 10),
    ];
    const weakTopics = Array.isArray(args.weakTopics)
      ? args.weakTopics.map(String).filter(Boolean)
      : [];
    const examName = String(args.name || 'LGS Denemesi');
    const examDate =
      args.date && isValidISODate(String(args.date)) ? String(args.date) : today;
    executors.addMockExam({
      name: examName,
      date: examDate,
      scores,
      weakTopics,
      notes: args.notes ? String(args.notes) : undefined,
    });
    const totalNet = calcTotalNet(scores);
    const est = calcEstimatedLgsScore(scores);
    return {
      result: `${examName} kaydedildi. Toplam net: ${totalNet}N, tahmini puan: ${est}.`,
      badge: `DENEME ${totalNet}N`,
    };
  }

  if (name === 'update_student_schedule') {
    const action = String(args.action || 'add');
    const title = String(args.title || 'PROGRAM');
    const existing = st.profile.routine.find((r) =>
      r.title.toLocaleLowerCase('tr-TR').includes(title.toLocaleLowerCase('tr-TR')),
    );
    if (action === 'remove' && existing) {
      executors.deleteRoutineBlock(existing.id);
      return { result: `${existing.title} programdan çıkarıldı.`, badge: `RUTİN - ${title}` };
    }
    const blockType: RoutineType =
      args.type === 'okul' || args.type === 'ozel_ders' || args.type === 'deneme'
        ? args.type
        : 'dershane';

    const dayTimes: Partial<Record<number, DayTimeSlot>> = {};
    const scheduleDays: number[] = [];

    if (Array.isArray(args.daySchedules) && args.daySchedules.length > 0) {
      for (const entry of args.daySchedules) {
        if (!entry || typeof entry !== 'object') continue;
        const obj = entry as Record<string, unknown>;
        const d = Number(obj.day);
        if (d < 1 || d > 7) continue;
        const s = normalizeHHMM(String(obj.startTime || '16:00'), '16:00');
        const e = normalizeHHMM(String(obj.endTime || '19:00'), '19:00');
        if (s < e) {
          dayTimes[d] = { startTime: s, endTime: e };
          if (!scheduleDays.includes(d)) scheduleDays.push(d);
        }
      }
    }

    const fallbackDays =
      Array.isArray(args.days) && args.days.length > 0
        ? args.days.map(Number).filter((d) => d >= 1 && d <= 7)
        : [1, 2, 3, 4, 5];
    const days = (scheduleDays.length > 0 ? scheduleDays : fallbackDays).sort((a, b) => a - b);

    const firstDaySlot = dayTimes[days[0]];
    const startTime = firstDaySlot?.startTime ?? normalizeHHMM(String(args.startTime || '16:30'), '16:30');
    const endTime = firstDaySlot?.endTime ?? normalizeHHMM(String(args.endTime || '19:15'), '19:15');
    for (const d of days) {
      if (!dayTimes[d]) dayTimes[d] = { startTime, endTime };
    }

    const payload: Omit<RoutineBlock, 'id'> = {
      title: title.toLocaleUpperCase('tr-TR'),
      type: blockType,
      days,
      startTime,
      endTime,
      dayTimes,
    };

    if (action === 'update' && existing) {
      executors.updateRoutineBlock(existing.id, payload);
      return {
        result: `${existing.title} güncellendi: ${formatRoutineScheduleSummary({ ...existing, ...payload })}.`,
        badge: `RUTİN ${startTime}`,
      };
    }
    executors.addRoutineBlock(payload);
    return {
      result: `${title} eklendi: ${formatRoutineScheduleSummary({ id: 'tmp', ...payload })}.`,
      badge: `RUTİN + ${ROUTINE_TYPE_LABELS[blockType].toLocaleUpperCase('tr-TR')}`,
    };
  }

  return { result: 'Bilinmeyen araç.', badge: 'ARAÇ' };
}

function dataUrlToInlineImage(dataUrl: string): { mime_type: string; data: string } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  return { mime_type: match[1], data: match[2] };
}

export function splitLalaBubbles(text: string): string[] {
  const cleaned = text
    .split('|||')
    .map((part) => part.trim())
    .filter(Boolean);
  if (cleaned.length > 0) return cleaned.slice(0, 4);
  const fallback = text.trim();
  return fallback ? [fallback] : ['tamamdır, buradayım'];
}

export function explainGeminiErrorTR(err: unknown): string {
  if (err instanceof DOMException && err.name === 'AbortError') {
    return 'istek durduruldu veya zaman aşımına uğradı, tekrar deneyebilirsin';
  }
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();
  if (lower.includes('abort') || lower.includes('timed out') || lower.includes('timeout')) {
    return 'yanıt 20 saniyede gelmedi (zaman aşımı). internetini kontrol edip tekrar dene';
  }
  if (lower.includes('api key') || lower.includes('401') || lower.includes('403') || lower.includes('permission')) {
    return 'api anahtarı geçersiz veya yetkisiz görünüyor. ayarlardan anahtarını kontrol et';
  }
  if (lower.includes('429') || lower.includes('quota') || lower.includes('rate limit') || lower.includes('resource_exhausted')) {
    return 'api hız/kota sınırına takıldık, birkaç saniye bekleyip tekrar gönder';
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
    return 'internete veya gemini sunucusuna ulaşılamadı, bağlantını kontrol et';
  }
  return `bağlantıda sorun çıktı (${raw.slice(0, 120) || 'bilinmeyen hata'})`;
}

/**
 * Geçmiş mesajları Interactions API'nin beklediği geçerli sıraya normalize eder:
 * - Başta `user_input` olmadan kalan yalnız `model_output` demo mesajları ayıklanır
 * - Ardışık aynı roldeki mesajlar birleştirilir
 * - Son gönderilen fotoğraf IndexedDB'den yüklenip Sokratik 2. tur için bağlamda tutulur
 */
async function buildNormalizedSteps(
  history: ChatMessage[],
  userText: string,
  imageDataUrl?: string,
): Promise<Interactions.Step[]> {
  const recent = history.slice(-14);

  // İlk kullanıcı mesajından önceki yalnız lala mesajlarını atla
  const firstUserIdx = recent.findIndex((m) => m.role === 'user');
  const trimmedHistory = firstUserIdx === -1 ? [] : recent.slice(firstUserIdx);

  // Son görselli kullanıcı mesajını bul (Sokratik çok turlu çözüm için)
  let latestHistoryImgIdx = -1;
  if (!imageDataUrl) {
    for (let i = trimmedHistory.length - 1; i >= 0; i--) {
      if (trimmedHistory[i].role === 'user' && (trimmedHistory[i].imageId || trimmedHistory[i].imageDataUrl)) {
        latestHistoryImgIdx = i;
        break;
      }
    }
  }

  const steps: Interactions.Step[] = [];
  for (let i = 0; i < trimmedHistory.length; i++) {
    const m = trimmedHistory[i];
    const stepType = m.role === 'user' ? 'user_input' : 'model_output';
    const content: Interactions.Content[] = [
      { type: 'text', text: m.text || '(görsel)' },
    ];

    if (i === latestHistoryImgIdx) {
      const resolvedUrl =
        m.imageDataUrl ?? (m.imageId ? await loadChatImage(m.imageId) : null);
      if (resolvedUrl) {
        const inline = dataUrlToInlineImage(resolvedUrl);
        if (inline) {
          content.push({ type: 'image', mime_type: inline.mime_type, data: inline.data });
        }
      }
    }

    const prev = steps[steps.length - 1];
    if (prev && prev.type === stepType && Array.isArray(prev.content)) {
      prev.content.push(...content);
    } else {
      steps.push({ type: stepType, content } as Interactions.Step);
    }
  }

  const currentContent: Interactions.Content[] = [];
  const trimmedText = userText.trim();
  if (trimmedText) {
    currentContent.push({ type: 'text', text: trimmedText });
  } else if (imageDataUrl) {
    currentContent.push({
      type: 'text',
      text: 'bu fotoğraftaki lgs sorusuna veya deneme sonucuna bak. soruysa direkt cevabı söylemeden kısa ipucuyla adım adım çözelim, deneme sonucuysa log_lgs_mock_exam ile kaydet.',
    });
  }
  if (imageDataUrl) {
    const inline = dataUrlToInlineImage(imageDataUrl);
    if (inline) {
      currentContent.push({
        type: 'image',
        mime_type: inline.mime_type,
        data: inline.data,
      });
    }
  }

  const prevLast = steps[steps.length - 1];
  if (prevLast && prevLast.type === 'user_input' && Array.isArray(prevLast.content)) {
    prevLast.content.push(...currentContent);
  } else {
    steps.push({ type: 'user_input', content: currentContent });
  }

  return steps;
}

async function createInteractionWithTimeout(params: {
  ai: GoogleGenAI;
  model: string;
  thinkingLevel: 'low' | 'minimal';
  steps: Interactions.Step[];
  systemInstruction: string;
  tools?: Interactions.Tool[];
  externalSignal?: AbortSignal;
}) {
  const { ai, model, thinkingLevel, steps, systemInstruction, tools, externalSignal } = params;
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const resp = await ai.interactions.create(
      {
        model,
        input: steps,
        system_instruction: systemInstruction,
        tools,
        generation_config: { thinking_level: thinkingLevel },
        store: false,
      },
      {
        timeout: REQUEST_TIMEOUT_MS,
        signal: controller.signal,
        retries: { strategy: 'none' },
      },
    );
    if (resp.status === 'failed' || resp.status === 'cancelled') {
      throw new Error(`Interaction ${resp.status}`);
    }
    return resp;
  } finally {
    window.clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

export interface SendMessageResult {
  bubbles: string[];
  toolBadges: string[];
}

export async function sendMessageToLala(params: {
  apiKey: string;
  history: ChatMessage[];
  userText: string;
  imageDataUrl?: string;
  executors: LalaToolExecutors;
  signal?: AbortSignal;
  onStatus?: (status: string) => void;
}): Promise<SendMessageResult> {
  const { apiKey, history, userText, imageDataUrl, executors, signal, onStatus } = params;
  const ai = new GoogleGenAI({ apiKey });
  const initialState = executors.getState();
  const systemInstruction = buildLalaSystemInstruction(initialState);
  const steps = await buildNormalizedSteps(history, userText, imageDataUrl);

  const toolBadges: string[] = [];
  let finalText = '';
  let activeModelIdx = 0;

  for (let round = 0; round < 4; round++) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    onStatus?.(round === 0 ? 'düşünüyor...' : 'yanıtı toparlıyor...');

    let response: Interactions.Interaction | null = null;
    let lastErr: unknown = null;

    // Arka planda otomatik yedek model geçişi
    for (let mIdx = activeModelIdx; mIdx < MODEL_FALLBACK_CHAIN.length; mIdx++) {
      const candidate = MODEL_FALLBACK_CHAIN[mIdx];
      if (mIdx > activeModelIdx) {
        onStatus?.('yedek modele geçiliyor...');
      }
      try {
        response = await createInteractionWithTimeout({
          ai,
          model: candidate.model,
          thinkingLevel: candidate.thinkingLevel,
          steps,
          systemInstruction,
          tools: LALA_TOOLS,
          externalSignal: signal,
        });
        activeModelIdx = mIdx;
        break;
      } catch (err) {
        lastErr = err;
        // Kullanıcı durdurduysa hemen çık, yedek deneme
        if (signal?.aborted) throw err;
        const msg = err instanceof Error ? err.message.toLowerCase() : '';
        if (msg.includes('401') || msg.includes('api key not valid')) {
          throw err;
        }
      }
    }

    if (!response) {
      throw lastErr ?? new Error('Model yanıt vermedi');
    }

    const respSteps = response.steps ?? [];
    steps.push(...respSteps);

    const fnCalls = respSteps.filter(
      (s): s is Interactions.FunctionCallStep => s.type === 'function_call',
    );

    if (fnCalls.length === 0) {
      finalText = response.output_text ?? '';
      break;
    }

    for (const call of fnCalls) {
      if (call.name === 'create_study_plan' || call.name === 'manage_plan_tasks') {
        onStatus?.('plan güncelleniyor...');
      } else if (call.name === 'update_resource_inventory') {
        onStatus?.('kaynaklar güncelleniyor...');
      } else if (call.name === 'log_lgs_mock_exam') {
        onStatus?.('deneme kaydediliyor...');
      } else {
        onStatus?.('program ayarlanıyor...');
      }

      const outcome = executeToolCall(
        call.name,
        (call.arguments ?? {}) as Record<string, unknown>,
        executors,
      );
      toolBadges.push(outcome.badge);
      steps.push({
        type: 'function_result',
        name: call.name,
        call_id: call.id,
        result: outcome.result,
      });
    }
  }

  return {
    bubbles: splitLalaBubbles(
      finalText ||
        (toolBadges.length > 0
          ? 'hallettim, planına ve kaynaklarına işledim, bir göz at'
          : 'tamamdır, buradayım'),
    ),
    toolBadges,
  };
}

/** Plan ekranındaki tek tık 'Lala'ya Program Oluşturt' sihirbazı */
export async function generatePlanWithLala(params: {
  apiKey: string;
  state: AppState;
  scope: 'today' | 'tomorrow' | 'week';
  startDate: string;
  focusSubject: LgsSubject | 'all';
  extraNote?: string;
  executors: LalaToolExecutors;
  signal?: AbortSignal;
}): Promise<{ addedCount: number; usedAi: boolean; summary: string }> {
  const { apiKey, state, scope, startDate, focusSubject, extraNote, executors, signal } = params;

  const scopeLabel =
    scope === 'today'
      ? `bugün (${startDate}) için`
      : scope === 'tomorrow'
        ? `yarın (${addDaysISO(startDate, 1)}) için`
        : `${startDate} tarihinden başlayarak 7 günlük haftalık`;
  const focusLabel = focusSubject === 'all' ? 'tüm 6 LGS dersini dengeli dağıtarak' : `özellikle ${focusSubject} ağırlıklı`;

  if (apiKey.trim()) {
    try {
      const beforeCount = executors.getState().tasks.length;
      const prompt = `${scopeLabel} ${focusLabel} okul/dershane/özel ders saatlerimle çakışmayan, aktif ana kaynak + meb kitaplarımı ve son deneme eksiklerimi kullanan gerçekçi bir LGS programı oluştur ve create_study_plan aracıyla hemen ekle.${
        extraNote?.trim() ? ` ek notum: ${extraNote.trim()}` : ''
      }`;
      const res = await sendMessageToLala({
        apiKey,
        history: [],
        userText: prompt,
        executors,
        signal,
      });
      const addedCount = Math.max(0, executors.getState().tasks.length - beforeCount);
      if (addedCount > 0) {
        return {
          addedCount,
          usedAi: true,
          summary: res.bubbles.join(' '),
        };
      }
    } catch (err) {
      if (signal?.aborted) throw err;
      // AI başarısız olursa çakışmasız akıllı yerel plana düş
    }
  }

  const localPlan = generateSmartLocalPlan({
    state,
    scope,
    startDate,
    focusSubject,
  });
  const added = executors.addTasksBatch(localPlan, { avoidConflicts: true });
  return {
    addedCount: added.length,
    usedAi: false,
    summary:
      added.length > 0
        ? `${added.length} görev okul/kurs ve mevcut planınla çakışmayan boş saatlere yerleştirildi.`
        : 'Seçili günler zaten dolu görünüyor, önce bazı saatleri boşaltabilirsin.',
  };
}

export async function testGeminiApiKey(
  apiKey: string,
): Promise<{ ok: boolean; message: string }> {
  const clean = apiKey.trim();
  if (!clean) {
    return { ok: false, message: 'önce api anahtarını gir.' };
  }
  const ai = new GoogleGenAI({ apiKey: clean });
  for (const candidate of MODEL_FALLBACK_CHAIN) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15_000);
    try {
      const resp = await ai.interactions.create(
        {
          model: candidate.model,
          input: 'sadece tek kelime yaz: hazır',
          generation_config: { thinking_level: candidate.thinkingLevel },
          store: false,
        },
        { timeout: 15_000, signal: controller.signal, retries: { strategy: 'none' } },
      );
      const txt = (resp.output_text ?? '').trim();
      return {
        ok: true,
        message: `bağlantı tamam${txt ? ` — "${txt.slice(0, 24)}"` : ''}`,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      if (msg.includes('401') || msg.includes('api key not valid')) {
        return { ok: false, message: explainGeminiErrorTR(err) };
      }
    } finally {
      window.clearTimeout(timer);
    }
  }
  return {
    ok: false,
    message: 'sunucuya bağlanılamadı — api anahtarını ve internetini kontrol et.',
  };
}
