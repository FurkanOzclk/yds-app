/**
 * Seviye testi ve kişisel plan (H16). Saf mantık: uyarlamalı kelime bandı, seviye ve puan tahmini,
 * kişisel plan ve planın haftalık odağa uygulanması.
 */
import { QUESTION_TYPES, type Question, type QuestionBank, type StudyWeek } from '../content/methodsSchema';
import type { SlimWord } from '../content/types';

export const BANDS = ['A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type Band = (typeof BANDS)[number];
export const VOCAB_COUNT = 40;
export const TARGETS = [50, 60, 70, 80, 90] as const;

export interface VocabAnswer {
  band: string;
  correct: boolean;
}

/** B1'den başlar; doğruda bir bant yukarı, yanlışta bir bant aşağı. */
export function nextBand(history: VocabAnswer[]): Band {
  if (!history.length) return 'B1';
  const last = history[history.length - 1];
  const i = Math.max(0, BANDS.indexOf(last.band as Band));
  return BANDS[Math.min(BANDS.length - 1, Math.max(0, i + (last.correct ? 1 : -1)))];
}

function bandStats(answers: VocabAnswer[]) {
  const m = new Map<string, { n: number; ok: number }>();
  for (const a of answers) {
    const s = m.get(a.band) ?? { n: 0, ok: 0 };
    s.n++;
    if (a.correct) s.ok++;
    m.set(a.band, s);
  }
  return m;
}

/** Seviye: en az 3 soru sorulmuş ve %70 doğru yapılmış en yüksek bant; hiçbiri yoksa A1. */
export function vocabLevel(answers: VocabAnswer[]): string {
  const st = bandStats(answers);
  let level = 'A1';
  for (const b of BANDS) {
    const s = st.get(b);
    if (s && s.n >= 3 && s.ok / s.n >= 0.7) level = b;
  }
  return level;
}

/** "Biliyorum" önerisi için emin olunan alt bantlar: seviyenin altında, ≥3 soru, ≥%85. */
export function confidentBands(answers: VocabAnswer[], level: string): Band[] {
  const st = bandStats(answers);
  const li = BANDS.indexOf(level as Band);
  return BANDS.filter((b, i) => {
    const s = st.get(b);
    return i < li && !!s && s.n >= 3 && s.ok / s.n >= 0.85;
  });
}

const VOCAB_WEIGHT: Record<string, number> = { A1: 0.15, A2: 0.3, B1: 0.45, B2: 0.6, C1: 0.78, C2: 0.92 };

/** YDS puan tahmini (100 üzerinden): kelime %25, gramer %25, soru tipleri %50; ±7 aralık. */
export function estimateScore(a: { vocab: string; grammarAcc: number; typesAcc: number }) {
  const p = 0.25 * (VOCAB_WEIGHT[a.vocab] ?? 0.3) + 0.25 * a.grammarAcc + 0.5 * a.typesAcc;
  const mid = Math.round(p * 100);
  return { mid, low: Math.max(0, mid - 7), high: Math.min(100, mid + 7) };
}

export interface PersonalPlan {
  target: number;
  dailyNew: number;
  focusTypes: string[];
  grammarOrder: string[];
  /** Planın başladığı plan haftası (odak dönüşü buradan sayılır). */
  startWeek: number;
}

/**
 * Kişisel plan: günlük yeni kart = kalan çekirdeği sınavdan 3 hafta önce bitirecek hız
 * (hedef açığı ≥10 puan ise +5, ≥20 ise +10; 10–40 arası). Odak tipler zayıftan güçlüye;
 * gramer önce yanlış yapılan konular, sonra kalanlar sırasıyla.
 */
export function makePlan(a: {
  target: number;
  est: number;
  daysLeft: number;
  coreRemaining: number;
  typeAcc: Record<string, number>;
  grammarWrong: string[];
  grammarAll: string[];
  startWeek?: number;
}): PersonalPlan {
  const days = Math.max(1, a.daysLeft - 21);
  const gap = a.target - a.est;
  const boost = gap >= 20 ? 10 : gap >= 10 ? 5 : 0;
  const dailyNew = Math.min(40, Math.max(10, Math.ceil(a.coreRemaining / days) + boost));
  const order = QUESTION_TYPES as readonly string[];
  const focusTypes = Object.keys(a.typeAcc).sort((x, y) => a.typeAcc[x] - a.typeAcc[y] || order.indexOf(x) - order.indexOf(y));
  const grammarOrder = [...a.grammarWrong, ...a.grammarAll.filter((t) => !a.grammarWrong.includes(t))];
  return { target: a.target, dailyNew, focusTypes, grammarOrder, startWeek: a.startWeek ?? 1 };
}

/** Plan varsa haftanın odağı (2 tip) ve gramer konusu plandan; yoksa varsayılan hafta. */
export function effectiveWeek(week: StudyWeek, plan: PersonalPlan | null): StudyWeek {
  if (!plan || !plan.focusTypes.length) return week;
  const k = Math.max(0, week.week - plan.startWeek);
  const n = plan.focusTypes.length;
  const focus = [plan.focusTypes[(k * 2) % n], plan.focusTypes[(k * 2 + 1) % n]].filter((t, i, arr) => arr.indexOf(t) === i);
  const topic = plan.grammarOrder.length ? [plan.grammarOrder[k % plan.grammarOrder.length]] : week.grammar_topic_ids;
  return { ...week, focus_types: focus as StudyWeek['focus_types'], grammar_topic_ids: topic };
}

// ——— Soru seçimi ———

type Rand = () => number;
const pick = <T,>(arr: T[], rnd: Rand) => arr[Math.floor(rnd() * arr.length)];
function shuffle<T>(arr: T[], rnd: Rand): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Bant havuzları: zenginleştirilmiş, temel olmayan, Türkçe anlamı olan kelimeler. */
export function bandPools(words: SlimWord[]): Record<Band, SlimWord[]> {
  const pools = Object.fromEntries(BANDS.map((b) => [b, [] as SlimWord[]])) as Record<Band, SlimWord[]>;
  for (const w of words) {
    if ((w.kind ?? 'word') !== 'word' || !w.tr.length || w.tags.includes('basic')) continue;
    if (w.cefr && (BANDS as readonly string[]).includes(w.cefr)) pools[w.cefr as Band].push(w);
  }
  return pools;
}

export interface VocabQuestion {
  word: SlimWord;
  band: Band;
  options: string[];
  answer: number;
}

/** EN→TR çoktan seçmeli (4 şık); çeldiriciler aynı banttan, anlamı farklı kelimeler. */
export function vocabQuestion(pools: Record<Band, SlimWord[]>, band: Band, used: Set<string>, rnd: Rand = Math.random): VocabQuestion | null {
  let b = band;
  let pool = pools[b].filter((w) => !used.has(w.id));
  if (!pool.length) {
    const alt = BANDS.find((x) => pools[x].some((w) => !used.has(w.id)));
    if (!alt) return null;
    b = alt;
    pool = pools[b].filter((w) => !used.has(w.id));
  }
  const word = pick(pool, rnd);
  const right = word.tr[0];
  const distract: string[] = [];
  for (const w of shuffle(pools[b].length >= 8 ? pools[b] : BANDS.flatMap((x) => pools[x]), rnd)) {
    if (distract.length === 3) break;
    const t = w.tr[0];
    if (w.id !== word.id && t !== right && !word.tr.includes(t) && !distract.includes(t)) distract.push(t);
  }
  const options = shuffle([right, ...distract], rnd);
  return { word, band: b, options, answer: options.indexOf(right) };
}

/** Gramer bölümü: her konudan bir alıştırma (konu sırasıyla). */
export function grammarSection(bank: QuestionBank, topics: { id: string; exercise_ids: string[] }[], rnd: Rand = Math.random): { topic: string; q: Question }[] {
  const byId = new Map(bank.questions.map((q) => [q.id, q]));
  const out: { topic: string; q: Question }[] = [];
  for (const t of topics) {
    const qs = t.exercise_ids.map((id) => byId.get(id)).filter((q): q is Question => !!q);
    if (qs.length) out.push({ topic: t.id, q: pick(qs, rnd) });
  }
  return out;
}

/** Tip bölümü: her tipten 2 özgün soru (deneme setleri, gramer alıştırmaları ve ÖSYM soruları hariç). */
export function typesSection(bank: QuestionBank, perType = 2, rnd: Rand = Math.random): Question[] {
  const out: Question[] = [];
  for (const t of QUESTION_TYPES) {
    const pool = bank.questions.filter((q) => q.type === t && q.source === 'original' && !q.mock_set && q.group !== 'grammar');
    out.push(...shuffle(pool, rnd).slice(0, perType));
  }
  return out;
}

export interface PlacementResult {
  target: number;
  level: string;
  est: { low: number; mid: number; high: number };
  vocab: { band: string; correct: boolean }[];
  grammarAcc: number;
  grammarWrong: string[];
  typeAcc: Record<string, number>;
  typesAcc: number;
  confident: string[];
  plan: PersonalPlan;
}

/** Bölüm cevaplarından sonuç ve plan. */
export function scorePlacement(a: {
  target: number;
  vocab: VocabAnswer[];
  grammar: { topic: string; correct: boolean }[];
  types: { type: string; correct: boolean }[];
  grammarAll: string[];
  daysLeft: number;
  coreRemaining: number;
  startWeek: number;
}): PlacementResult {
  const level = vocabLevel(a.vocab);
  const grammarAcc = a.grammar.length ? a.grammar.filter((g) => g.correct).length / a.grammar.length : 0;
  const per = new Map<string, { n: number; ok: number }>();
  for (const t of a.types) {
    const s = per.get(t.type) ?? { n: 0, ok: 0 };
    s.n++;
    if (t.correct) s.ok++;
    per.set(t.type, s);
  }
  const typeAcc = Object.fromEntries([...per].map(([k, s]) => [k, s.ok / s.n]));
  const typesAcc = a.types.length ? a.types.filter((t) => t.correct).length / a.types.length : 0;
  const est = estimateScore({ vocab: level, grammarAcc, typesAcc });
  const grammarWrong = a.grammar.filter((g) => !g.correct).map((g) => g.topic);
  const plan = makePlan({ target: a.target, est: est.mid, daysLeft: a.daysLeft, coreRemaining: a.coreRemaining, typeAcc, grammarWrong, grammarAll: a.grammarAll, startWeek: a.startWeek });
  return { target: a.target, level, est, vocab: a.vocab, grammarAcc, grammarWrong, typeAcc, typesAcc, confident: confidentBands(a.vocab, level), plan };
}

/** Güçlü (≥%75) ve zayıf (<%50) yönler; tipler ve kelime/gramer bölümleri. */
export function strengths(r: PlacementResult): { strong: string[]; weak: string[] } {
  const items: [string, number][] = [['grammar_section', r.grammarAcc], ...Object.entries(r.typeAcc)];
  return { strong: items.filter(([, v]) => v >= 0.75).map(([k]) => k), weak: items.filter(([, v]) => v < 0.5).map(([k]) => k) };
}

// ——— Gelişim (tüm seviye testleri) ———
export const RETEST_DAYS = 28;
const BAND_ORDER = ['A1', ...BANDS] as string[];

export interface PlacementRecord extends PlacementResult {
  ts: number;
  /** Testin çalışma günü (YYYY-MM-DD). */
  day: string;
}

export interface PlacementProgress {
  count: number;
  /** Önerilen tekrar günü: son testten 28 gün sonra, sınav gününü geçmez. Sınav geçtiyse null. */
  retestDay: string | null;
  retestDue: boolean;
  first: PlacementRecord | null;
  last: PlacementRecord | null;
  /** Seviye adımı farkı (ör. B1→B2 = +1). */
  levelDelta: number;
  scoreDelta: number;
  /** Tip doğruluğu değişimi (iki testte de sorulan tipler), en çok gelişenden geriye. */
  typeDeltas: { type: string; delta: number }[];
  improved: { type: string; delta: number }[];
  behind: { type: string; delta: number }[];
  grammarWrong: { first: number; last: number; delta: number };
  /** Grafik için: test günü ve tahmini puan (orta). */
  series: { day: string; mid: number; low: number; high: number }[];
}

const addDayKey = (key: string, n: number) => {
  const [y, m, d] = key.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
};

/** Saf hesap: testler (eskiden yeniye) → gelişim özeti. `today` ve `examDate` YYYY-MM-DD. */
export function placementProgress(history: PlacementRecord[], today: string, examDate: string): PlacementProgress {
  const h = [...history].sort((a, b) => a.ts - b.ts);
  const first = h[0] ?? null;
  const last = h[h.length - 1] ?? null;
  let retestDay: string | null = null;
  if (last) {
    const d = addDayKey(last.day, RETEST_DAYS);
    retestDay = today >= examDate ? null : d > examDate ? (examDate > today ? addDayKey(examDate, -1) : null) : d;
    if (retestDay && retestDay <= last.day) retestDay = null;
  }
  const typeDeltas =
    first && last && h.length > 1
      ? Object.keys(last.typeAcc)
          .filter((t) => t in first.typeAcc)
          .map((t) => ({ type: t, delta: Math.round((last.typeAcc[t] - first.typeAcc[t]) * 100) }))
          .sort((a, b) => b.delta - a.delta)
      : [];
  const gw = { first: first?.grammarWrong.length ?? 0, last: last?.grammarWrong.length ?? 0 };
  return {
    count: h.length,
    retestDay,
    retestDue: !!retestDay && today >= retestDay,
    first,
    last,
    levelDelta: first && last ? BAND_ORDER.indexOf(last.level) - BAND_ORDER.indexOf(first.level) : 0,
    scoreDelta: first && last ? last.est.mid - first.est.mid : 0,
    typeDeltas,
    improved: typeDeltas.filter((t) => t.delta > 0).slice(0, 2),
    behind: typeDeltas.filter((t) => t.delta <= 0).slice(-2).reverse(),
    grammarWrong: { ...gw, delta: gw.last - gw.first },
    series: h.map((r) => ({ day: r.day, mid: r.est.mid, low: r.est.low, high: r.est.high })),
  };
}
