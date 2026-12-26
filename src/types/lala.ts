export type LgsSubject =
  | 'Türkçe'
  | 'Matematik'
  | 'Fen Bilimleri'
  | 'T.C. İnkılap'
  | 'Din Kültürü'
  | 'İngilizce';

export type LalaMood = 'calm' | 'happy' | 'tired' | 'focus';

export type PageRoute = 'home' | 'plan' | 'chat' | 'adventure' | 'settings';

export type ResourceCategory =
  | 'ana_kaynak'
  | 'yedek_kaynak'
  | 'meb_ders'
  | 'meb_calisma'
  | 'meb_ornek'
  | 'fasikul'
  | 'deneme_brans'
  | 'deneme_genel';

export type ResourceStatus = 'aktif' | 'yedekte' | 'bitti';

export interface StudyResource {
  id: string;
  subject: LgsSubject | 'Genel';
  name: string;
  category: ResourceCategory;
  status: ResourceStatus;
  note?: string;
  solvedCount?: number;
  totalCount?: number;
  progressPct?: number; // 0..100
}

export type RoutineType = 'okul' | 'dershane' | 'ozel_ders' | 'deneme';

export interface DayTimeSlot {
  startTime: string; // HH:MM
  endTime: string; // HH:MM
}

export interface RoutineBlock {
  id: string;
  title: string;
  type: RoutineType;
  /** 1 = Pazartesi ... 7 = Pazar */
  days: number[];
  /** Varsayılan saat (güne özel saat girilmemişse kullanılır) */
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  /** Her gün için ayrı başlangıç/bitiş saati (1=Pzt..7=Paz) */
  dayTimes?: Partial<Record<number, DayTimeSlot>>;
}

export interface StudentProfile {
  name: string;
  targetSchool: string;
  targetScore: number;
  examDate: string; // YYYY-MM-DD
  routine: RoutineBlock[];
  onboarded: boolean;
}

export type RepeatRule = 'none' | 'daily' | 'weekdays' | 'weekly';

export interface PlanTask {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  title: string;
  subject: LgsSubject;
  sourceNote: string;
  completed: boolean;
  durationMin?: number;
  repeatGroupId?: string;
}

export interface SubjectScore {
  subject: LgsSubject;
  correct: number;
  wrong: number;
  blank: number;
}

export interface MockExam {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
  scores: SubjectScore[];
  weakTopics: string[]; // "Matematik: Olasılık" formatında
  notes?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'lala';
  text: string;
  timestamp: string; // ISO string
  dateKey: string; // YYYY-MM-DD
  timeLabel: string; // HH:MM
  /** IndexedDB görsel anahtarı (localStorage kotasını doldurmamak için) */
  imageId?: string;
  /** Eski kayıtlarla uyumluluk veya geçici bellek içi önizleme */
  imageDataUrl?: string;
  starred?: boolean;
  toolBadges?: string[];
  isVoiceSummary?: boolean;
}

export interface PixelArtEntry {
  id: string;
  date: string; // YYYY-MM-DD
  subject: LgsSubject;
  durationMin: number;
  title: string;
  grid: string[][]; // 16x16 hex color grid
}

export interface FirstStepItem {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  targetRoute: PageRoute;
}

export interface AppState {
  profile: StudentProfile;
  apiKey: string;
  tasks: PlanTask[];
  resources: StudyResource[];
  mockExams: MockExam[];
  messages: ChatMessage[];
  gallery: PixelArtEntry[];
  firstSteps: FirstStepItem[];
  /** YYYY-MM-DD -> tamamlanan görev / odak sayısı */
  dailyActivity: Record<string, number>;
  streakDays: number;
}
