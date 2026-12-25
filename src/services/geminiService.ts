import { GoogleGenAI, type Interactions } from '@google/genai';
import {
  addDaysISO,
  calcEstimatedLgsScore,
  calcNet,
  calcTotalNet,
  daysUntil,
  formatTimeNow,
  LGS_SUBJECTS,
  RESOURCE_CATEGORY_LABELS,
  toLocalISODate,
} from '../data/lgsCurriculum';
import type {
  AppState,
  ChatMessage,
  LgsSubject,
  ResourceCategory,
  RoutineBlock,
  SubjectScore,
} from '../types/lala';
import type { AddTaskInput } from '../context/AppContext';

// gemini-2.5-flash kullanımdan kaldırıldığı için güncel hızlı varsayılan model gemini-helium kullanılır.
export const LALA_MODEL = 'gemini-helium';

const DAY_NAMES = ['', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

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
        .map((x) => `${x.name} [${RESOURCE_CATEGORY_LABELS[x.category]}]`)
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
  const tomorrow = addDaysISO(today, 1);
  const kalanGun = daysUntil(state.profile.examDate, now);

  const routineText =
    state.profile.routine.length === 0
      ? 'henüz okul/kurs saati girilmemiş'
      : state.profile.routine
          .map(
            (r) =>
              `- ${r.title} (${r.type}): ${r.days.map((d) => DAY_NAMES[d]).join(',')} ${r.startTime}-${r.endTime}`,
          )
          .join('\n');

  const formatTasks = (iso: string) => {
    const list = state.tasks
      .filter((t) => t.date === iso)
      .sort((a, b) => a.time.localeCompare(b.time));
    if (list.length === 0) return '  (planlı görev yok)';
    return list
      .map(
        (t) =>
          `  - [id:${t.id}] ${t.time} | ${t.subject} | ${t.title} | kaynak: ${t.sourceNote} | durum: ${t.completed ? 'TAMAMLANDI' : 'bekliyor'}`,
      )
      .join('\n');
  };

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
- plan oluştururken mutlaka öğrencinin aktif ana kaynak, yedek kaynak, meb kitabı ve fasiküllerinden uygun olanları görevin sourceNote alanına yaz.
- bir kitap bittiğinde otomatik yedek kaynağa geç.
- okul/dershane/özel ders saatleriyle çakışan veya öğrenciyi boğacak saatlere ağır görev koyma; saat geçse ertesi güne veya sabah/okul boş derslerine mantıklıca böl.
- görev, kaynak, deneme veya rutin değişikliği istendiğinde mutlaka ilgili aracı (tool) çağır.

sokratik fotoğraf çözümü:
- soru fotoğrafı geldiğinde direkt cevabı yapıştırma. kısa ve samimi bir ipucu verip öğrenciyle adım adım çöz.
- deneme karnesi / sonuç fotoğrafı gelirse sayıları okuyup log_lgs_mock_exam aracıyla kaydet.

anlık bağlam:
- gerçek tarih ve saat: ${today} ${formatTimeNow(now)}
- öğrenci: ${state.profile.name} | hedef: ${state.profile.targetSchool} (${state.profile.targetScore} puan)
- lgs tarihine kalan gün: ${kalanGun} (${state.profile.examDate})

okul / dershane / özel ders saatleri:
${routineText}

bugünkü görevler (${today}):
${formatTasks(today)}

yarınki görevler (${tomorrow}):
${formatTasks(tomorrow)}

ders bazlı kaynak envanteri:
${summarizeResources(state)}

son denemeler:
${examsText}`;
}

export const LALA_TOOLS: Interactions.Tool[] = [
  {
    type: 'function',
    name: 'manage_plan_tasks',
    description:
      'Belirli tarihe (YYYY-MM-DD) çalışma görevi ekler, günceller, tamamlandı işaretler, saat/gün kaydırır veya siler.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['add', 'update', 'complete', 'uncomplete', 'delete', 'move'],
          description: 'Yapılacak işlem.',
        },
        taskId: {
          type: 'string',
          description: 'Varsa hedef görevin id değeri.',
        },
        matchTitle: {
          type: 'string',
          description: 'taskId yoksa başlık veya ders eşleştirmesi için kısa ifade.',
        },
        date: {
          type: 'string',
          description: 'Hedef tarih YYYY-MM-DD.',
        },
        time: {
          type: 'string',
          description: 'Saat HH:MM (örn 19:45).',
        },
        title: {
          type: 'string',
          description: 'Görev başlığı.',
        },
        subject: {
          type: 'string',
          enum: LGS_SUBJECTS,
          description: 'LGS dersi.',
        },
        sourceNote: {
          type: 'string',
          description: 'Kullanılacak ana/yedek kaynak ve MEB kitabı notu.',
        },
        durationMin: {
          type: 'number',
          description: 'Tahmini süre (dakika).',
        },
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
        subject: {
          type: 'string',
          enum: [...LGS_SUBJECTS, 'Genel'],
        },
        resourceName: {
          type: 'string',
          description: 'Kaynak adı.',
        },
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
        enabled: {
          type: 'boolean',
          description: 'toggle_meb için aktif (true) veya pasif (false).',
        },
        note: {
          type: 'string',
        },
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
    description: 'Okul, dershane/kurs veya özel ders saatlerini ekler, günceller veya kaldırır.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['add', 'update', 'remove'] },
        title: { type: 'string' },
        type: { type: 'string', enum: ['okul', 'dershane', 'ozel_ders'] },
        days: {
          type: 'array',
          items: { type: 'number' },
          description: '1=Pazartesi ... 7=Pazar',
        },
        startTime: { type: 'string', description: 'HH:MM' },
        endTime: { type: 'string', description: 'HH:MM' },
      },
      required: ['action', 'title'],
    },
  },
];

export interface LalaToolExecutors {
  getState: () => AppState;
  addTask: (input: AddTaskInput) => void;
  updateTask: (id: string, patch: { date?: string; time?: string; title?: string; subject?: LgsSubject; sourceNote?: string; completed?: boolean; durationMin?: number }) => void;
  deleteTask: (id: string) => void;
  getSuggestedSourceNote: (subject: LgsSubject) => string;
  addResource: (input: { subject: LgsSubject | 'Genel'; name: string; category: ResourceCategory; status: 'aktif' | 'yedekte' | 'bitti'; note?: string }) => void;
  updateResource: (id: string, patch: { status?: 'aktif' | 'yedekte' | 'bitti'; category?: ResourceCategory; note?: string }) => void;
  promoteBackupToPrimary: (id: string) => void;
  toggleMebBook: (subject: LgsSubject, category: 'meb_ders' | 'meb_calisma' | 'meb_ornek', enabled?: boolean) => void;
  addMockExam: (exam: { name: string; date: string; scores: SubjectScore[]; weakTopics: string[]; notes?: string }) => void;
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

  if (name === 'manage_plan_tasks') {
    const action = String(args.action || 'add');
    if (action === 'add') {
      const subject = normalizeSubject(String(args.subject || 'Matematik'));
      const date = String(args.date || today);
      const time = String(args.time || '19:45');
      const title = String(args.title || `${subject} soru çözümü`);
      const sourceNote = String(
        args.sourceNote || executors.getSuggestedSourceNote(subject),
      );
      const durationMin = Number(args.durationMin) || 35;
      executors.addTask({ date, time, title, subject, sourceNote, durationMin });
      return {
        result: `Görev eklendi: ${date} ${time} ${subject} - ${title} (${sourceNote})`,
        badge: `PLAN + ${time} ${subject}`,
      };
    }

    const taskId = args.taskId ? String(args.taskId) : '';
    const matchText = String(args.matchTitle || args.title || args.subject || '').toLocaleLowerCase('tr-TR');
    const targetDate = args.date ? String(args.date) : '';
    const target =
      st.tasks.find((t) => taskId && t.id === taskId) ??
      st.tasks.find(
        (t) =>
          (!targetDate || t.date === targetDate || action === 'move') &&
          (t.title.toLocaleLowerCase('tr-TR').includes(matchText) ||
            t.subject.toLocaleLowerCase('tr-TR').includes(matchText)),
      ) ??
      st.tasks.find((t) => t.date === today && !t.completed);

    if (!target) {
      return { result: 'Eşleşen görev bulunamadı.', badge: 'PLAN KONTROL' };
    }

    if (action === 'complete') {
      executors.updateTask(target.id, { completed: true });
      return { result: `Tamamlandı: ${target.title}`, badge: `TAMAM ✓ ${target.subject}` };
    }
    if (action === 'uncomplete') {
      executors.updateTask(target.id, { completed: false });
      return { result: `Geri açıldı: ${target.title}`, badge: `GERİ ALINDI ${target.subject}` };
    }
    if (action === 'delete') {
      executors.deleteTask(target.id);
      return { result: `Silindi: ${target.title}`, badge: `SİLİNDİ ${target.subject}` };
    }
    const patch: Record<string, unknown> = {};
    if (args.date) patch.date = String(args.date);
    if (args.time) patch.time = String(args.time);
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
    const matchRes = st.resources.find(
      (r) =>
        r.subject === subject &&
        resName &&
        r.name.toLocaleLowerCase('tr-TR').includes(resName.toLocaleLowerCase('tr-TR')),
    );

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
        executors.updateResource(matchRes.id, { status: 'bitti', note: String(args.note || 'bitti') });
        const nextBackup = st.resources.find(
          (r) => r.subject === subject && r.id !== matchRes.id && r.category === 'yedek_kaynak' && r.status === 'yedekte',
        );
        if (matchRes.category === 'ana_kaynak' && nextBackup) {
          executors.promoteBackupToPrimary(nextBackup.id);
          return {
            result: `${matchRes.name} bitti yapıldı. Yedek "${nextBackup.name}" otomatik ana kaynak oldu.`,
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
    const examDate = String(args.date || today);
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
    const blockType =
      args.type === 'okul' || args.type === 'ozel_ders' ? args.type : 'dershane';
    const days =
      Array.isArray(args.days) && args.days.length > 0
        ? args.days.map(Number).filter((d) => d >= 1 && d <= 7)
        : [1, 2, 3, 4, 5];
    const startTime = String(args.startTime || '16:30');
    const endTime = String(args.endTime || '19:15');
    if (action === 'update' && existing) {
      executors.updateRoutineBlock(existing.id, { title: title.toLocaleUpperCase('tr-TR'), type: blockType, days, startTime, endTime });
      return { result: `${existing.title} güncellendi (${startTime}-${endTime}).`, badge: `RUTİN ${startTime}` };
    }
    executors.addRoutineBlock({ title: title.toLocaleUpperCase('tr-TR'), type: blockType, days, startTime, endTime });
    return { result: `${title} eklendi (${startTime}-${endTime}).`, badge: `RUTİN + ${startTime}` };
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
}): Promise<SendMessageResult> {
  const { apiKey, history, userText, imageDataUrl, executors } = params;
  const ai = new GoogleGenAI({ apiKey });
  const state = executors.getState();
  const systemInstruction = buildLalaSystemInstruction(state);

  const steps: Interactions.Step[] = [];
  // Son 16 mesajı bağlama al
  for (const m of history.slice(-16)) {
    if (m.role === 'user') {
      const content: Interactions.Content[] = [{ type: 'text', text: m.text || '(görsel)' }];
      steps.push({ type: 'user_input', content });
    } else {
      steps.push({ type: 'model_output', content: [{ type: 'text', text: m.text }] });
    }
  }

  const currentContent: Interactions.Content[] = [];
  const trimmedText = userText.trim();
  if (trimmedText) {
    currentContent.push({ type: 'text', text: trimmedText });
  } else if (imageDataUrl) {
    currentContent.push({
      type: 'text',
      text: 'bu fotoğraftaki lgs sorusuna veya deneme sonucuna bak. soruysa direkt cevabı söylemeden kısa ipucuyla adım adım çözelim, deneme sonucuyorsa log_lgs_mock_exam ile kaydet.',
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

  steps.push({ type: 'user_input', content: currentContent });

  const toolBadges: string[] = [];
  let finalText = '';

  for (let round = 0; round < 5; round++) {
    const response = await ai.interactions.create({
      model: LALA_MODEL,
      input: steps,
      system_instruction: systemInstruction,
      tools: LALA_TOOLS,
      store: false,
    });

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
    bubbles: splitLalaBubbles(finalText || 'hallettim, bir kontrol et istersen'),
    toolBadges,
  };
}

export async function testGeminiApiKey(
  apiKey: string,
): Promise<{ ok: boolean; message: string }> {
  const clean = apiKey.trim();
  if (!clean) {
    return { ok: false, message: 'önce api anahtarını gir.' };
  }
  try {
    const ai = new GoogleGenAI({ apiKey: clean });
    const resp = await ai.interactions.create({
      model: LALA_MODEL,
      input: 'sadece tek kelime yaz: hazır',
      store: false,
    });
    const txt = (resp.output_text ?? '').trim();
    return {
      ok: true,
      message: `bağlantı tamam (${LALA_MODEL})${txt ? ` — "${txt.slice(0, 24)}"` : ''}`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'bağlantı kurulamadı';
    return { ok: false, message: `hata: ${msg}` };
  }
}
