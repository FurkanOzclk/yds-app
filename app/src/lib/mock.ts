/**
 * Deneme sınavı (§7): ayrılmış 3 gerçek sınav, 80 soru, 180 dk. Durum olay günlüğünden türetilir:
 * `mock_answer` (son seçim geçerli, geçen süre), `mock_pause`, `mock_finish` (sonuç).
 */
import type { Question, QuestionType } from '../content/methodsSchema';
import type { AppEvent } from '../db/types';

export const MOCK_DURATION_MS = 180 * 60_000;
export const POINTS_PER_CORRECT = 1.25;

export interface MockResult {
  correct: number;
  wrong: number;
  empty: number;
  score: number;
  byType: Partial<Record<QuestionType, { correct: number; total: number }>>;
}

export interface MockState {
  status: 'new' | 'in_progress' | 'done';
  answers: Map<string, string>;
  elapsedMs: number;
  remainingMs: number;
  result: MockResult | null;
  finishedAt: number | null;
}

export function mockState(events: AppEvent[], exam: string): MockState {
  const answers = new Map<string, string>();
  let elapsedMs = 0;
  let started = false;
  let result: MockResult | null = null;
  let finishedAt: number | null = null;
  const sorted = [...events].sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1));
  for (const e of sorted) {
    const p = e.payload as { exam?: string; question?: string; choice?: string; elapsedMs?: number };
    if (p.exam !== exam) continue;
    if (e.type === 'mock_answer') {
      started = true;
      if (p.question) {
        if (p.choice) answers.set(p.question, p.choice);
        else answers.delete(p.question);
      }
      elapsedMs = Math.max(elapsedMs, p.elapsedMs ?? 0);
    } else if (e.type === 'mock_pause') {
      started = true;
      elapsedMs = Math.max(elapsedMs, p.elapsedMs ?? 0);
    } else if (e.type === 'mock_finish') {
      result = e.payload as unknown as MockResult;
      finishedAt = e.ts;
    }
  }
  return {
    status: result ? 'done' : started ? 'in_progress' : 'new',
    answers,
    elapsedMs,
    remainingMs: Math.max(0, MOCK_DURATION_MS - elapsedMs),
    result,
    finishedAt,
  };
}

/** Doğru × 1,25; yanlış doğruyu götürmez; boş sayılır. */
export function scoreMock(questions: Question[], answers: Map<string, string>): MockResult {
  const r: MockResult = { correct: 0, wrong: 0, empty: 0, score: 0, byType: {} };
  for (const q of questions) {
    const t = (r.byType[q.type] ??= { correct: 0, total: 0 });
    t.total++;
    const a = answers.get(q.id);
    if (!a) r.empty++;
    else if (a === q.answer) {
      r.correct++;
      t.correct++;
    } else r.wrong++;
  }
  r.score = Math.round(r.correct * POINTS_PER_CORRECT * 100) / 100;
  return r;
}

/** Denemesi bitirilen sınavlar: artık pratik havuzunda. */
export function unlockedExams(events: AppEvent[]): Set<string> {
  const s = new Set<string>();
  for (const e of events) if (e.type === 'mock_finish') s.add(String(e.payload.exam));
  return s;
}

/** Deneme geçmişi (sonuç sırasıyla). */
export function mockHistory(events: AppEvent[]): { exam: string; ts: number; result: MockResult }[] {
  return events
    .filter((e) => e.type === 'mock_finish')
    .sort((a, b) => a.ts - b.ts)
    .map((e) => ({ exam: String(e.payload.exam), ts: e.ts, result: e.payload as unknown as MockResult }));
}

/** Gerçek sınav: "YDS 2021-1"; özgün set: "Özgün deneme 1". */
export const mockTitle = (id: string) => (id.startsWith('mt-mock-') ? `Özgün deneme ${id.slice(8)}` : `YDS ${id}`);
