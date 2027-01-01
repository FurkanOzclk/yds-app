/**
 * Gelişim hesapları (H18 §7.5): sınava giden yol, dört halka, haftalık karne, kişisel rekorlar.
 * Saf fonksiyonlar; ekran açılışı için tek geçişte (O(olay)) çalışır, Intl yok.
 */
import type { QuestionType } from '../content/methodsSchema';
import type { AppEvent } from '../db/types';
import { addDays, daysUntil, parseDayKey, studyDay } from './dates';
import { GameId, gameRecords } from './games';
import { weekOf } from './seed';

// ——— Sınava giden yol ———
export interface RoadStop {
  week: number;
  /** Haftanın ilk günü (sınav gününden geriye 7'şer gün). */
  start: string;
  state: 'done' | 'current' | 'next';
  marks: ('placement' | 'mock')[];
}
export interface Road {
  stops: RoadStop[];
  current: number;
  examDate: string;
  daysLeft: number;
}

/** Plan haftası k'nın başlangıcı: planWeek ile aynı eşleme (son hafta sınavdan önceki 7 gün). */
const weekStart = (examDate: string, weeks: number, k: number) => addDays(examDate, -7 * (weeks - k + 1));

export function examRoad(a: { examDate: string; today: string; weeks?: number; placementDays: string[]; mockDays: string[] }): Road {
  const weeks = a.weeks ?? 17;
  const left = Math.max(1, Math.ceil(daysUntil(a.examDate, parseDayKey(a.today).getTime()) / 7));
  const current = Math.min(weeks, Math.max(1, weeks - left + 1));
  const weekFor = (d: string) => {
    for (let k = weeks; k >= 1; k--) if (d >= weekStart(a.examDate, weeks, k)) return k;
    return 1;
  };
  const marks = new Map<number, Set<'placement' | 'mock'>>();
  const add = (d: string, m: 'placement' | 'mock') => {
    if (d >= a.examDate) return;
    const k = weekFor(d);
    const s = marks.get(k) ?? new Set();
    s.add(m);
    marks.set(k, s);
  };
  for (const d of a.placementDays) add(d, 'placement');
  for (const d of a.mockDays) add(d, 'mock');
  const stops: RoadStop[] = Array.from({ length: weeks }, (_, i) => {
    const week = i + 1;
    return { week, start: weekStart(a.examDate, weeks, week), state: week < current ? 'done' : week === current ? 'current' : 'next', marks: [...(marks.get(week) ?? [])] };
  });
  return { stops, current, examDate: a.examDate, daysLeft: Math.max(0, daysUntil(a.examDate, parseDayKey(a.today).getTime())) };
}

// ——— Dört halka ———
export const GRAMMAR_TOPICS_TOTAL = 22;
export const MASTERY_ACC = 0.8;
export const READING_TYPES: QuestionType[] = ['reading', 'paragraph_completion', 'irrelevant_sentence'];

export interface Ring {
  value: number;
  total: number;
  /** 0–1 */
  ratio: number;
}
const ring = (value: number, total: number): Ring => ({ value, total, ratio: total > 0 ? Math.min(1, value / total) : 0 });

/** Ustalaşılan gramer konuları: son 2 sette (puanlı setler) her ikisi de ≥ %80. */
export function masteredTopics(events: AppEvent[]): Set<string> {
  const last = new Map<string, number[]>();
  for (const e of events) {
    if (e.type !== 'grammar_set') continue;
    const p = e.payload as { topic?: string; correct?: number; total?: number };
    if (!p.topic || !p.total) continue;
    const arr = last.get(p.topic) ?? [];
    arr.push((p.correct ?? 0) / p.total);
    if (arr.length > 2) arr.shift();
    last.set(p.topic, arr);
  }
  return new Set([...last].filter(([, a]) => a.length === 2 && a.every((x) => x >= MASTERY_ACC)).map(([t]) => t));
}

/**
 * Soru tipi doğrulukları (deneme dahil, her sorunun son cevabı). `typeOf` soru id → tip
 * (soru bankasından); bilinmeyen sorular atlanır.
 */
export function typeAccuracy(events: AppEvent[], typeOf: (id: string) => QuestionType | undefined): Map<QuestionType, { correct: number; total: number }> {
  const last = new Map<string, boolean>();
  for (const e of events) if (e.type === 'question_answer' && e.payload.question) last.set(String(e.payload.question), !!e.payload.correct);
  const out = new Map<QuestionType, { correct: number; total: number }>();
  for (const [id, ok] of last) {
    const t = typeOf(id);
    if (!t) continue;
    const s = out.get(t) ?? { correct: 0, total: 0 };
    s.total++;
    if (ok) s.correct++;
    out.set(t, s);
  }
  return out;
}

export function progressRings(a: { learned: number; coreTotal: number; events: AppEvent[]; typeOf: (id: string) => QuestionType | undefined; grammarTotal?: number }) {
  const acc = typeAccuracy(a.events, a.typeOf);
  let rc = 0;
  let rt = 0;
  for (const t of READING_TYPES) {
    rc += acc.get(t)?.correct ?? 0;
    rt += acc.get(t)?.total ?? 0;
  }
  const typeRatios = [...acc.values()].filter((s) => s.total > 0).map((s) => s.correct / s.total);
  const avg = typeRatios.length ? typeRatios.reduce((x, y) => x + y, 0) / typeRatios.length : 0;
  return {
    vocab: ring(a.learned, a.coreTotal),
    grammar: ring(masteredTopics(a.events).size, a.grammarTotal ?? GRAMMAR_TOPICS_TOTAL),
    reading: ring(rc, rt),
    types: { value: Math.round(avg * 100), total: 100, ratio: avg, count: typeRatios.length },
  };
}

