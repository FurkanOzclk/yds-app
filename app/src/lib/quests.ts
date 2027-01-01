/**
 * Günlük görevler ve haftalık meydan okuma (H18 §7.3). Saf: olaylar + bağlam → görevler ve ilerleme.
 * Ödüller olay olarak yazılır (quest_done, chest_open, weekly_done) ve XP defterine girer.
 */
import type { AppEvent } from '../db/types';
import { addDays, studyDay } from './dates';
import { hash, seeded, weekOf } from './seed';

export const QUEST_XP = 10;
export const CHEST_MIN = 20;
export const CHEST_MAX = 50;
export const WEEKLY_XP = 150;
export const QUESTS_PER_DAY = 3;

export type QuestKind = 'review' | 'new' | 'game' | 'correct' | 'grammar' | 'listen' | 'xp_goal';
export interface Quest {
  kind: QuestKind;
  n: number;
  title: string;
}
export interface QuestProgress extends Quest {
  value: number;
  done: boolean;
}

/** Günlük sayımlar (bir gün ya da bir hafta için). */
export interface ActivityCounts {
  reviews: number;
  newCards: number;
  games: number;
  correct: number;
  grammarSets: number;
  listens: number;
}

/** Olaylardan gün → sayımlar. `firstSeen` için olaylar zaman sırasında olmalı. */
export function dailyCounts(events: AppEvent[]): Map<string, ActivityCounts> {
  const m = new Map<string, ActivityCounts>();
  const seenCards = new Set<string>();
  const get = (d: string) => {
    let c = m.get(d);
    if (!c) m.set(d, (c = { reviews: 0, newCards: 0, games: 0, correct: 0, grammarSets: 0, listens: 0 }));
    return c;
  };
  for (const e of events) {
    const p = e.payload as { card?: string; correct?: boolean; extra?: boolean; source?: string };
    switch (e.type) {
      case 'card_review': {
        const c = get(studyDay(e.ts));
        c.reviews++;
        if (p.card && !seenCards.has(p.card)) {
          seenCards.add(p.card);
          c.newCards++;
        }
        break;
      }
      case 'card_known':
        if (p.card) seenCards.add(p.card);
        break;
      case 'question_answer':
        if (p.correct && p.source !== 'mock') get(studyDay(e.ts)).correct++;
        break;
      case 'grammar_set':
        get(studyDay(e.ts)).grammarSets++;
        break;
      case 'game_round':
        get(studyDay(e.ts)).games++;
        break;
      case 'word_listen':
        get(studyDay(e.ts)).listens++;
        break;
    }
  }
  return m;
}

const round5 = (x: number) => Math.max(5, Math.round(x / 5) * 5);
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Son 7 günün (bugün hariç) çalışılan günlerdeki ortalaması; hiç yoksa null. */
function avg7(counts: Map<string, ActivityCounts>, day: string, key: keyof ActivityCounts): number | null {
  let sum = 0;
  let n = 0;
  for (let i = 1; i <= 7; i++) {
    const c = counts.get(addDays(day, -i));
    if (c && c.reviews + c.correct + c.games > 0) {
      sum += c[key];
      n++;
    }
  }
  return n ? sum / n : null;
}

const TITLES: Record<QuestKind, (n: number) => string> = {
  review: (n) => `${n} kart tekrarla`,
  new: (n) => `${n} yeni kelimeyle tanış`,
  game: () => 'Bir mini oyun oyna',
  correct: (n) => `${n} soruyu doğru çöz`,
  grammar: () => 'Bir gramer setini bitir',
  listen: (n) => `${n} kelimeyi sesli dinle`,
  xp_goal: () => 'Günlük XP hedefini tamamla',
};

/**
 * Günün 3 görevi: profil+gün tohumuyla seçilir. N, kişisel plandaki günlük yeni kart ve son 7 günün
 * ortalamasıyla ayarlanır (ortalamanın ~%80'i; ne çok kolay ne çok zor).
 */
