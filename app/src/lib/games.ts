/**
 * Mini oyunlar (H18 §7.4): soru üreteçleri, puanlama, günlük XP tavanı, zorlanılan kelimeler, rekorlar.
 * Oyunlar FSRS takvimine dokunmaz; sonuç `game_round` olayıdır. Sıcak döngülerde Intl yok (lib/text).
 */
import type { SlimWord } from '../content/types';
import type { AppEvent } from '../db/types';
import { addDays, studyDay } from './dates';
import { lowerEn } from './text';

export const GAME_IDS = ['match', 'speed', 'letters', 'listen'] as const;
export type GameId = (typeof GAME_IDS)[number];
export const GAME_TITLES: Record<GameId, string> = { match: 'Eşleştir', speed: 'Hız turu', letters: 'Harf avı', listen: 'Dinle ve seç' };
export const DAILY_GAME_XP_CAP = 60;
export const MATCH_ROUNDS = 3;
export const MATCH_PAIRS = 5;
export const SPEED_SECONDS = 60;

type Rng = () => number;
const shuffle = <T,>(a: T[], rng: Rng): T[] => {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
};
const playable = (w: SlimWord) => (w.kind ?? 'word') === 'word' && w.tr.length > 0 && !w.tags.includes('basic');

/**
 * Oyun havuzu: önce öğrenilmiş ve zorlanılan kelimeler (lapse ≥ 1 ya da oyunda yanlış), yetmezse
 * kullanıcının seviye bandındaki öncelik-1 kelimelerle tamamlanır.
 */
export function gamePool(a: { words: SlimWord[]; learned: Set<string>; lapsed: Set<string>; struggled: string[]; band: string | null; min?: number }): SlimWord[] {
  const min = a.min ?? 30;
  const byId = new Map(a.words.filter(playable).map((w) => [w.id, w]));
  const out = new Map<string, SlimWord>();
  for (const id of [...a.struggled, ...a.lapsed, ...a.learned]) {
    const w = byId.get(id);
    if (w) out.set(id, w);
  }
  if (out.size < min) {
    const fill = [...byId.values()].filter((w) => w.priority === 1 && !out.has(w.id));
    const inBand = fill.filter((w) => !a.band || w.cefr === a.band);
    for (const w of [...inBand, ...fill]) {
      if (out.size >= min) break;
      out.set(w.id, w);
    }
  }
  return [...out.values()];
}

// ——— Eşleştir ———
export interface MatchPair {
  id: string;
  en: string;
  tr: string;
}
/** 3 tur × 5 çift; tur içinde Türkçe anlamlar ve İngilizce kelimeler benzersiz. */
export function makeMatch(pool: SlimWord[], rng: Rng = Math.random): MatchPair[][] {
  const rounds: MatchPair[][] = [];
  const used = new Set<string>();
  const list = shuffle(pool, rng);
  for (let r = 0; r < MATCH_ROUNDS; r++) {
    const round: MatchPair[] = [];
    const trs = new Set<string>();
    const ens = new Set<string>();
    for (const w of list) {
      if (round.length === MATCH_PAIRS) break;
      const tr = w.tr[0];
      const en = lowerEn(w.lemma);
      if (used.has(w.id) || trs.has(tr) || ens.has(en)) continue;
      used.add(w.id);
      trs.add(tr);
      ens.add(en);
      round.push({ id: w.id, en: w.lemma, tr });
    }
    if (round.length < MATCH_PAIRS) break;
    rounds.push(round);
  }
  return rounds;
}
/** Puan: çift başına 2, hata başına −1, hız bonusu (60 sn'nin altındaki her 5 sn için +1). */
export function scoreMatch(a: { pairs: number; mistakes: number; ms: number }): number {
  const timeBonus = Math.max(0, Math.round((60 - a.ms / 1000) / 5));
  return Math.max(0, a.pairs * 2 - a.mistakes + timeBonus);
}

// ——— Hız turu ———
export interface SpeedItem {
  id: string;
  en: string;
  shown: string;
  truth: boolean;
}
/** "Kelime = anlam" doğru mu? Yarısı doğru; yanlışlarda başka bir kelimenin anlamı gösterilir. */
export function makeSpeed(pool: SlimWord[], all: SlimWord[], n = 40, rng: Rng = Math.random): SpeedItem[] {
  const others = all.filter(playable);
  const out: SpeedItem[] = [];
  const list = shuffle(pool, rng);
  for (let i = 0; out.length < n && list.length; i++) {
    const w = list[i % list.length];
    const truth = rng() < 0.5;
    if (truth) {
      out.push({ id: w.id, en: w.lemma, shown: w.tr[0], truth });
      continue;
    }
    let shown: string | null = null;
    for (let k = 0; k < 8 && !shown; k++) {
      const o = others[Math.floor(rng() * others.length)];
      if (o && o.id !== w.id && !w.tr.includes(o.tr[0])) shown = o.tr[0];
    }
    out.push(shown ? { id: w.id, en: w.lemma, shown, truth: false } : { id: w.id, en: w.lemma, shown: w.tr[0], truth: true });
  }
  return out;
}
/** Seri çarpanı: her 3 doğruda +1, en çok ×3. */
export const speedMultiplier = (streak: number) => Math.min(3, 1 + Math.floor(Math.max(0, streak - 1) / 3));
/** Doğru başına 1 × seri çarpanı; yanlış seriyi sıfırlar. */
export function scoreSpeed(results: boolean[]): { score: number; correct: number; maxStreak: number } {
  let score = 0;
  let streak = 0;
  let maxStreak = 0;
  let correct = 0;
  for (const ok of results) {
    if (ok) {
      correct++;
      streak++;
      maxStreak = Math.max(maxStreak, streak);
      score += speedMultiplier(streak);
    } else streak = 0;
  }
  return { score, correct, maxStreak };
}

