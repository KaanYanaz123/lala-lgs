import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  addDaysISO,
  calculateStreakDays,
  createDemoState,
  createPresetResources,
  createPresetRoutine,
  findNextFreeSlot,
  formatTimeNow,
  generatePixelArtwork,
  getDayOfWeekMon1,
  getNextLgsExamDate,
  isValidISODate,
  LGS_SUBJECTS,
  normalizeHHMM,
  suggestSourceNoteFromResources,
  toLocalISODate,
} from '../data/lgsCurriculum';
import {
  clearChatImages,
  deleteChatImage,
  saveChatImage,
} from '../services/imageStore';
import type {
  AppState,
  ChatMessage,
  LalaMood,
  LgsSubject,
  MockExam,
  PixelArtEntry,
  PlanTask,
  RepeatRule,
  ResourceCategory,
  ResourceStatus,
  RoutineBlock,
  StudentProfile,
  StudyResource,
} from '../types/lala';

const STORAGE_KEY = 'lala_lgs_state_v1';
const PRESET_REV_KEY = 'lala_lgs_preset_rev';
const CURRENT_PRESET_REV = '2026-12-26-user-books-schedule-v1';

export function makeId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function sanitizeImportedState(raw: unknown, keepApiKey: string): AppState | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = raw as Partial<AppState>;
  if (!parsed.profile || typeof parsed.profile !== 'object') return null;
  const fallback = createDemoState(new Date(), { onboarded: true });
  const today = toLocalISODate();
  const dailyActivity =
    parsed.dailyActivity && typeof parsed.dailyActivity === 'object'
      ? Object.fromEntries(
          Object.entries(parsed.dailyActivity).map(([k, v]) => [k, Math.max(0, Number(v) || 0)]),
        )
      : fallback.dailyActivity;

  const routine = Array.isArray(parsed.profile.routine)
    ? parsed.profile.routine.filter(
        (r): r is RoutineBlock =>
          Boolean(r && typeof r === 'object' && typeof r.title === 'string' && Array.isArray(r.days)),
      )
    : fallback.profile.routine;

  return {
    profile: {
      name: typeof parsed.profile.name === 'string' && parsed.profile.name.trim()
        ? parsed.profile.name.trim()
        : fallback.profile.name,
      targetSchool:
        typeof parsed.profile.targetSchool === 'string' && parsed.profile.targetSchool.trim()
          ? parsed.profile.targetSchool.trim()
          : fallback.profile.targetSchool,
      targetScore: Math.min(500, Math.max(100, Number(parsed.profile.targetScore) || 460)),
      examDate:
        typeof parsed.profile.examDate === 'string' && isValidISODate(parsed.profile.examDate)
          ? parsed.profile.examDate
          : fallback.profile.examDate,
      routine,
      onboarded:
        typeof parsed.profile.onboarded === 'boolean' ? parsed.profile.onboarded : true,
    },
    apiKey:
      typeof parsed.apiKey === 'string' && parsed.apiKey.trim()
        ? parsed.apiKey.trim()
        : keepApiKey,
    tasks: Array.isArray(parsed.tasks) ? parsed.tasks : fallback.tasks,
    resources: Array.isArray(parsed.resources) ? parsed.resources : fallback.resources,
    mockExams: Array.isArray(parsed.mockExams) ? parsed.mockExams : fallback.mockExams,
    messages: Array.isArray(parsed.messages) ? parsed.messages : fallback.messages,
    gallery: Array.isArray(parsed.gallery) ? parsed.gallery : fallback.gallery,
    firstSteps: Array.isArray(parsed.firstSteps) ? parsed.firstSteps : fallback.firstSteps,
    dailyActivity,
    streakDays: calculateStreakDays(dailyActivity, today),
  };
}

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(PRESET_REV_KEY, CURRENT_PRESET_REV);
      return createDemoState(new Date(), { onboarded: true });
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    let sanitized = sanitizeImportedState(parsed, '');
    if (!sanitized) {
      localStorage.setItem(PRESET_REV_KEY, CURRENT_PRESET_REV);
      return createDemoState(new Date(), { onboarded: true });
    }
    // Fotoğraflardan yüklenen yeni kitaplık ve özel ders/deneme saatlerini mevcut tarayıcılara tek seferlik uygula
    // (API anahtarı, sohbet geçmişi, denemeler ve profil bilgileri korunur)
    if (localStorage.getItem(PRESET_REV_KEY) !== CURRENT_PRESET_REV) {
      const existingSchool = sanitized.profile.routine.find((r) => r.type === 'okul');
      const presetRoutine = createPresetRoutine().map((r) =>
        r.type === 'okul' && existingSchool ? existingSchool : r,
      );
      sanitized = {
        ...sanitized,
        profile: {
          ...sanitized.profile,
          onboarded: true,
          routine: presetRoutine,
        },
        resources: createPresetResources(),
      };
      localStorage.setItem(PRESET_REV_KEY, CURRENT_PRESET_REV);
    }
    // Eski sürümden kalan inline imageDataUrl varsa IndexedDB'ye arka planda taşı
    for (const m of sanitized.messages) {
      if (m.imageDataUrl && !m.imageId) {
        const imgId = makeId('img');
        m.imageId = imgId;
        void saveChatImage(imgId, m.imageDataUrl);
      }
    }
    return sanitized;
  } catch {
    return createDemoState(new Date(), { onboarded: true });
  }
}

