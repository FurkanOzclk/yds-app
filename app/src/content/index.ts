import type { GrammarTopic } from './lexiconSchema';
import { isBasic, isEnriched, SlimWord } from './types';
import { lowerTr } from '../lib/text';

let cache: SlimWord[] | null = null;
let byId: Map<string, SlimWord> | null = null;

export function getWords(): SlimWord[] {
  if (!cache) {
    // Derleme anında `npm run content` ile üretilir (scripts/build-content.ts).
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cache = require('./generated/words.js') as SlimWord[];
  }
  return cache;
}

export function getWord(id: string): SlimWord | undefined {
  if (!byId) byId = new Map(getWords().map((w) => [w.id, w]));
  return byId.get(id);
}

let lex: { entries: SlimWord[]; topics: GrammarTopic[] } | null = null;
function lexicon() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  if (!lex) lex = require('./generated/lexicon.js') as { entries: SlimWord[]; topics: GrammarTopic[] };
  return lex;
}

/** Kalıplar ve bağlaçlar (kind: 'phrase' | 'linker'). */
export const getLexicon = (): SlimWord[] => lexicon().entries;
export const getTopics = (): GrammarTopic[] => lexicon().topics;
export const getTopic = (id: string) => getTopics().find((t) => t.id === id);

let refMap: Map<string, SlimWord> | null = null;
/** `id` (kelime) ya da `phrase:id` / `linker:id` ile kayıt. */
export function getEntryByRef(ref: string): SlimWord | undefined {
  if (!refMap) {
    refMap = new Map<string, SlimWord>();
    for (const w of getWords()) refMap.set(w.id, w);
    for (const e of getLexicon()) refMap.set(`${e.kind}:${e.id}`, e);
  }
  return refMap.get(ref);
}
export const getEntry = (kind: string, id: string) => getEntryByRef(kind === 'word' ? id : `${kind}:${id}`);

export interface WordFilters {
  kinds: ('word' | 'phrase' | 'linker')[];
  levels: string[];
  priorities: number[];
  showBasic: boolean;
  onlyEnriched: boolean;
}

export const DEFAULT_FILTERS: WordFilters = { kinds: [], levels: [], priorities: [], showBasic: false, onlyEnriched: false };

/** Arama dizini: küçük harfli lemma ve anlamlar, liste başına bir kez (Intl'siz; bkz. lib/text). */
const searchIndex = new WeakMap<SlimWord[], Map<SlimWord, { lemma: string; tr: string[] }>>();
function indexOf(words: SlimWord[]) {
  let m = searchIndex.get(words);
  if (!m) {
    m = new Map(words.map((w) => [w, { lemma: lowerTr(w.lemma), tr: w.tr.map(lowerTr) }]));
    searchIndex.set(words, m);
  }
  return m;
}

export function searchWords(words: SlimWord[], query: string, f: WordFilters): SlimWord[] {
  // Yalnızca sorgu normalize edilir (içerik derlemede NFC).
  const q = lowerTr(query.normalize('NFC')).trim();
  const ix = q ? indexOf(words) : null;
  const res = words.filter((w) => {
    if (f.kinds.length && !f.kinds.includes(w.kind ?? 'word')) return false;
    if (!f.showBasic && isBasic(w)) return false;
    if (f.onlyEnriched && !isEnriched(w)) return false;
    if (f.levels.length && !f.levels.includes(w.cefr ?? '?')) return false;
    if (f.priorities.length && !f.priorities.includes(w.priority)) return false;
    if (!ix) return true;
    const e = ix.get(w)!;
    return e.lemma.includes(q) || e.tr.some((t) => t.includes(q));
  });
  if (ix) {
    const rank = (w: SlimWord) => {
      const l = ix.get(w)!.lemma;
      return l === q ? 0 : l.startsWith(q) ? 1 : 2;
    };
    res.sort((a, b) => rank(a) - rank(b) || a.idx - b.idx);
  }
  return res;
}
