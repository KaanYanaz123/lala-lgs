import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  addDaysISO,
  createDemoState,
  formatTimeNow,
  generatePixelArtwork,
  getDayOfWeekMon1,
  getNextLgsExamDate,
  LGS_SUBJECTS,
  toLocalISODate,
} from '../data/lgsCurriculum';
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

export function makeId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDemoState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const fallback = createDemoState();
    if (!parsed || typeof parsed !== 'object' || !parsed.profile) {
      return fallback;
    }
    return {
      profile: {
        ...fallback.profile,
        ...parsed.profile,
        routine: Array.isArray(parsed.profile.routine)
          ? parsed.profile.routine
          : fallback.profile.routine,
      },
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : fallback.tasks,
      resources: Array.isArray(parsed.resources) ? parsed.resources : fallback.resources,
      mockExams: Array.isArray(parsed.mockExams) ? parsed.mockExams : fallback.mockExams,
      messages: Array.isArray(parsed.messages) ? parsed.messages : fallback.messages,
      gallery: Array.isArray(parsed.gallery) ? parsed.gallery : fallback.gallery,
      firstSteps: Array.isArray(parsed.firstSteps) ? parsed.firstSteps : fallback.firstSteps,
      dailyActivity:
        parsed.dailyActivity && typeof parsed.dailyActivity === 'object'
          ? parsed.dailyActivity
          : fallback.dailyActivity,
      streakDays: typeof parsed.streakDays === 'number' ? parsed.streakDays : fallback.streakDays,
    };
  } catch {
    return createDemoState();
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

export interface AppContextValue {
  state: AppState;
  effectiveApiKey: string;
  apiKeySource: 'env' | 'local' | 'none';
  lalaMood: LalaMood;
  setFocusActive: (active: boolean) => void;
  setApiKey: (key: string) => void;
  updateProfile: (patch: Partial<StudentProfile>) => void;
  addRoutineBlock: (block: Omit<RoutineBlock, 'id'>) => RoutineBlock;
  updateRoutineBlock: (id: string, patch: Partial<RoutineBlock>) => void;
  deleteRoutineBlock: (id: string) => void;
  addTask: (input: AddTaskInput) => PlanTask;
  updateTask: (id: string, patch: Partial<PlanTask>) => void;
  toggleTaskCompleted: (id: string) => void;
  deleteTask: (id: string) => void;
  getSuggestedSourceNote: (subject: LgsSubject) => string;
  addResource: (input: Omit<StudyResource, 'id'>) => StudyResource;
  updateResource: (id: string, patch: Partial<StudyResource>) => void;
  deleteResource: (id: string) => void;
  promoteBackupToPrimary: (id: string) => void;
  toggleMebBook: (subject: LgsSubject, category: 'meb_ders' | 'meb_calisma' | 'meb_ornek', enabled?: boolean) => void;
  addMockExam: (exam: Omit<MockExam, 'id'>) => MockExam;
  deleteMockExam: (id: string) => void;
  addWeakTopicsToPlan: (examId: string) => number;
  addMessage: (msg: Omit<ChatMessage, 'id' | 'timestamp' | 'dateKey' | 'timeLabel'> & Partial<Pick<ChatMessage, 'timestamp' | 'dateKey' | 'timeLabel'>>) => ChatMessage;
  toggleMessageStar: (id: string) => void;
  deleteMessage: (id: string) => void;
  clearMessages: () => void;
  addGalleryEntry: (entry: { subject: LgsSubject; durationMin: number; title: string; grid?: string[][] }) => PixelArtEntry;
  toggleFirstStep: (id: string, completed?: boolean) => void;
  exportJson: () => string;
  importJson: (raw: string) => { ok: boolean; error?: string };
  resetDemoData: () => void;
  startFreshProfile: (name: string, targetSchool: string, targetScore: number) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(loadInitialState);
  const [focusActive, setFocusActive] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Depolama doluysa sessizce devam et
    }
  }, [state]);

  const envKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim() ?? '';
  const localKey = state.apiKey.trim();
  const effectiveApiKey = envKey || localKey;
  const apiKeySource: 'env' | 'local' | 'none' = envKey ? 'env' : localKey ? 'local' : 'none';

  const lalaMood: LalaMood = useMemo(() => {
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
  }, [focusActive, state.tasks]);

  const setApiKey = useCallback((key: string) => {
    setState((prev) => ({ ...prev, apiKey: key.trim() }));
  }, []);

  const updateProfile = useCallback((patch: Partial<StudentProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }));
  }, []);

  const addRoutineBlock = useCallback((block: Omit<RoutineBlock, 'id'>): RoutineBlock => {
    const created: RoutineBlock = { ...block, id: makeId('rt') };
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, routine: [...prev.profile.routine, created] },
    }));
    return created;
  }, []);

  const updateRoutineBlock = useCallback((id: string, patch: Partial<RoutineBlock>) => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        routine: prev.profile.routine.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      },
    }));
  }, []);

  const deleteRoutineBlock = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        routine: prev.profile.routine.filter((r) => r.id !== id),
      },
    }));
  }, []);

  const getSuggestedSourceNote = useCallback(
    (subject: LgsSubject): string => {
      const list = state.resources.filter((r) => r.subject === subject);
      const primary =
        list.find((r) => r.category === 'ana_kaynak' && r.status === 'aktif') ??
        list.find((r) => r.category === 'yedek_kaynak' && r.status === 'aktif');
      const meb = list.find(
        (r) =>
          (r.category === 'meb_calisma' || r.category === 'meb_ornek') && r.status === 'aktif',
      );
      const parts: string[] = [];
      if (primary) parts.push(primary.name.toLowerCase());
      if (meb) {
        parts.push(
          meb.category === 'meb_ornek' ? 'meb örnek sorular' : 'meb çalışma kitabı',
        );
      }
      if (parts.length === 0) return 'ana kaynak + meb çalışma kitabı karışık';
      return parts.join(' + ');
    },
    [state.resources],
  );

  const addTask = useCallback((input: AddTaskInput): PlanTask => {
    const repeatRule = input.repeatRule ?? 'none';
    const repeatGroupId = repeatRule !== 'none' ? makeId('grp') : undefined;
    const baseTask: PlanTask = {
      id: makeId('t'),
      date: input.date,
      time: input.time,
      title: input.title.trim().toLocaleUpperCase('tr-TR'),
      subject: input.subject,
      sourceNote: input.sourceNote.trim() || 'ana kaynak + meb çalışma kitabı karışık',
      completed: false,
      durationMin: input.durationMin ?? 35,
      repeatGroupId,
    };

    const createdList: PlanTask[] = [baseTask];
    if (repeatRule !== 'none') {
      for (let d = 1; d <= 13; d++) {
        const nextIso = addDaysISO(input.date, d);
        const dow = getDayOfWeekMon1(nextIso);
        const shouldAdd =
          repeatRule === 'daily' ||
          (repeatRule === 'weekdays' && dow >= 1 && dow <= 5) ||
          (repeatRule === 'weekly' && d % 7 === 0);
        if (shouldAdd) {
          createdList.push({
            ...baseTask,
            id: makeId('t'),
            date: nextIso,
          });
        }
      }
    }

    setState((prev) => ({
      ...prev,
      tasks: [...prev.tasks, ...createdList],
    }));
    return baseTask;
  }, []);

  const updateTask = useCallback((id: string, patch: Partial<PlanTask>) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id
          ? {
              ...t,
              ...patch,
              title:
                patch.title !== undefined
                  ? patch.title.trim().toLocaleUpperCase('tr-TR')
                  : t.title,
            }
          : t,
      ),
    }));
  }, []);

  const toggleTaskCompleted = useCallback((id: string) => {
    setState((prev) => {
      const target = prev.tasks.find((t) => t.id === id);
      if (!target) return prev;
      const nextCompleted = !target.completed;
      const actDelta = nextCompleted ? 1 : -1;
      const currentCount = prev.dailyActivity[target.date] ?? 0;
      const nextCount = Math.max(0, currentCount + actDelta);
      const today = toLocalISODate();
      let streak = prev.streakDays;
      if (target.date === today && nextCompleted && currentCount === 0) {
        streak += 1;
      }
      return {
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id ? { ...t, completed: nextCompleted } : t,
        ),
        dailyActivity: { ...prev.dailyActivity, [target.date]: nextCount },
        streakDays: streak,
      };
    });
  }, []);

  const deleteTask = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
  }, []);

  const addResource = useCallback((input: Omit<StudyResource, 'id'>): StudyResource => {
    const created: StudyResource = { ...input, id: makeId('r') };
    setState((prev) => {
      let updated = prev.resources;
      // Yeni aktif ana kaynak eklenirse eski aktif ana kaynağı yedeğe al
      if (created.category === 'ana_kaynak' && created.status === 'aktif' && created.subject !== 'Genel') {
        updated = updated.map((r) =>
          r.subject === created.subject && r.category === 'ana_kaynak' && r.status === 'aktif'
            ? { ...r, category: 'yedek_kaynak' as ResourceCategory, status: 'yedekte' as ResourceStatus }
            : r,
        );
      }
      return { ...prev, resources: [...updated, created] };
    });
    return created;
  }, []);

  const updateResource = useCallback((id: string, patch: Partial<StudyResource>) => {
    setState((prev) => ({
      ...prev,
      resources: prev.resources.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  }, []);

  const deleteResource = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      resources: prev.resources.filter((r) => r.id !== id),
    }));
  }, []);

  const promoteBackupToPrimary = useCallback((id: string) => {
    setState((prev) => {
      const target = prev.resources.find((r) => r.id === id);
      if (!target || target.subject === 'Genel') return prev;
      return {
        ...prev,
        resources: prev.resources.map((r) => {
          if (r.id === id) {
            return { ...r, category: 'ana_kaynak', status: 'aktif' };
          }
          if (r.subject === target.subject && r.category === 'ana_kaynak' && r.status === 'aktif') {
            return { ...r, category: 'yedek_kaynak', status: 'yedekte' };
          }
          return r;
        }),
      };
    });
  }, []);

  const toggleMebBook = useCallback(
    (
      subject: LgsSubject,
      category: 'meb_ders' | 'meb_calisma' | 'meb_ornek',
      enabled?: boolean,
    ) => {
      setState((prev) => {
        const existing = prev.resources.find(
          (r) => r.subject === subject && r.category === category,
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
        return { ...prev, resources: [...prev.resources, created] };
      });
    },
    [],
  );

  const addMockExam = useCallback((exam: Omit<MockExam, 'id'>): MockExam => {
    const created: MockExam = { ...exam, id: makeId('ex') };
    setState((prev) => {
      const nextExams = [...prev.mockExams, created].sort((a, b) =>
        a.date.localeCompare(b.date),
      );
      const nextSteps = prev.firstSteps.map((fs) =>
        fs.id === 'fs-1' && nextExams.length >= 2 ? { ...fs, completed: true } : fs,
      );
      return { ...prev, mockExams: nextExams, firstSteps: nextSteps };
    });
    return created;
  }, []);

  const deleteMockExam = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      mockExams: prev.mockExams.filter((e) => e.id !== id),
    }));
  }, []);

  const addWeakTopicsToPlan = useCallback(
    (examId: string): number => {
      const exam = state.mockExams.find((e) => e.id === examId);
      if (!exam || exam.weakTopics.length === 0) return 0;
      const baseTomorrow = addDaysISO(toLocalISODate(), 1);
      const slots = ['19:45', '20:30', '21:15', '19:45', '20:30'];
      let addedCount = 0;

      const newTasks: PlanTask[] = exam.weakTopics.map((rawTopic, idx) => {
        const parts = rawTopic.split(':');
        const maybeSub = parts[0]?.trim();
        const subject: LgsSubject =
          LGS_SUBJECTS.find((s) =>
            s.toLocaleLowerCase('tr-TR').includes((maybeSub || '').toLocaleLowerCase('tr-TR')),
          ) ?? 'Matematik';
        const topic = (parts.slice(1).join(':') || rawTopic).trim();
        const dayOffset = Math.floor(idx / 2);
        const date = addDaysISO(baseTomorrow, dayOffset);
        const time = slots[idx % slots.length];
        addedCount += 1;
        return {
          id: makeId('t'),
          date,
          time,
          title: `DENEME EKSİK: ${topic}`.toLocaleUpperCase('tr-TR'),
          subject,
          sourceNote: getSuggestedSourceNote(subject),
          completed: false,
          durationMin: 35,
        };
      });

      setState((prev) => ({
        ...prev,
        tasks: [...prev.tasks, ...newTasks],
      }));
      return addedCount;
    },
    [state.mockExams, getSuggestedSourceNote],
  );

  const addMessage = useCallback(
    (
      msg: Omit<ChatMessage, 'id' | 'timestamp' | 'dateKey' | 'timeLabel'> &
        Partial<Pick<ChatMessage, 'timestamp' | 'dateKey' | 'timeLabel'>>,
    ): ChatMessage => {
      const now = new Date();
      const created: ChatMessage = {
        ...msg,
        id: makeId('m'),
        timestamp: msg.timestamp ?? now.toISOString(),
        dateKey: msg.dateKey ?? toLocalISODate(now),
        timeLabel: msg.timeLabel ?? formatTimeNow(now),
      };
      setState((prev) => ({ ...prev, messages: [...prev.messages, created] }));
      return created;
    },
    [],
  );

  const toggleMessageStar = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      messages: prev.messages.map((m) =>
        m.id === id ? { ...m, starred: !m.starred } : m,
      ),
    }));
  }, []);

  const deleteMessage = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      messages: prev.messages.filter((m) => m.id !== id),
    }));
  }, []);

  const clearMessages = useCallback(() => {
    setState((prev) => ({ ...prev, messages: [] }));
  }, []);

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
      setState((prev) => ({
        ...prev,
        gallery: [created, ...prev.gallery],
        dailyActivity: {
          ...prev.dailyActivity,
          [today]: (prev.dailyActivity[today] ?? 0) + 1,
        },
      }));
      return created;
    },
    [],
  );

  const toggleFirstStep = useCallback((id: string, completed?: boolean) => {
    setState((prev) => ({
      ...prev,
      firstSteps: prev.firstSteps.map((fs) =>
        fs.id === id
          ? { ...fs, completed: completed !== undefined ? completed : !fs.completed }
          : fs,
      ),
    }));
  }, []);

  const exportJson = useCallback(() => {
    return JSON.stringify(state, null, 2);
  }, [state]);

  const importJson = useCallback((raw: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(raw) as AppState;
      if (!parsed || typeof parsed !== 'object' || !parsed.profile || !Array.isArray(parsed.tasks)) {
        return { ok: false, error: 'Geçersiz yedek dosyası biçimi.' };
      }
      setState({
        ...createDemoState(),
        ...parsed,
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'JSON dosyası okunamadı.' };
    }
  }, []);

  const resetDemoData = useCallback(() => {
    setState((prev) => ({
      ...createDemoState(),
      apiKey: prev.apiKey,
    }));
  }, []);

  const startFreshProfile = useCallback(
    (name: string, targetSchool: string, targetScore: number) => {
      const today = toLocalISODate();
      setState((prev) => ({
        profile: {
          name: name.trim() || 'Öğrenci',
          targetSchool: targetSchool.trim() || 'Fen Lisesi',
          targetScore: Number.isFinite(targetScore) ? Math.min(500, Math.max(200, targetScore)) : 460,
          examDate: getNextLgsExamDate(),
          onboarded: true,
          routine: [
            {
              id: makeId('rt'),
              title: 'OKUL',
              type: 'okul',
              days: [1, 2, 3, 4, 5],
              startTime: '08:30',
              endTime: '15:10',
            },
          ],
        },
        apiKey: prev.apiKey,
        tasks: [],
        resources: LGS_SUBJECTS.flatMap((subject) => [
          {
            id: makeId('r'),
            subject,
            name: `MEB ${subject} Ders Kitabı`,
            category: 'meb_ders' as ResourceCategory,
            status: 'aktif' as ResourceStatus,
          },
          {
            id: makeId('r'),
            subject,
            name: `MEB ${subject} Çalışma Kitabı`,
            category: 'meb_calisma' as ResourceCategory,
            status: 'aktif' as ResourceStatus,
          },
          {
            id: makeId('r'),
            subject,
            name: `MEB ${subject} Örnek Sorular`,
            category: 'meb_ornek' as ResourceCategory,
            status: 'aktif' as ResourceStatus,
          },
        ]),
        mockExams: [],
        messages: [
          {
            id: makeId('m'),
            role: 'lala',
            text: `selam ${name.trim().toLocaleLowerCase('tr-TR') || 'dostum'}, sıfırdan başlıyoruz. önce ayarlardan ana ve yedek kaynaklarını gir, sonra ilk programı kuralım`,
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
            targetRoute: 'adventure',
          },
          {
            id: 'fs-2',
            title: 'Ders kaynaklarını ekle',
            description: 'Ana kaynak, yedekler ve MEB kitaplarını işaretle.',
            completed: false,
            targetRoute: 'settings',
          },
        ],
        dailyActivity: { [today]: 0 },
        streakDays: 0,
      }));
    },
    [],
  );

  const value: AppContextValue = useMemo(
    () => ({
      state,
      effectiveApiKey,
      apiKeySource,
      lalaMood,
      setFocusActive,
      setApiKey,
      updateProfile,
      addRoutineBlock,
      updateRoutineBlock,
      deleteRoutineBlock,
      addTask,
      updateTask,
      toggleTaskCompleted,
      deleteTask,
      getSuggestedSourceNote,
      addResource,
      updateResource,
      deleteResource,
      promoteBackupToPrimary,
      toggleMebBook,
      addMockExam,
      deleteMockExam,
      addWeakTopicsToPlan,
      addMessage,
      toggleMessageStar,
      deleteMessage,
      clearMessages,
      addGalleryEntry,
      toggleFirstStep,
      exportJson,
      importJson,
      resetDemoData,
      startFreshProfile,
    }),
    [
      state,
      effectiveApiKey,
      apiKeySource,
      lalaMood,
      setApiKey,
      updateProfile,
      addRoutineBlock,
      updateRoutineBlock,
      deleteRoutineBlock,
      addTask,
      updateTask,
      toggleTaskCompleted,
      deleteTask,
      getSuggestedSourceNote,
      addResource,
      updateResource,
      deleteResource,
      promoteBackupToPrimary,
      toggleMebBook,
      addMockExam,
      deleteMockExam,
      addWeakTopicsToPlan,
      addMessage,
      toggleMessageStar,
      deleteMessage,
      clearMessages,
      addGalleryEntry,
      toggleFirstStep,
      exportJson,
      importJson,
      resetDemoData,
      startFreshProfile,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
