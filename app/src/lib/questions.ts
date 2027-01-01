/**
 * Soru pratiği mantığı (kaynaktan bağımsız): pratik seçimi, yanlışlar defteri, tip istatistiği,
 * çalışma planı haftası ve günün soru seti. Cevaplar `question_answer` olaylarıdır.
 */
import { MOCK_RESERVED_EXAMS, type Question, type QuestionBank, type QuestionType, type StudyPlan, type StudyWeek } from '../content/methodsSchema';
import type { AppEvent } from '../db/types';
import { daysUntil, parseDayKey } from './dates';

export const QUESTION_TYPE_TR: Record<QuestionType, string> = {
  vocabulary: 'Kelime',
  grammar: 'Dilbilgisi',
  cloze: 'Cloze test',
  sentence_completion: 'Cümle tamamlama',
  translation_en_tr: 'Çeviri (İng → Tr)',
  translation_tr_en: 'Çeviri (Tr → İng)',
  reading: 'Okuma',
  dialogue: 'Diyalog',
  restatement: 'Yeniden ifade',
  paragraph_completion: 'Paragraf tamamlama',
  irrelevant_sentence: 'Anlam bütünlüğünü bozan cümle',
};

export type AnswerSource = 'practice' | 'wrongbook' | 'daily';

interface AnswerPayload {
  question: string;
  correct: boolean;
}

const answers = (events: AppEvent[]) =>
  events
    .filter((e) => e.type === 'question_answer')
    .sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1)) as (AppEvent & { payload: AnswerPayload })[];

/** Sorunun son cevabı (doğru/yanlış) ve zamanı. */
export function lastResults(events: AppEvent[]): Map<string, { correct: boolean; ts: number }> {
  const m = new Map<string, { correct: boolean; ts: number }>();
  for (const e of answers(events)) m.set(e.payload.question, { correct: !!e.payload.correct, ts: e.ts });
  return m;
}

/** Yanlışlar defteri: son cevabı yanlış olan sorular (en eski yanlış önce). */
export function wrongBook(events: AppEvent[]): string[] {
  return [...lastResults(events)]
    .filter(([, r]) => !r.correct)
    .sort((a, b) => a[1].ts - b[1].ts)
    .map(([id]) => id);
}

/**
 * Pratik havuzu (§7): özgün sorular + pratik havuzundaki 10 gerçek sınav. Denemeye ayrılan 3 sınav
 * yalnızca kullanıcı o denemeyi bitirdikten sonra (`unlocked`) katılır. Gramer alıştırmaları hariç.
 */
export function practicePool(
  bank: QuestionBank,
  type: QuestionType,
  unlocked: Set<string> = new Set(),
  reserved: string[] = MOCK_RESERVED_EXAMS,
): Question[] {
  return bank.questions.filter(
    (q) =>
      q.type === type &&
      !q.mock_set &&
      q.group !== 'grammar' &&
      (q.source === 'original' || (q.exam !== null && !isExamLocked(q.exam, reserved, unlocked))),
  );
}

/** Denemeye ayrılmış ve henüz denemesi bitirilmemiş sınav: pratikte görünmez (§7). */
export function isExamLocked(exam: string, reserved: string[], unlocked: Set<string>): boolean {
  return reserved.includes(exam) && !unlocked.has(exam);
}

/** Sınav bazında ilerleme: çözülen (en az bir kez), toplam, son cevabı doğru olan. */
export function examProgress(bank: QuestionBank, exam: string, events: AppEvent[]) {
  const last = lastResults(events);
  const qs = bank.questions.filter((q) => q.exam === exam && q.source === 'osym');
  const answered = qs.filter((q) => last.has(q.id));
  return { answered: answered.length, total: qs.length, correct: answered.filter((q) => last.get(q.id)!.correct).length };
}

/** Parçalı sorularda parça grubunu bütün tutarak sırayı genişletir. */
export function expandGroups(order: Question[], bank: QuestionBank, n: number): Question[] {
  const byId = new Map(bank.questions.map((q) => [q.id, q]));
  const passages = new Map(bank.passages.map((p) => [p.id, p]));
  const out: Question[] = [];
  const seen = new Set<string>();
  for (const q of order) {
    if (out.length >= n) break;
    if (seen.has(q.id)) continue;
    const group = q.passage_id
      ? (passages.get(q.passage_id)?.question_ids ?? [q.id]).map((id) => byId.get(id)).filter((x): x is Question => !!x)
      : [q];
    for (const g of group) {
      if (seen.has(g.id)) continue;
      seen.add(g.id);
      out.push(g);
    }
  }
  return out;
}

/** Tip bazında pratik: önce çözülmemiş, sonra yanlış, en son doğru (en eski önce). */
export function pickPractice(a: { bank: QuestionBank; type: QuestionType; events: AppEvent[]; n: number; unlocked?: Set<string>; reserved?: string[] }): Question[] {
  const last = lastResults(a.events);
  const rank = (q: Question) => {
    const r = last.get(q.id);
    return r ? (r.correct ? 2 : 1) : 0;
  };
  const pool = practicePool(a.bank, a.type, a.unlocked, a.reserved).sort((x, y) => {
    const d = rank(x) - rank(y);
    if (d) return d;
    const tx = last.get(x.id)?.ts ?? 0;
    const ty = last.get(y.id)?.ts ?? 0;
    return tx - ty || (x.id < y.id ? -1 : 1);
  });
  return expandGroups(pool, a.bank, a.n);
}

export function typeStats(events: AppEvent[], bank: QuestionBank): Partial<Record<QuestionType, { answered: number; correct: number }>> {
  const types = new Map(bank.questions.map((q) => [q.id, q.type]));
  const out: Partial<Record<QuestionType, { answered: number; correct: number }>> = {};
  for (const e of answers(events)) {
    const t = types.get(e.payload.question);
    if (!t) continue;
    const s = (out[t] ??= { answered: 0, correct: 0 });
    s.answered++;
    if (e.payload.correct) s.correct++;
  }
  return out;
}

/** Plan haftası: sınava kalan haftaya göre (sınav haftası = planın son haftası). */
export function planWeek(plan: StudyPlan, examDate: string, today: string): StudyWeek | null {
  if (!plan.weeks.length) return null;
  const weeksLeft = Math.max(1, Math.ceil(daysUntil(examDate, parseDayKey(today).getTime()) / 7));
  const idx = Math.min(plan.weeks.length, Math.max(1, plan.weeks.length - weeksLeft + 1));
  return plan.weeks[idx - 1];
}

function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export const DAILY_SET_SIZE = 7;

/** Günün soru seti: haftanın odak tiplerinden biri (gün tohumlu), o tipten pratik sırası. */
export function dailySet(a: {
  bank: QuestionBank;
  plan: StudyPlan;
  examDate: string;
  day: string;
  events: AppEvent[];
  n?: number;
  unlocked?: Set<string>;
  reserved?: string[];
}): { type: QuestionType | null; week: StudyWeek | null; questions: Question[] } {
  const week = planWeek(a.plan, a.examDate, a.day);
  const focus = (week?.focus_types ?? []).filter((t) => practicePool(a.bank, t, a.unlocked, a.reserved).length > 0);
  if (!focus.length) return { type: null, week, questions: [] };
  const type = focus[hash(a.day) % focus.length];
  return { type, week, questions: pickPractice({ bank: a.bank, type, events: a.events, n: a.n ?? DAILY_SET_SIZE, unlocked: a.unlocked, reserved: a.reserved }) };
}