// ——— Harf avı ———
export interface LetterItem {
  id: string;
  answer: string;
  tr: string;
  letters: string[];
}
/** 4–10 harfli (yalnızca a–z) kelimeler; harfler karışık ve kelimenin kendisiyle aynı sırada değil. */
export function makeLetters(pool: SlimWord[], n = 10, rng: Rng = Math.random): LetterItem[] {
  const out: LetterItem[] = [];
  for (const w of shuffle(pool, rng)) {
    if (out.length >= n) break;
    const a = lowerEn(w.lemma);
    if (!/^[a-z]{4,10}$/.test(a) || new Set(a).size < 2) continue;
    let letters = shuffle([...a], rng);
    for (let k = 0; k < 5 && letters.join('') === a; k++) letters = shuffle([...a], rng);
    if (letters.join('') === a) letters = [...a].reverse();
    out.push({ id: w.id, answer: a, tr: w.tr.slice(0, 2).join(', '), letters });
  }
  return out;
}
/** Kelime puanı: harf başına 1; her ipucu −2 (en az 1). İpucu kullanılmadıysa doğru sayılır. */
export const LETTER_HINT_COST = 2;
export const scoreLetter = (len: number, hints: number) => Math.max(1, len - hints * LETTER_HINT_COST);

// ——— Dinle ve seç ———
export interface ListenItem {
  id: string;
  answer: string;
  options: string[];
}
/** Kısa dizeler için Levenshtein (Intl yok). */
export function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
/** Seçenekler yazılış ve sese göre benzer: aynı baş harf, yakın uzunluk, en küçük düzenleme uzaklığı. */
export function makeListen(pool: SlimWord[], all: SlimWord[], n = 8, rng: Rng = Math.random): ListenItem[] {
  const lemmas = [...new Set(all.filter(playable).map((w) => lowerEn(w.lemma)).filter((l) => /^[a-z][a-z -]*$/.test(l)))];
  const byFirst = new Map<string, string[]>();
  for (const l of lemmas) {
    const k = l[0];
    const arr = byFirst.get(k);
    if (arr) arr.push(l);
    else byFirst.set(k, [l]);
  }
  const out: ListenItem[] = [];
  for (const w of shuffle(pool, rng)) {
    if (out.length >= n) break;
    const ans = lowerEn(w.lemma);
    if (!/^[a-z][a-z -]*$/.test(ans)) continue;
    const near = (byFirst.get(ans[0]) ?? [])
      .filter((l) => l !== ans && Math.abs(l.length - ans.length) <= 2)
      .map((l) => ({ l, d: editDistance(l, ans) + rng() * 0.5 }))
      .sort((x, y) => x.d - y.d)
      .slice(0, 3)
      .map((x) => x.l);
    if (near.length < 3) continue;
    out.push({ id: w.id, answer: w.lemma, options: shuffle([w.lemma, ...near], rng) });
  }
  return out;
}

/** Dinle ve seç: doğru başına 3. */
export const LISTEN_POINTS = 3;

// ——— XP, kayıt, zorlanılanlar, rekorlar ———
export interface GameResult {
  game: GameId;
  score: number;
  correct: number;
  total: number;
  /** Yanlış yapılan kelime id'leri. */
  wrong: string[];
  maxCombo?: number;
  ms?: number;
}

/** Bugün oyunlardan kazanılan XP. */
export function gameXpToday(events: AppEvent[], day: string): number {
  let xp = 0;
  for (const e of events) if (e.type === 'game_round' && studyDay(e.ts) === day) xp += Number(e.payload.xp ?? 0);
  return xp;
}

/** Doğru başına 1 XP + oyun sonu bonusu (%80+ → 5, %50+ → 2); günlük 60 XP tavanına kadar. */
export function gameXp(r: Pick<GameResult, 'correct' | 'total'>, usedToday: number): number {
  const acc = r.total ? r.correct / r.total : 0;
  const bonus = acc >= 0.8 ? 5 : acc >= 0.5 ? 2 : 0;
  return Math.max(0, Math.min(DAILY_GAME_XP_CAP - usedToday, r.correct + bonus));
}

/** Zorlandıkların: son 21 günde oyunlarda yanlış yapılan kelimeler, en sık önce. */
export function struggledWords(events: AppEvent[], today: string, days = 21): string[] {
  const from = addDays(today, -days);
  const n = new Map<string, number>();
  for (const e of events) {
    if (e.type !== 'game_round' || studyDay(e.ts) < from) continue;
    for (const id of (e.payload.wrong as string[] | undefined) ?? []) n.set(id, (n.get(id) ?? 0) + 1);
  }
  return [...n].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([id]) => id);
}

/** Her oyunun kişisel rekoru (en yüksek puan); oynanmamışsa yok. */
export function gameRecords(events: AppEvent[]): Partial<Record<GameId, number>> {
  const r: Partial<Record<GameId, number>> = {};
  for (const e of events) {
    if (e.type !== 'game_round') continue;
    const g = e.payload.game as GameId;
    const s = Number(e.payload.score ?? 0);
    if ((r[g] ?? -1) < s) r[g] = s;
  }
  return r;
}
