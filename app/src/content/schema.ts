import { z } from 'zod';
import type { SlimWord } from './types';

const str = z.string().nullish().transform((v) => v ?? '');
const strArr = z.array(z.string()).nullish().transform((v) => v ?? []);

/** content/words/README.md "Kesin veri formatı" (§7). Ek alanlara izin verilir. */
export const WordSchema = z.looseObject({
  id: z.string().min(1),
  lemma: z.string().min(1),
  pos: strArr,
  cefr: z.enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']).nullish(),
  tr: z.array(z.string()),
  def_en: str,
  example_en: str,
  example_tr: str,
  family: strArr,
  synonyms: strArr,
  yds: z.looseObject({
    count: z.number().int().nonnegative(),
    exams: z.array(z.string()),
    context: z
      .looseObject({ exam: z.string(), q: z.number(), text: z.string() })
      .nullish(),
  }),
  priority: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  tags: strArr,
  ipa: z.string().nullish(),
  pron_tr: z.string().nullish(),
  forms: z.looseObject({ v2: z.string().nullish(), v3: z.string().nullish(), ing: z.string().nullish(), s: z.string().nullish() }).nullish(),
  irregular: z.boolean().nullish(),
  aliases: z.array(z.string()).nullish(),
  audio: z.string().nullish(),
  audio_src: z.looseObject({ kind: z.string().nullish(), author: z.string().nullish(), license: z.string().nullish(), url: z.string().nullish() }).nullish(),
  ipa_by_pos: z.record(z.string(), z.string()).nullish(),
  pron_tr_by_pos: z.record(z.string(), z.string()).nullish(),
});

export function slimWord(raw: z.infer<typeof WordSchema>, idx: number): SlimWord {
  return {
    id: raw.id,
    lemma: raw.lemma,
    pos: raw.pos,
    cefr: raw.cefr ?? null,
    tr: raw.tr.filter((t) => t.trim().length > 0),
    def_en: raw.def_en,
    example_en: raw.example_en,
    example_tr: raw.example_tr,
    family: raw.family,
    synonyms: raw.synonyms,
    yds: {
      count: raw.yds.count,
      exams: raw.yds.exams,
      context: raw.yds.context ? { exam: raw.yds.context.exam, q: raw.yds.context.q, text: raw.yds.context.text } : null,
    },
    priority: raw.priority,
    tags: raw.tags,
    idx,
    ...(raw.ipa ? { ipa: raw.ipa } : {}),
    ...(raw.pron_tr ? { pron_tr: raw.pron_tr } : {}),
    ...(raw.forms ? { forms: { v2: raw.forms.v2 ?? undefined, v3: raw.forms.v3 ?? undefined, ing: raw.forms.ing ?? undefined, s: raw.forms.s ?? undefined } } : {}),
    ...(raw.irregular != null ? { irregular: raw.irregular } : {}),
    ...(raw.aliases?.length ? { aliases: raw.aliases } : {}),
    // Sesin kendisi generated/audio.js haritasından gelir; yalnızca insan kayıtlarının atfı taşınır
    // (7 bin sentez satırı words.js'i şişirmesin; Kokoro atfı Kaynaklar'da tek satır).
    ...(raw.audio_src && raw.audio_src.kind === 'human' ? { audio_src: { author: raw.audio_src.author ?? undefined, license: raw.audio_src.license ?? undefined, url: raw.audio_src.url ?? undefined } } : {}),
    ...(raw.ipa_by_pos && Object.keys(raw.ipa_by_pos).length ? { ipa_by_pos: raw.ipa_by_pos } : {}),
    ...(raw.pron_tr_by_pos && Object.keys(raw.pron_tr_by_pos).length ? { pron_tr_by_pos: raw.pron_tr_by_pos } : {}),
  };
}

/** Tüm listeyi doğrular; hataları (en fazla `maxErrors`) ve inceltilmiş kayıtları döndürür. */
export function validateWords(data: unknown, maxErrors = 10): { words: SlimWord[]; errors: string[] } {
  const errors: string[] = [];
  if (!Array.isArray(data)) return { words: [], errors: ['words.json bir dizi değil'] };
  const words: SlimWord[] = [];
  const ids = new Set<string>();
  data.forEach((item, i) => {
    const r = WordSchema.safeParse(item);
    if (!r.success) {
      if (errors.length < maxErrors) {
        const iss = r.error.issues[0];
        errors.push(`#${i} (${(item as { id?: string })?.id ?? '?'}): ${iss.path.join('.')} — ${iss.message}`);
      }
      return;
    }
    if (ids.has(r.data.id)) {
      if (errors.length < maxErrors) errors.push(`#${i}: yinelenen id "${r.data.id}"`);
      return;
    }
    ids.add(r.data.id);
    words.push(slimWord(r.data, i));
  });
  return { words, errors };
}
