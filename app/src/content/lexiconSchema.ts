/**
 * Kalıplar (phrases.json), bağlaçlar (linkers.json) ve gramer konuları (topics.json) şemaları.
 * Kalıp ve bağlaçlar kart kuyruğunda kelimelerle aynı biçime (SlimWord + kind) indirgenir.
 */
import { z } from 'zod';
import type { SlimWord } from './types';

const strArr = z.array(z.string()).nullish().transform((v) => v ?? []);
const str = z.string().nullish().transform((v) => v ?? '');
const ctx = z.looseObject({ exam: z.string(), q: z.number(), text: z.string() }).nullish();
const yds = z.looseObject({ count: z.number().int().nonnegative(), exams: strArr, context: ctx });
const prio = z.union([z.literal(1), z.literal(2), z.literal(3)]);

export const PhraseSchema = z.looseObject({
  id: z.string().min(1),
  text: z.string().min(1),
  type: z.string(),
  tr: z.array(z.string()),
  def_en: str,
  example_en: str,
  example_tr: str,
  cefr: z.enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']).nullish(),
  yds,
  priority: prio,
  tags: strArr,
  pattern: str,
});

export const LINKER_FUNCTIONS = ['contrast', 'concession', 'cause', 'result', 'addition', 'condition', 'time', 'purpose', 'example', 'comparison', 'emphasis'] as const;
export type LinkerFunction = (typeof LINKER_FUNCTIONS)[number];

export const LinkerSchema = z.looseObject({
  id: z.string().min(1),
  text: z.string().min(1),
  function: z.enum(LINKER_FUNCTIONS),
  slot: z.string(),
  tr: z.array(z.string()),
  example_en: str,
  example_tr: str,
  similar: strArr,
  confused_with: strArr,
  note: str,
  yds,
  priority: prio,
});

export const TopicSchema = z.looseObject({
  id: z.string().min(1),
  title_tr: z.string(),
  order: z.number(),
  level: z.string(),
  summary_tr: str,
  body_md: str,
  yds_tips_md: str,
  traps_md: str,
  examples: z.array(z.looseObject({ en: z.string(), tr: z.string() })).nullish().transform((v) => v ?? []),
  linker_ids: strArr,
  exercise_ids: strArr,
  osym_question_ids: strArr,
});
export type GrammarTopic = z.infer<typeof TopicSchema>;

export interface LexEntry extends SlimWord {
  kind: 'phrase' | 'linker';
  pattern?: string;
  note?: string;
  function?: LinkerFunction;
  slot?: string;
  confused_with?: string[];
}

const ctxOf = (c: z.infer<typeof ctx>) => (c ? { exam: c.exam, q: c.q, text: c.text } : null);

/** `rel`: kendi listesindeki göreli sıra (0–1); farklı türleri dengeli karıştırmak için. */
export function slimPhrase(p: z.infer<typeof PhraseSchema>, idx: number, total: number): LexEntry {
  return {
    kind: 'phrase',
    id: p.id,
    lemma: p.text,
    pos: [p.type],
    cefr: p.cefr ?? null,
    tr: p.tr.filter((t) => t.trim()),
    def_en: p.def_en,
    example_en: p.example_en,
    example_tr: p.example_tr,
    family: [],
    synonyms: [],
    yds: { count: p.yds.count, exams: p.yds.exams, context: ctxOf(p.yds.context) },
    priority: p.priority,
    tags: p.tags,
    idx,
    rel: total ? idx / total : 0,
    pattern: p.pattern || undefined,
  };
}

export function slimLinker(l: z.infer<typeof LinkerSchema>, idx: number, total: number): LexEntry {
  return {
    kind: 'linker',
    id: l.id,
    lemma: l.text,
    pos: [l.slot],
    cefr: null,
    tr: l.tr.filter((t) => t.trim()),
    def_en: '',
    example_en: l.example_en,
    example_tr: l.example_tr,
    family: [],
    synonyms: l.similar,
    yds: { count: l.yds.count, exams: l.yds.exams, context: ctxOf(l.yds.context) },
    priority: l.priority,
    tags: [],
    idx,
    rel: total ? idx / total : 0,
    note: l.note || undefined,
    function: l.function,
    slot: l.slot,
    confused_with: l.confused_with,
  };
}

export function validateLexicon(input: { phrases: unknown; linkers: unknown; topics: unknown }) {
  const errors: string[] = [];
  const parse = <T>(schema: z.ZodType<T>, items: unknown, label: string): T[] => {
    if (!Array.isArray(items)) return [];
    const out: T[] = [];
    items.forEach((it, i) => {
      const r = schema.safeParse(it);
      if (r.success) out.push(r.data);
      else if (errors.length < 20) errors.push(`${label} #${i} (${(it as { id?: string })?.id ?? '?'}): ${r.error.issues[0].path.join('.')} — ${r.error.issues[0].message}`);
    });
    return out;
  };
  const ph = parse(PhraseSchema, input.phrases, 'phrases.json');
  const li = parse(LinkerSchema, input.linkers, 'linkers.json');
  const topics = parse(TopicSchema, input.topics, 'topics.json').sort((a, b) => a.order - b.order);
  const entries: LexEntry[] = [...ph.map((p, i) => slimPhrase(p, i, ph.length)), ...li.map((l, i) => slimLinker(l, i, li.length))];
  const linkerIds = new Set(li.map((l) => l.id));
  for (const t of topics) for (const id of t.linker_ids) if (!linkerIds.has(id)) errors.push(`${t.id}: bağlaç bulunamadı (${id})`);
  return { entries, topics, errors };
}