// ——— Haftalık karne ———
export interface WeekStats {
  xp: number;
  newWords: number;
  reviews: number;
  /** 0–1; cevap yoksa null. */
  accuracy: number | null;
  days: number;
}
export interface WeeklyReport {
  week: string;
  thisWeek: WeekStats;
  lastWeek: WeekStats;
  arrows: Record<keyof WeekStats, 'up' | 'down' | 'same'>;
  comment: string;
}

/** Hafta (Pazartesi) istatistikleri: kart tekrarı, ilk kez görülen kelime, quiz+soru doğruluğu, ≥1 olaylı gün. */
export function weekStats(events: AppEvent[], xpByDay: Map<string, number>, monday: string): WeekStats {
  const end = addDays(monday, 7);
  const seen = new Set<string>();
  const days = new Set<string>();
  let newWords = 0;
  let reviews = 0;
  let ok = 0;
  let total = 0;
  for (const e of events) {
    const d = studyDay(e.ts);
    if (e.type === 'card_review' || e.type === 'card_known') {
      const card = String(e.payload.card ?? '');
      const first = !seen.has(card);
      seen.add(card);
      if (e.type === 'card_known' || d < monday || d >= end) continue;
      reviews++;
      if (first && card.startsWith('word:')) newWords++;
      days.add(d);
      continue;
    }
    if (d < monday || d >= end) continue;
    if (e.type === 'quiz_answer' || (e.type === 'question_answer' && e.payload.source !== 'mock')) {
      total++;
      if (e.payload.correct) ok++;
    }
    if (e.type !== 'mock_pause' && e.type !== 'day_complete') days.add(d);
  }
  let xp = 0;
  for (let i = 0; i < 7; i++) xp += xpByDay.get(addDays(monday, i)) ?? 0;
  return { xp, newWords, reviews, accuracy: total ? ok / total : null, days: days.size };
}

const arrow = (a: number | null, b: number | null, eps = 0): 'up' | 'down' | 'same' => (a === null || b === null || Math.abs(a - b) <= eps ? 'same' : a > b ? 'up' : 'down');

/** Bu hafta vs geçen hafta; oklar ve tek cümlelik yorum (sen dili, emoji yok). */
export function weeklyReport(events: AppEvent[], xpByDay: Map<string, number>, today: string): WeeklyReport {
  const week = weekOf(today);
  const thisWeek = weekStats(events, xpByDay, week);
  const lastWeek = weekStats(events, xpByDay, addDays(week, -7));
  const arrows = {
    xp: arrow(thisWeek.xp, lastWeek.xp),
    newWords: arrow(thisWeek.newWords, lastWeek.newWords),
    reviews: arrow(thisWeek.reviews, lastWeek.reviews),
    accuracy: arrow(thisWeek.accuracy, lastWeek.accuracy, 0.02),
    days: arrow(thisWeek.days, lastWeek.days),
  };
  const ups = Object.values(arrows).filter((x) => x === 'up').length;
  const downs = Object.values(arrows).filter((x) => x === 'down').length;
  let comment: string;
  if (!lastWeek.xp && !lastWeek.days) comment = thisWeek.days ? 'İlk haftan yolda; gelecek hafta kendinle yarışacaksın.' : 'Bu hafta henüz başlamadın; on dakika bile sayılır.';
  else if (!thisWeek.days && !thisWeek.xp) comment = today === week ? 'Yeni hafta başladı; geçen haftanın izinden devam.' : 'Bu hafta henüz başlamadın; on dakika bile sayılır.';
  else if (arrows.accuracy === 'up' && ups >= 3) comment = 'Hem daha çok çalıştın hem daha isabetlisin. Harika bir hafta.';
  else if (ups >= 3) comment = 'Geçen haftayı geride bıraktın, tempo sende.';
  else if (arrows.accuracy === 'up') comment = 'Doğru oranın yükseldi; az ama öz çalışıyorsun.';
  else if (downs >= 3 && today === addDays(week, 6)) comment = 'Bu hafta biraz yavaşladın; yarın yeni hafta, yeni sayfa.';
  else if (downs >= 3) comment = 'Hafta bitmedi; birkaç kısa oturumla farkı kapatabilirsin.';
  else comment = 'Dengeli bir hafta; ritmini koruyorsun.';
  return { week, thisWeek, lastWeek, arrows, comment };
}

// ——— Kişisel rekorlar ———
export interface Records {
  longestStreak: number;
  bestXpDay: { day: string; xp: number } | null;
  bestMock: { exam: string; day: string; score: number } | null;
  maxCombo: number;
  games: Partial<Record<GameId, number>>;
}

export function personalRecords(events: AppEvent[], xpByDay: Map<string, number>, longestStreak: number): Records {
  let bestXpDay: Records['bestXpDay'] = null;
  for (const [day, xp] of xpByDay) if (!bestXpDay || xp > bestXpDay.xp || (xp === bestXpDay.xp && day < bestXpDay.day)) bestXpDay = { day, xp };
  let bestMock: Records['bestMock'] = null;
  let maxCombo = 0;
  for (const e of events) {
    if (e.type === 'mock_finish') {
      const score = Number(e.payload.score ?? 0);
      if (!bestMock || score > bestMock.score) bestMock = { exam: String(e.payload.exam), day: studyDay(e.ts), score };
    } else if (e.type === 'quiz_answer' || e.type === 'question_answer') {
      maxCombo = Math.max(maxCombo, Number(e.payload.combo ?? 0));
    } else if (e.type === 'game_round') {
      maxCombo = Math.max(maxCombo, Number(e.payload.maxCombo ?? 0));
    }
  }
  return { longestStreak, bestXpDay, bestMock, maxCombo, games: gameRecords(events) };
}