export interface AddTaskInput {
  date: string;
  time: string;
  title: string;
  subject: LgsSubject;
  sourceNote: string;
  durationMin?: number;
  repeatRule?: RepeatRule;
}

export interface BatchTaskInput {
  date: string;
  time?: string;
  title: string;
  subject: LgsSubject;
  sourceNote?: string;
  durationMin?: number;
}

export type RepeatEditScope = 'single' | 'future';

export interface AppContextValue {
  state: AppState;
  getLiveState: () => AppState;
  effectiveApiKey: string;
  apiKeySource: 'env' | 'local' | 'none';
  storageWarning: string;
  lalaMood: LalaMood;
  setFocusActive: (active: boolean) => void;
  setApiKey: (key: string) => void;
  updateProfile: (patch: Partial<StudentProfile>) => void;
  addRoutineBlock: (block: Omit<RoutineBlock, 'id'>) => RoutineBlock;
  updateRoutineBlock: (id: string, patch: Partial<RoutineBlock>) => void;
  deleteRoutineBlock: (id: string) => void;
  addTask: (input: AddTaskInput) => PlanTask;
  addTasksBatch: (inputs: BatchTaskInput[], options?: { avoidConflicts?: boolean }) => PlanTask[];
  updateTask: (id: string, patch: Partial<PlanTask>, scope?: RepeatEditScope) => void;
  setTaskCompleted: (id: string, completed: boolean) => void;
  toggleTaskCompleted: (id: string) => void;
  deleteTask: (id: string, scope?: RepeatEditScope) => void;
  getSuggestedSourceNote: (subject: LgsSubject) => string;
  addResource: (input: Omit<StudyResource, 'id'>) => StudyResource;
  updateResource: (id: string, patch: Partial<StudyResource>) => { promotedName?: string };
  deleteResource: (id: string) => void;
  promoteBackupToPrimary: (id: string) => void;
  toggleMebBook: (
    subject: LgsSubject,
    category: 'meb_ders' | 'meb_calisma' | 'meb_ornek',
    enabled?: boolean,
  ) => void;
  addMockExam: (exam: Omit<MockExam, 'id'>) => MockExam;
  updateMockExam: (id: string, patch: Partial<Omit<MockExam, 'id'>>) => void;
  deleteMockExam: (id: string) => void;
  addWeakTopicsToPlan: (examId: string) => number;
  addTopicsListToPlan: (topics: string[]) => number;
  addMessage: (
    msg: Omit<ChatMessage, 'id' | 'timestamp' | 'dateKey' | 'timeLabel'> &
      Partial<Pick<ChatMessage, 'timestamp' | 'dateKey' | 'timeLabel'>>,
  ) => ChatMessage;
  toggleMessageStar: (id: string) => void;
  deleteMessage: (id: string) => void;
  clearMessages: () => void;
  addGalleryEntry: (entry: {
    subject: LgsSubject;
    durationMin: number;
    title: string;
    grid?: string[][];
  }) => PixelArtEntry;
  deleteGalleryEntry: (id: string) => void;
  toggleFirstStep: (id: string, completed?: boolean) => void;
  exportJson: () => string;
  importJson: (raw: string) => { ok: boolean; error?: string };
  resetDemoData: () => void;
  useDemoProfile: () => void;
  completeOnboarding: (params: {
    name: string;
    targetSchool: string;
    targetScore: number;
    examDate: string;
    routine: RoutineBlock[];
    primaryBooks: Partial<Record<LgsSubject, string>>;
    mebEnabled: boolean;
  }) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function adjustDailyActivity(
  activity: Record<string, number>,
  date: string,
  delta: number,
): Record<string, number> {
  const nextCount = Math.max(0, (activity[date] ?? 0) + delta);
  return { ...activity, [date]: nextCount };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(loadInitialState);
  const stateRef = useRef<AppState>(state);
  stateRef.current = state;

  const [focusActive, setFocusActive] = useState(false);
  const [storageWarning, setStorageWarning] = useState('');
  const [clockTick, setClockTick] = useState(0);

  // Saat / gün değişimlerinde lalaMood'un taze kalması için 10 dakikada bir hafif yenileme
  useEffect(() => {
    const t = window.setInterval(() => setClockTick((c) => c + 1), 600_000);
    return () => window.clearInterval(t);
  }, []);

  /** Senkron stateRef güncelleyicisi: aynı tick içinde ardışık tool çağrıları ASLA bayat state görmez */
  const commitState = useCallback((updater: (prev: AppState) => AppState) => {
    const next = updater(stateRef.current);
    stateRef.current = next;
    setState(next);
    return next;
  }, []);

  const getLiveState = useCallback(() => stateRef.current, []);

  // localStorage'a yazarken görsel base64 verilerini sıyır (IndexedDB'de tutuluyor)
  useEffect(() => {
    try {
      const serializable: AppState = {
        ...state,
        messages: state.messages.map((m) => {
          if (m.imageId && m.imageDataUrl) {
            const { imageDataUrl: _omit, ...rest } = m;
            return rest;
          }
          return m;
        }),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
      if (storageWarning) setStorageWarning('');
    } catch {
      setStorageWarning(
        'Tarayıcı depolama alanı doldu — eski sohbet mesajlarını veya gereksiz kayıtları temizleyip JSON yedek alabilirsin.',
      );
    }
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  // Yerel anahtar varsa .env anahtarını geçersiz kılsın (Ayarlar'da kaydedilen anahtar her zaman çalışsın)
  const envKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim() ?? '';
  const localKey = state.apiKey.trim();
  const effectiveApiKey = localKey || envKey;
  const apiKeySource: 'env' | 'local' | 'none' = localKey ? 'local' : envKey ? 'env' : 'none';

  const lalaMood: LalaMood = useMemo(() => {
    void clockTick;
    if (focusActive) return 'focus';
    const today = toLocalISODate();
    const todayTasks = state.tasks.filter((t) => t.date === today);
    const done = todayTasks.filter((t) => t.completed).length;
    if (todayTasks.length > 0 && done === todayTasks.length) return 'happy';
    const yesterday = addDaysISO(today, -1);
    const yestTasks = state.tasks.filter((t) => t.date === yesterday);
    const yestDone = yestTasks.filter((t) => t.completed).length;
    if (yestTasks.length > 0 && yestDone === 0 && done === 0) return 'tired';
    const hour = new Date().getHours();
    if (hour >= 23 && done < todayTasks.length) return 'tired';
    return 'calm';
  }, [focusActive, state.tasks, clockTick]);

  const setApiKey = useCallback(
    (key: string) => {
      commitState((prev) => ({ ...prev, apiKey: key.trim() }));
    },
    [commitState],
  );

  const updateProfile = useCallback(
    (patch: Partial<StudentProfile>) => {
      commitState((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...patch },
      }));
    },
    [commitState],
  );

  const addRoutineBlock = useCallback(
    (block: Omit<RoutineBlock, 'id'>): RoutineBlock => {
      const created: RoutineBlock = { ...block, id: makeId('rt') };
      commitState((prev) => ({
        ...prev,
        profile: { ...prev.profile, routine: [...prev.profile.routine, created] },
      }));
      return created;
    },
    [commitState],
  );

  const updateRoutineBlock = useCallback(
    (id: string, patch: Partial<RoutineBlock>) => {
      commitState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          routine: prev.profile.routine.map((r) => (r.id === id ? { ...r, ...patch } : r)),
        },
      }));
    },
    [commitState],
  );

  const deleteRoutineBlock = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          routine: prev.profile.routine.filter((r) => r.id !== id),
        },
      }));
    },
    [commitState],
  );

  const getSuggestedSourceNote = useCallback((subject: LgsSubject): string => {
    return suggestSourceNoteFromResources(stateRef.current.resources, subject);
  }, []);

  const addTask = useCallback(
    (input: AddTaskInput): PlanTask => {
      const repeatRule = input.repeatRule ?? 'none';
      const repeatGroupId = repeatRule !== 'none' ? makeId('grp') : undefined;
      const safeDate = isValidISODate(input.date) ? input.date : toLocalISODate();
      const safeTime = normalizeHHMM(input.time, '19:45');

      const makeInstance = (date: string): PlanTask => ({
        id: makeId('t'),
        date,
        time: safeTime,
        title: input.title.trim().toLocaleUpperCase('tr-TR'),
        subject: input.subject,
        sourceNote:
          input.sourceNote.trim() ||
          suggestSourceNoteFromResources(stateRef.current.resources, input.subject),
        completed: false,
        durationMin: Math.max(10, Math.min(180, Number(input.durationMin) || 35)),
        repeatGroupId,
      });

      const createdList: PlanTask[] = [];
      if (repeatRule === 'none') {
        createdList.push(makeInstance(safeDate));
      } else if (repeatRule === 'daily') {
        for (let d = 0; d < 14; d++) {
          createdList.push(makeInstance(addDaysISO(safeDate, d)));
        }
      } else if (repeatRule === 'weekdays') {
        // Hafta sonu seçilse bile yalnızca hafta içi günlere (Pzt-Cum) ekle
        for (let d = 0; d < 14; d++) {
          const nextIso = addDaysISO(safeDate, d);
          const dow = getDayOfWeekMon1(nextIso);
          if (dow >= 1 && dow <= 5) createdList.push(makeInstance(nextIso));
        }
      } else if (repeatRule === 'weekly') {
        for (let w = 0; w < 4; w++) {
          createdList.push(makeInstance(addDaysISO(safeDate, w * 7)));
        }
      }

      if (createdList.length === 0) {
        createdList.push(makeInstance(safeDate));
      }

      commitState((prev) => ({
        ...prev,
        tasks: [...prev.tasks, ...createdList],
      }));
      return createdList[0];
    },
    [commitState],
  );

  const addTasksBatch = useCallback(
    (inputs: BatchTaskInput[], options: { avoidConflicts?: boolean } = {}): PlanTask[] => {
      const avoid = options.avoidConflicts ?? true;
      const live = stateRef.current;
      const workingTasks: PlanTask[] = [...live.tasks];
      const added: PlanTask[] = [];

      for (const item of inputs) {
        const safeDate = isValidISODate(item.date) ? item.date : toLocalISODate();
        const durationMin = Math.max(10, Math.min(180, Number(item.durationMin) || 35));
        const preferred = item.time ? normalizeHHMM(item.time, '19:45') : undefined;
        let finalTime = preferred ?? '19:45';

        if (avoid) {
          const slot = findNextFreeSlot({
            date: safeDate,
            routine: live.profile.routine,
            existingTasks: workingTasks,
            durationMin,
            preferredTime: preferred,
          });
          if (!slot) continue;
          finalTime = slot;
        }

        const task: PlanTask = {
          id: makeId('t'),
          date: safeDate,
          time: finalTime,
          title: item.title.trim().toLocaleUpperCase('tr-TR'),
          subject: item.subject,
          sourceNote:
            item.sourceNote?.trim() ||
            suggestSourceNoteFromResources(live.resources, item.subject),
          completed: false,
          durationMin,
        };
        workingTasks.push(task);
        added.push(task);
      }

      if (added.length > 0) {
        commitState((prev) => ({
          ...prev,
          tasks: [...prev.tasks, ...added],
        }));
      }
      return added;
    },
    [commitState],
  );

  const updateTask = useCallback(
    (id: string, patch: Partial<PlanTask>, scope: RepeatEditScope = 'single') => {
      commitState((prev) => {
        const target = prev.tasks.find((t) => t.id === id);
        if (!target) return prev;

        let nextActivity = prev.dailyActivity;
        const safeTime = patch.time !== undefined ? normalizeHHMM(patch.time, target.time) : undefined;
        const safeDate =
          patch.date !== undefined && isValidISODate(patch.date) ? patch.date : undefined;

        const nextTasks = prev.tasks.map((t) => {
          const isMatch =
            t.id === id ||
            (scope === 'future' &&
              Boolean(target.repeatGroupId) &&
              t.repeatGroupId === target.repeatGroupId &&
              t.date >= target.date);
          if (!isMatch) return t;

          const updatedDate = t.id === id && safeDate ? safeDate : t.date;
          const updatedCompleted =
            t.id === id && patch.completed !== undefined ? patch.completed : t.completed;

          // Tamamlanma veya tarih değişiminde dailyActivity tutarlılığını koru
          if (t.completed && updatedCompleted && updatedDate !== t.date) {
            nextActivity = adjustDailyActivity(nextActivity, t.date, -1);
            nextActivity = adjustDailyActivity(nextActivity, updatedDate, 1);
          } else if (t.completed !== updatedCompleted) {
            nextActivity = adjustDailyActivity(
              nextActivity,
              updatedDate,
              updatedCompleted ? 1 : -1,
            );
          }

          return {
            ...t,
            ...patch,
            date: updatedDate,
            time: safeTime ?? t.time,
            completed: updatedCompleted,
            title:
              patch.title !== undefined
                ? patch.title.trim().toLocaleUpperCase('tr-TR')
                : t.title,
          };
        });

        return {
          ...prev,
          tasks: nextTasks,
          dailyActivity: nextActivity,
          streakDays: calculateStreakDays(nextActivity),
        };
      });
    },
    [commitState],
  );

  const setTaskCompleted = useCallback(
    (id: string, completed: boolean) => {
      updateTask(id, { completed }, 'single');
    },
    [updateTask],
  );

  const toggleTaskCompleted = useCallback(
    (id: string) => {
      const target = stateRef.current.tasks.find((t) => t.id === id);
      if (!target) return;
      updateTask(id, { completed: !target.completed }, 'single');
    },
    [updateTask],
  );

  const deleteTask = useCallback(
    (id: string, scope: RepeatEditScope = 'single') => {
      commitState((prev) => {
        const target = prev.tasks.find((t) => t.id === id);
        if (!target) return prev;
        let nextActivity = prev.dailyActivity;
        const nextTasks = prev.tasks.filter((t) => {
          const shouldDelete =
            t.id === id ||
            (scope === 'future' &&
              Boolean(target.repeatGroupId) &&
              t.repeatGroupId === target.repeatGroupId &&
              t.date >= target.date);
          if (shouldDelete && t.completed) {
            nextActivity = adjustDailyActivity(nextActivity, t.date, -1);
          }
          return !shouldDelete;
        });
        return {
          ...prev,
          tasks: nextTasks,
          dailyActivity: nextActivity,
          streakDays: calculateStreakDays(nextActivity),
        };
      });
    },
    [commitState],
  );

  const addResource = useCallback(
    (input: Omit<StudyResource, 'id'>): StudyResource => {
      const progressPct =
        input.progressPct !== undefined
          ? Math.max(0, Math.min(100, Math.round(input.progressPct)))
          : input.totalCount && input.totalCount > 0
            ? Math.min(100, Math.round(((input.solvedCount ?? 0) / input.totalCount) * 100))
            : input.status === 'bitti'
              ? 100
              : 0;
      const created: StudyResource = { ...input, progressPct, id: makeId('r') };
      commitState((prev) => {
        let updated = prev.resources;
        if (
          created.category === 'ana_kaynak' &&
          created.status === 'aktif' &&
          created.subject !== 'Genel'
        ) {
          updated = updated.map((r) =>
            r.subject === created.subject &&
            r.category === 'ana_kaynak' &&
            r.status === 'aktif'
              ? {
                  ...r,
                  category: 'yedek_kaynak' as ResourceCategory,
                  status: 'yedekte' as ResourceStatus,
                }
              : r,
          );
        }
        const nextSteps = prev.firstSteps.map((fs) =>
          fs.id === 'fs-2' ? { ...fs, completed: true } : fs,
        );
        return { ...prev, resources: [...updated, created], firstSteps: nextSteps };
      });
      return created;
    },
    [commitState],
  );

  const updateResource = useCallback(
    (id: string, patch: Partial<StudyResource>): { promotedName?: string } => {
      let promotedName: string | undefined;
      commitState((prev) => {
        const target = prev.resources.find((r) => r.id === id);
        if (!target) return prev;

        // İlerleme yüzdesi / çözülen-toplam tutarlılığı
        let nextSolved = patch.solvedCount !== undefined ? Math.max(0, patch.solvedCount) : target.solvedCount;
        let nextTotal = patch.totalCount !== undefined ? Math.max(0, patch.totalCount) : target.totalCount;
        let nextPct = patch.progressPct !== undefined ? Math.max(0, Math.min(100, Math.round(patch.progressPct))) : target.progressPct;
        let nextStatus: ResourceStatus = patch.status ?? target.status;

        if (patch.solvedCount !== undefined || patch.totalCount !== undefined) {
          if (nextTotal && nextTotal > 0) {
            nextSolved = Math.min(nextTotal, nextSolved ?? 0);
            nextPct = Math.round((nextSolved / nextTotal) * 100);
          }
        } else if (patch.progressPct !== undefined && nextTotal && nextTotal > 0) {
          nextSolved = Math.round(((nextPct ?? 0) / 100) * nextTotal);
        }

        if (nextPct === 100 && patch.status === undefined) {
          nextStatus = 'bitti';
        } else if (patch.status === 'bitti') {
          nextPct = 100;
          if (nextTotal && nextTotal > 0) nextSolved = nextTotal;
        }

        const mergedTarget: StudyResource = {
          ...target,
          ...patch,
          solvedCount: nextSolved,
          totalCount: nextTotal,
          progressPct: nextPct,
          status: nextStatus,
        };

        let nextResources = prev.resources.map((r) => (r.id === id ? mergedTarget : r));

        // Tek aktif ana kaynak kuralı
        if (
          mergedTarget.subject !== 'Genel' &&
          mergedTarget.category === 'ana_kaynak' &&
          mergedTarget.status === 'aktif'
        ) {
          nextResources = nextResources.map((r) =>
            r.id !== id &&
            r.subject === mergedTarget.subject &&
            r.category === 'ana_kaynak' &&
            r.status === 'aktif'
              ? { ...r, category: 'yedek_kaynak', status: 'yedekte' }
              : r,
          );
        }

        // Ana kaynak bitti veya %100 olduysa ilk yedek kaynağı otomatik Ana Kaynak yap
        if (
          target.subject !== 'Genel' &&
          target.category === 'ana_kaynak' &&
          target.status !== 'bitti' &&
          mergedTarget.status === 'bitti'
        ) {
          const nextBackup = nextResources.find(
            (r) =>
              r.id !== id &&
              r.subject === target.subject &&
              r.category === 'yedek_kaynak' &&
              r.status !== 'bitti',
          );
          if (nextBackup) {
            promotedName = nextBackup.name;
            nextResources = nextResources.map((r) =>
              r.id === nextBackup.id
                ? { ...r, category: 'ana_kaynak', status: 'aktif' }
                : r,
            );
          }
        }

        const nextSteps = prev.firstSteps.map((fs) =>
          fs.id === 'fs-2' ? { ...fs, completed: true } : fs,
        );

        return { ...prev, resources: nextResources, firstSteps: nextSteps };
      });
      return { promotedName };
    },
    [commitState],
  );

  const deleteResource = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        resources: prev.resources.filter((r) => r.id !== id),
      }));
    },
    [commitState],
  );

  const promoteBackupToPrimary = useCallback(
    (id: string) => {
      commitState((prev) => {
        const target = prev.resources.find((r) => r.id === id);
        if (!target || target.subject === 'Genel') return prev;
        return {
          ...prev,
          resources: prev.resources.map((r) => {
            if (r.id === id) {
              return { ...r, category: 'ana_kaynak', status: 'aktif' };
            }
            if (
              r.subject === target.subject &&
              r.category === 'ana_kaynak' &&
              r.status === 'aktif'
            ) {
              return { ...r, category: 'yedek_kaynak', status: 'yedekte' };
            }
            return r;
          }),
        };
      });
    },
    [commitState],
  );

  const toggleMebBook = useCallback(
    (
      subject: LgsSubject,
      category: 'meb_ders' | 'meb_calisma' | 'meb_ornek',
      enabled?: boolean,
    ) => {
      commitState((prev) => {
        const existing = prev.resources.find(
          (r) => r.subject === subject && r.category === category,
        );
        const nextSteps = prev.firstSteps.map((fs) =>
          fs.id === 'fs-2' ? { ...fs, completed: true } : fs,
        );
        if (existing) {
          const nextStatus: ResourceStatus =
            enabled !== undefined
              ? enabled
                ? 'aktif'
                : 'yedekte'
              : existing.status === 'aktif'
                ? 'yedekte'
                : 'aktif';
          return {
            ...prev,
            resources: prev.resources.map((r) =>
              r.id === existing.id ? { ...r, status: nextStatus } : r,
            ),
            firstSteps: nextSteps,
          };
        }
        const labelMap = {
          meb_ders: `MEB ${subject} Ders Kitabı`,
          meb_calisma: `MEB ${subject} Çalışma Kitabı`,
          meb_ornek: `MEB ${subject} Örnek Sorular`,
        };
        const created: StudyResource = {
          id: makeId('r'),
          subject,
          name: labelMap[category],
          category,
          status: enabled === false ? 'yedekte' : 'aktif',
        };
        return { ...prev, resources: [...prev.resources, created], firstSteps: nextSteps };
      });
    },
    [commitState],
  );

  const addMockExam = useCallback(
    (exam: Omit<MockExam, 'id'>): MockExam => {
      const created: MockExam = { ...exam, id: makeId('ex') };
      commitState((prev) => {
        const nextExams = [...prev.mockExams, created].sort((a, b) =>
          a.date.localeCompare(b.date),
        );
        const nextSteps = prev.firstSteps.map((fs) =>
          fs.id === 'fs-1' ? { ...fs, completed: true } : fs,
        );
        return { ...prev, mockExams: nextExams, firstSteps: nextSteps };
      });
      return created;
    },
    [commitState],
  );

  const updateMockExam = useCallback(
    (id: string, patch: Partial<Omit<MockExam, 'id'>>) => {
      commitState((prev) => ({
        ...prev,
        mockExams: prev.mockExams
          .map((e) => (e.id === id ? { ...e, ...patch } : e))
          .sort((a, b) => a.date.localeCompare(b.date)),
      }));
    },
    [commitState],
  );

  const deleteMockExam = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        mockExams: prev.mockExams.filter((e) => e.id !== id),
      }));
    },
    [commitState],
  );

  const addTopicsListToPlan = useCallback(
    (topics: string[]): number => {
      const live = stateRef.current;
      const baseTomorrow = addDaysISO(toLocalISODate(), 1);
      const batch: BatchTaskInput[] = [];
      const existingTitles = new Set(
        live.tasks
          .filter((t) => !t.completed && t.date >= toLocalISODate())
          .map((t) => t.title.toLocaleLowerCase('tr-TR')),
      );

      let idx = 0;
      for (const rawTopic of topics) {
        const parts = rawTopic.split(':');
        const maybeSub = (parts[0] ?? '').trim();
        const subject: LgsSubject =
          (maybeSub
            ? LGS_SUBJECTS.find((s) =>
                s.toLocaleLowerCase('tr-TR').includes(maybeSub.toLocaleLowerCase('tr-TR')),
              )
            : undefined) ?? 'Matematik';
        const topic = (parts.length > 1 ? parts.slice(1).join(':') : rawTopic).trim();
        if (!topic) continue;

        const title = `DENEME EKSİK: ${topic}`.toLocaleUpperCase('tr-TR');
        if (existingTitles.has(title.toLocaleLowerCase('tr-TR'))) continue;
        existingTitles.add(title.toLocaleLowerCase('tr-TR'));

        const date = addDaysISO(baseTomorrow, Math.floor(idx / 2));
        batch.push({
          date,
          time: idx % 2 === 0 ? '19:45' : '20:45',
          title,
          subject,
          sourceNote: suggestSourceNoteFromResources(live.resources, subject),
          durationMin: 35,
        });
        idx += 1;
      }

      const added = addTasksBatch(batch, { avoidConflicts: true });
      return added.length;
    },
    [addTasksBatch],
  );

  const addWeakTopicsToPlan = useCallback(
    (examId: string): number => {
      const exam = stateRef.current.mockExams.find((e) => e.id === examId);
      if (!exam || exam.weakTopics.length === 0) return 0;
      return addTopicsListToPlan(exam.weakTopics);
    },
    [addTopicsListToPlan],
  );

  const addMessage = useCallback(
    (
      msg: Omit<ChatMessage, 'id' | 'timestamp' | 'dateKey' | 'timeLabel'> &
        Partial<Pick<ChatMessage, 'timestamp' | 'dateKey' | 'timeLabel'>>,
    ): ChatMessage => {
      const now = new Date();
      let imageId = msg.imageId;
      if (msg.imageDataUrl && !imageId) {
        imageId = makeId('img');
        void saveChatImage(imageId, msg.imageDataUrl);
      }
      const created: ChatMessage = {
        ...msg,
        imageId,
        id: makeId('m'),
        timestamp: msg.timestamp ?? now.toISOString(),
        dateKey: msg.dateKey ?? toLocalISODate(now),
        timeLabel: msg.timeLabel ?? formatTimeNow(now),
      };
      commitState((prev) => ({ ...prev, messages: [...prev.messages, created] }));
      return created;
    },
    [commitState],
  );

  const toggleMessageStar = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        messages: prev.messages.map((m) =>
          m.id === id ? { ...m, starred: !m.starred } : m,
        ),
      }));
    },
    [commitState],
  );

  const deleteMessage = useCallback(
    (id: string) => {
      const target = stateRef.current.messages.find((m) => m.id === id);
      if (target?.imageId) void deleteChatImage(target.imageId);
      commitState((prev) => ({
        ...prev,
        messages: prev.messages.filter((m) => m.id !== id),
      }));
    },
    [commitState],
  );

  const clearMessages = useCallback(() => {
    void clearChatImages();
    commitState((prev) => ({ ...prev, messages: [] }));
  }, [commitState]);

  const addGalleryEntry = useCallback(
    (entry: {
      subject: LgsSubject;
      durationMin: number;
      title: string;
      grid?: string[][];
    }): PixelArtEntry => {
      const today = toLocalISODate();
      const created: PixelArtEntry = {
        id: makeId('gal'),
        date: today,
        subject: entry.subject,
        durationMin: entry.durationMin,
        title: entry.title.trim() || `${entry.subject.toLocaleLowerCase('tr-TR')} odağı`,
        grid:
          entry.grid ??
          generatePixelArtwork(`${entry.subject}-${Date.now()}`, entry.subject),
      };
      commitState((prev) => {
        const nextActivity = adjustDailyActivity(prev.dailyActivity, today, 1);
        return {
          ...prev,
          gallery: [created, ...prev.gallery],
          dailyActivity: nextActivity,
          streakDays: calculateStreakDays(nextActivity, today),
        };
      });
      return created;
    },
    [commitState],
  );

  const deleteGalleryEntry = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        gallery: prev.gallery.filter((g) => g.id !== id),
      }));
    },
    [commitState],
  );

  const toggleFirstStep = useCallback(
    (id: string, completed?: boolean) => {
      commitState((prev) => ({
        ...prev,
        firstSteps: prev.firstSteps.map((fs) =>
          fs.id === id
            ? { ...fs, completed: completed !== undefined ? completed : !fs.completed }
            : fs,
        ),
      }));
    },
    [commitState],
  );

  // Güvenlik: JSON dışa aktarımda API anahtarını dışarıda bırak
  const exportJson = useCallback(() => {
    const { apiKey: _omitKey, ...safeState } = stateRef.current;
    const cleanMessages = safeState.messages.map((m) => {
      const { imageDataUrl: _omitImg, ...rest } = m;
      return rest;
    });
    return JSON.stringify({ ...safeState, apiKey: '', messages: cleanMessages }, null, 2);
  }, []);

  const importJson = useCallback(
    (raw: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(raw);
        const sanitized = sanitizeImportedState(parsed, stateRef.current.apiKey);
        if (!sanitized) {
          return { ok: false, error: 'Geçersiz yedek dosyası biçimi.' };
        }
        commitState(() => sanitized);
        return { ok: true };
      } catch {
        return { ok: false, error: 'JSON dosyası okunamadı.' };
      }
    },
    [commitState],
  );

  const resetDemoData = useCallback(() => {
    void clearChatImages();
    commitState((prev) => ({
      ...createDemoState(new Date(), { onboarded: true }),
      apiKey: prev.apiKey,
    }));
  }, [commitState]);

  const useDemoProfile = useCallback(() => {
    commitState((prev) => ({
      ...createDemoState(new Date(), { onboarded: true }),
      apiKey: prev.apiKey,
    }));
  }, [commitState]);

  const completeOnboarding = useCallback(
    (params: {
      name: string;
      targetSchool: string;
      targetScore: number;
      examDate: string;
      routine: RoutineBlock[];
      primaryBooks: Partial<Record<LgsSubject, string>>;
      mebEnabled: boolean;
    }) => {
      void clearChatImages();
      const today = toLocalISODate();
      const resources: StudyResource[] = [];

      for (const subject of LGS_SUBJECTS) {
        const primaryName = params.primaryBooks[subject]?.trim();
        if (primaryName) {
          resources.push({
            id: makeId('r'),
            subject,
            name: primaryName,
            category: 'ana_kaynak',
            status: 'aktif',
            solvedCount: 0,
            totalCount: 50,
            progressPct: 0,
          });
        }
        const mebStatus: ResourceStatus = params.mebEnabled ? 'aktif' : 'yedekte';
        resources.push(
          {
            id: makeId('r'),
            subject,
            name: `MEB ${subject} Ders Kitabı`,
            category: 'meb_ders',
            status: mebStatus,
          },
          {
            id: makeId('r'),
            subject,
            name: `MEB ${subject} Çalışma Kitabı`,
            category: 'meb_calisma',
            status: mebStatus,
          },
          {
            id: makeId('r'),
            subject,
            name: `MEB ${subject} Örnek Sorular`,
            category: 'meb_ornek',
            status: mebStatus,
          },
        );
      }

      const cleanName = params.name.trim() || 'Öğrenci';
      commitState((prev) => ({
        profile: {
          name: cleanName,
          targetSchool: params.targetSchool.trim() || 'Fen Lisesi',
          targetScore: Math.min(500, Math.max(200, Math.round(params.targetScore) || 460)),
          examDate: isValidISODate(params.examDate) ? params.examDate : getNextLgsExamDate(),
          routine: params.routine,
          onboarded: true,
        },
        apiKey: prev.apiKey,
        tasks: [],
        resources,
        mockExams: [],
        messages: [
          {
            id: makeId('m'),
            role: 'lala',
            text: `selam ${cleanName.toLocaleLowerCase('tr-TR')}, profilin hazır. bana "yarına ya da bu haftaya program yaz" de ya da plan ekranından tek tıkla oluşturalım`,
            timestamp: new Date().toISOString(),
            dateKey: today,
            timeLabel: formatTimeNow(),
          },
        ],
        gallery: [],
        firstSteps: [
          {
            id: 'fs-1',
            title: 'İlk deneme sonucunu ekle',
            description: "Sonucunu Lala'ya yaz ya da fotoğrafını at, birlikte ekleyelim.",
            completed: false,
            targetRoute: 'chat',
          },
          {
            id: 'fs-2',
            title: 'İlk LGS programını oluştur',
            description: 'Plan ekranından tek tıkla haftalık program çıkar.',
            completed: false,
            targetRoute: 'plan',
          },
        ],
        dailyActivity: { [today]: 0 },
        streakDays: 0,
      }));
    },
    [commitState],
  );

  const value: AppContextValue = useMemo(
    () => ({
      state,
      getLiveState,
      effectiveApiKey,
      apiKeySource,
      storageWarning,
      lalaMood,
      setFocusActive,
      setApiKey,
      updateProfile,
      addRoutineBlock,
      updateRoutineBlock,
      deleteRoutineBlock,
      addTask,
      addTasksBatch,
      updateTask,
      setTaskCompleted,
      toggleTaskCompleted,
      deleteTask,
      getSuggestedSourceNote,
      addResource,
      updateResource,
      deleteResource,
      promoteBackupToPrimary,
      toggleMebBook,
      addMockExam,
      updateMockExam,
      deleteMockExam,
      addWeakTopicsToPlan,
      addTopicsListToPlan,
      addMessage,
      toggleMessageStar,
      deleteMessage,
      clearMessages,
      addGalleryEntry,
      deleteGalleryEntry,
      toggleFirstStep,
      exportJson,
      importJson,
      resetDemoData,
      useDemoProfile,
      completeOnboarding,
    }),
    [
      state,
      getLiveState,
      effectiveApiKey,
      apiKeySource,
      storageWarning,
      lalaMood,
      setApiKey,
      updateProfile,
      addRoutineBlock,
      updateRoutineBlock,
      deleteRoutineBlock,
      addTask,
      addTasksBatch,
      updateTask,
      setTaskCompleted,
      toggleTaskCompleted,
      deleteTask,
      getSuggestedSourceNote,
      addResource,
      updateResource,
      deleteResource,
      promoteBackupToPrimary,
      toggleMebBook,
      addMockExam,
      updateMockExam,
      deleteMockExam,
      addWeakTopicsToPlan,
      addTopicsListToPlan,
      addMessage,
      toggleMessageStar,
      deleteMessage,
      clearMessages,
      addGalleryEntry,
      deleteGalleryEntry,
      toggleFirstStep,
      exportJson,
      importJson,
      resetDemoData,
      useDemoProfile,
      completeOnboarding,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