export function dailyQuests(a: { profileId: string; day: string; dailyNew: number; counts: Map<string, ActivityCounts>; grammarAvailable?: boolean }): Quest[] {
  const rv = avg7(a.counts, a.day, 'reviews');
  const co = avg7(a.counts, a.day, 'correct');
  const nOf: Record<QuestKind, number> = {
    review: clamp(round5((rv ?? 20) * 0.8), 10, 60),
    new: clamp(round5(a.dailyNew * 0.8), 5, Math.max(5, a.dailyNew)),
    game: 1,
    correct: clamp(round5((co ?? 6) * 0.8), 5, 20),
    grammar: 1,
    listen: 5,
    xp_goal: 1,
  };
  const pool: QuestKind[] = ['review', 'new', 'game', 'correct', 'listen', 'xp_goal', ...(a.grammarAvailable === false ? [] : (['grammar'] as QuestKind[]))];
  const rnd = seeded(`${a.profileId}|${a.day}|quests`);
  const picked: QuestKind[] = [];
  while (picked.length < QUESTS_PER_DAY && pool.length) picked.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  return picked.map((kind) => ({ kind, n: nOf[kind], title: TITLES[kind](nOf[kind]) }));
}

export function questProgress(quests: Quest[], today: ActivityCounts | undefined, xpToday: number, xpGoal: number): QuestProgress[] {
  const c = today ?? { reviews: 0, newCards: 0, games: 0, correct: 0, grammarSets: 0, listens: 0 };
  const value: Record<QuestKind, number> = {
    review: c.reviews,
    new: c.newCards,
    game: c.games,
    correct: c.correct,
    grammar: c.grammarSets,
    listen: c.listens,
    xp_goal: xpToday >= xpGoal ? 1 : 0,
  };
  return quests.map((q) => ({ ...q, value: Math.min(q.n, value[q.kind]), done: value[q.kind] >= q.n }));
}

/** Sandık: 20–50 XP, profil+gün tohumuyla. */
export const chestXp = (profileId: string, day: string) => CHEST_MIN + (hash(`${profileId}|${day}|chest`) % (CHEST_MAX - CHEST_MIN + 1));

export type WeeklyKind = 'goal_days' | 'reviews' | 'games' | 'correct' | 'new_words';
export interface WeeklyChallenge {
  week: string;
  kind: WeeklyKind;
  n: number;
  title: string;
}

/** Haftalık meydan okuma: profil+hafta tohumuyla; yeni kelime hedefi kişisel plana göre. */
export function weeklyChallenge(profileId: string, day: string, dailyNew: number): WeeklyChallenge {
  const week = weekOf(day);
  const opts: { kind: WeeklyKind; n: number; title: string }[] = [
    { kind: 'goal_days', n: 5, title: '5 gün günlük hedefini tut' },
    { kind: 'reviews', n: 200, title: '200 kart tekrarla' },
    { kind: 'games', n: 5, title: '5 mini oyun oyna' },
    { kind: 'correct', n: 60, title: '60 soruyu doğru çöz' },
    { kind: 'new_words', n: round5(dailyNew * 4), title: `${round5(dailyNew * 4)} yeni kelimeyle tanış` },
  ];
  return { week, ...opts[hash(`${profileId}|${week}|weekly`) % opts.length] };
}

export function weeklyProgress(ch: WeeklyChallenge, counts: Map<string, ActivityCounts>, xpByDay: Map<string, number>, xpGoal: number): { value: number; done: boolean } {
  let v = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(ch.week, i);
    const c = counts.get(d);
    if (ch.kind === 'goal_days') v += (xpByDay.get(d) ?? 0) >= xpGoal ? 1 : 0;
    else if (c) v += ch.kind === 'reviews' ? c.reviews : ch.kind === 'games' ? c.games : ch.kind === 'correct' ? c.correct : c.newCards;
  }
  return { value: Math.min(ch.n, v), done: v >= ch.n };
}
