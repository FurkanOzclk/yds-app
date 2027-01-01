/**
 * Soru bankası (ortak soru formatı, §7) ve yöntem içeriği (content/methods) şemaları.
 * Özgün sorular (practice.json) ve ÖSYM soruları (content/questions) aynı biçime indirgenir;
 * soru ekranı ve veri katmanı kaynağı bilmez.
 */
import { z } from 'zod';

export const QUESTION_TYPES = [
  'vocabulary',
  'grammar',
  'cloze',
  'sentence_completion',
  'translation_en_tr',
  'translation_tr_en',
  'reading',
  'dialogue',
  'restatement',
  'paragraph_completion',
  'irrelevant_sentence',
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

/** Tasarım §7: deneme sınavına ayrılan gerçek sınavlar; başka içerikte görünmez. */
export const MOCK_RESERVED_EXAMS = ['2020-1', '2021-1', '2021-2'];

const LETTERS = ['A', 'B', 'C', 'D', 'E'] as const;

const QuestionSchema = z.looseObject({
  id: z.string().min(1),
  source: z.enum(['osym', 'original']),
  exam: z.string().nullable(),
  number: z.number().int().nullable(),
  type: z.enum(QUESTION_TYPES),
  passage_id: z.string().nullable(),
  stem: z.string().min(1),
  options: z.object({ A: z.string(), B: z.string(), C: z.string(), D: z.string(), E: z.string() }),
  answer: z.enum(LETTERS),
  explanation_tr: z.string().nullish(),
  grammar_topics: z.array(z.string()).nullish(),
  strategy_ids: z.array(z.string()).nullish(),
  difficulty: z.number().nullish(),
  mock_set: z.string().nullish(),
  mock_number: z.number().int().nullish(),
});

const PassageSchema = z.looseObject({
  id: z.string().min(1),
  exam: z.string().nullable(),
  type: z.enum(['cloze', 'reading']),
  text: z.string().min(1),
  question_ids: z.array(z.string()),
});

export interface Question {
  id: string;
  source: 'osym' | 'original';
  exam: string | null;
  number: number | null;
  type: QuestionType;
  passage_id: string | null;
  stem: string;
  options: Record<(typeof LETTERS)[number], string>;
  answer: (typeof LETTERS)[number];
  explanation_tr: string | null;
  grammar_topics: string[];
  strategy_ids: string[];
  difficulty: number | null;
  mock_set: string | null;
  /** Kaynak grubu: 'grammar' = gramer alıştırması (tip pratiğine girmez). */
  group: string | null;
}

export interface Passage {
  id: string;
  exam: string | null;
  type: 'cloze' | 'reading';
  text: string;
  question_ids: string[];
}

export interface Exam {
  id: string;
  date: string;
  title: string;
}

export interface QuestionBank {
  questions: Question[];
  passages: Passage[];
  /** Gerçek sınavlar (content/questions/exams.json). */
  exams?: Exam[];
}

function collect<T>(schema: z.ZodType<T>, items: unknown, label: string, errors: string[]): T[] {
  if (!Array.isArray(items)) {
    errors.push(`${label}: dizi değil`);
    return [];
  }
  const out: T[] = [];
  items.forEach((it, i) => {
    const r = schema.safeParse(it);
    if (r.success) out.push(r.data);
    else if (errors.length < 20) {
      const iss = r.error.issues[0];
      errors.push(`${label} #${i} (${(it as { id?: string })?.id ?? '?'}): ${iss.path.join('.')} — ${iss.message}`);
    }
  });
  return out;
}

const slimQuestion = (q: z.infer<typeof QuestionSchema>): Question => ({
  id: q.id,
  source: q.source,
  exam: q.exam,
  number: q.mock_set && q.mock_number ? q.mock_number : q.number,
  type: q.type,
  passage_id: q.passage_id,
  stem: q.stem,
  options: q.options,
  answer: q.answer,
  explanation_tr: q.explanation_tr ?? null,
  grammar_topics: q.grammar_topics ?? [],
  strategy_ids: q.strategy_ids ?? [],
  difficulty: q.difficulty ?? null,
  mock_set: q.mock_set ?? null,
  group: null,
});

const slimPassage = (p: z.infer<typeof PassageSchema>): Passage => ({
  id: p.id,
  exam: p.exam,
  type: p.type,
  text: p.text,
  question_ids: p.question_ids,
});

export function validateQuestionBank(input: {
  practice: unknown;
  osym: unknown;
  osymPassages: unknown;
  grammarExercises?: unknown;
  exams?: unknown;
  /** content/methods/mock-passages.json (özgün deneme parçaları; isteğe bağlı). */
  mockPassages?: unknown;
}): { bank: QuestionBank; errors: string[] } {
  const errors: string[] = [];
  const pr = input.practice as { questions?: unknown; passages?: unknown };
  const questions = [
    ...collect(QuestionSchema, pr?.questions, 'practice.questions', errors),
    ...collect(QuestionSchema, input.osym, 'questions.json', errors),
  ].map(slimQuestion);
  for (const q of collect(QuestionSchema, input.grammarExercises ?? [], 'grammar/exercises.json', errors)) {
    questions.push({ ...slimQuestion(q), group: 'grammar' });
  }
  const passages = [
    ...collect(PassageSchema, pr?.passages, 'practice.passages', errors),
    ...collect(PassageSchema, input.osymPassages, 'passages.json', errors),
    ...collect(PassageSchema, input.mockPassages ?? [], 'mock-passages.json', errors),
  ].map(slimPassage);

  const qIds = new Set<string>();
  for (const q of questions) {
    if (qIds.has(q.id)) errors.push(`yinelenen soru id: ${q.id}`);
    qIds.add(q.id);
  }
  const pIds = new Set(passages.map((p) => p.id));
  for (const q of questions) {
    if (q.passage_id && !pIds.has(q.passage_id)) errors.push(`${q.id}: parça bulunamadı (${q.passage_id})`);
  }
  for (const p of passages) {
    for (const id of p.question_ids) if (!qIds.has(id)) errors.push(`${p.id}: soru bulunamadı (${id})`);
  }
  const exams = collect(z.looseObject({ id: z.string(), date: z.string(), title: z.string() }), input.exams ?? [], 'exams.json', errors).map((e) => ({ id: e.id, date: e.date, title: e.title }));
  return { bank: { questions, passages, exams }, errors };
}

const StrategySchema = z.looseObject({
  id: z.string(),
  question_type: z.enum(QUESTION_TYPES),
  title_tr: z.string(),
  summary_tr: z.string(),
  steps_md: z.string(),
  pitfalls_md: z.string(),
  time_budget_sec: z.number().positive(),
  worked_examples: z.array(z.object({ question_id: z.string(), walkthrough_md: z.string() })),
});
const TacticSchema = z.looseObject({ id: z.string(), title_tr: z.string(), body_md: z.string() });
const WeekSchema = z.looseObject({
  week: z.number().int().positive(),
  start: z.string(),
  focus_types: z.array(z.enum(QUESTION_TYPES)),
  grammar_topic_ids: z.array(z.string()),
  new_words_per_day: z.number().int().nonnegative(),
  mock_exam: z.number().int().nullable(),
  notes_tr: z.string(),
});
const PlanSchema = z.looseObject({
  exam_date: z.string(),
  plan_start: z.string(),
  default_new_words_per_day: z.number(),
  notes_tr: z.string(),
  weeks: z.array(WeekSchema),
});

export type Strategy = z.infer<typeof StrategySchema>;
export type Tactic = z.infer<typeof TacticSchema>;
export type StudyWeek = z.infer<typeof WeekSchema>;
export type StudyPlan = z.infer<typeof PlanSchema>;
export interface Methods {
  strategies: Strategy[];
  tactics: Tactic[];
  plan: StudyPlan;
}

export function validateMethods(
  input: { strategies: unknown; tactics: unknown; plan: unknown },
  bankIds: Set<string>,
): { methods: Methods; errors: string[] } {
  const errors: string[] = [];
  const strategies = collect(StrategySchema, input.strategies, 'strategies.json', errors);
  const tactics = collect(TacticSchema, input.tactics, 'tactics.json', errors);
  const pr = PlanSchema.safeParse(input.plan);
  if (!pr.success) errors.push('study-plan.json: ' + pr.error.issues[0]?.path.join('.') + ' — ' + pr.error.issues[0]?.message);
  for (const s of strategies) {
    for (const ex of s.worked_examples) {
      if (!bankIds.has(ex.question_id)) errors.push(`${s.id}: örnek soru bankada yok (${ex.question_id})`);
      if (MOCK_RESERVED_EXAMS.some((e) => ex.question_id.startsWith(e + '-'))) {
        errors.push(`${s.id}: ${ex.question_id} deneme sınavına ayrılmış bir sınavdan`);
      }
    }
  }
  const plan = pr.success
    ? pr.data
    : { exam_date: '', plan_start: '', default_new_words_per_day: 20, notes_tr: '', weeks: [] };
  return { methods: { strategies, tactics, plan }, errors };
}
