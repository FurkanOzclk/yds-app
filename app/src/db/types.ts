export type SqlParam = string | number | null;

export interface SqlDb {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlParam[]): Promise<void>;
  all<T>(sql: string, params?: SqlParam[]): Promise<T[]>;
  first<T>(sql: string, params?: SqlParam[]): Promise<T | null>;
  tx(fn: () => Promise<void>): Promise<void>;
  close(): Promise<void>;
}

export interface DbFactory {
  open(name: string): Promise<SqlDb>;
  remove(name: string): Promise<void>;
}

/** SHA-256 hex üreten fonksiyon (uygulamada expo-crypto, testte node:crypto). */
export type Hasher = (input: string) => Promise<string>;

export type EventType =
  | 'card_review'
  | 'card_known'
  | 'card_added'
  | 'card_removed'
  | 'quiz_answer'
  | 'word_of_day'
  | 'day_complete'
  | 'question_answer'
  | 'grammar_set'
  | 'mock_answer'
  | 'mock_pause'
  | 'mock_finish'
  | 'placement_result'
  | 'quest_done'
  | 'chest_open'
  | 'weekly_done'
  | 'game_round'
  | 'word_listen';

export interface AppEvent {
  id: string;
  device_id: string;
  ts: number;
  type: EventType;
  payload: Record<string, unknown>;
}

export type CardDirection = 'en_tr' | 'tr_en' | 'both';
export type ThemePref = 'system' | 'light' | 'dark';

export interface Settings {
  examDate: string;
  dailyNew: number;
  cardDirection: CardDirection;
  hideBasic: boolean;
  reminderEnabled: boolean;
  reminderTime: string;
  /** 'daily' = günde bir kez; 'interval' = gün içinde aralıklı. */
  reminderMode: 'daily' | 'interval';
  intervalStart: string;
  intervalEnd: string;
  intervalMinutes: number;
  /** expo hafta günleri (1 = Pazar … 7 = Cumartesi). */
  intervalDays: number[];
  streakReminder: boolean;
  theme: ThemePref;
  lastBackupAt: number | null;
  /** Günlük XP hedefi (§7.2), 50–400. */
  dailyXpGoal: number;
  /** Hafif gün: plan (yeni kart) yarıya iner. */
  lightDay: boolean;
  haptics: boolean;
  /** H18: kısa efekt sesleri (doğru, kutlama, sandık). */
  sfx: boolean;
  /** Kutlaması gösterilmiş rozetler. */
  seenBadges: string[];
  /** Denemeye ayrılan gerçek sınavlar (§7; profil başına değiştirilebilir). */
  reservedExams: string[];
  /** H16: seviye testi planı varsayılan haftalık planın yerine geçer. */
  personalPlan: boolean;
  /** Bugün'deki seviye testi tekrar hatırlatmasının kapatıldığı tekrar günü. */
  retestDismissed: string | null;
  /** H17: TTS sesi (null = ilk açılışta seçilir), hız 0,7–1,1, kayıt tercihi. */
  ttsVoice: string | null;
  ttsRate: number;
  preferRecording: boolean;
  /** H18: son 14 günde gösterilen motivasyon cümleleri (7 gün tekrar yok). */
  motivationSeen: { id: string; day: string }[];
}

export const DEFAULT_SETTINGS: Settings = {
  examDate: '2027-03-28',
  dailyNew: 20,
  cardDirection: 'en_tr',
  hideBasic: true,
  reminderEnabled: false,
  reminderTime: '20:00',
  reminderMode: 'daily',
  intervalStart: '09:00',
  intervalEnd: '19:00',
  intervalMinutes: 45,
  intervalDays: [1, 2, 3, 4, 5, 6, 7],
  streakReminder: false,
  theme: 'dark',
  lastBackupAt: null,
  dailyXpGoal: 150,
  lightDay: false,
  haptics: true,
  sfx: true,
  seenBadges: [],
  reservedExams: ['2020-1', '2021-1', '2021-2'],
  personalPlan: false,
  retestDismissed: null,
  ttsVoice: null,
  ttsRate: 0.9,
  preferRecording: true,
  motivationSeen: [],
};

export interface SettingRow {
  key: string;
  value: unknown;
  updated_at: number;
}

export interface ProfileMeta {
  id: string;
  name: string;
  hasPin: boolean;
  createdAt: number;
  lastOpenedAt: number | null;
}

export const profileDbName = (id: string) => `profile-${id}.db`;
export const REGISTRY_DB = 'registry.db';
