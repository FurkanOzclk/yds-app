import { isBasic, isEnriched, SlimWord } from '../content/types';
import type { Settings } from '../db/types';
import { studyDay } from './dates';
import type { ReplayState } from './srs';

export type Dir = 'en_tr' | 'tr_en';

export type EntryKind = 'word' | 'phrase' | 'linker';

export const cardKey = (id: string, dir: Dir, kind: EntryKind = 'word') => `${kind}:${id}:${dir}`;

/** Ekle/çıkar olaylarındaki kimlik: kelimede düz id (geriye uyum), kalıp/bağlaçta `tür:id`. */
export const entryRef = (w: Pick<SlimWord, 'id' | 'kind'>) => (w.kind && w.kind !== 'word' ? `${w.kind}:${w.id}` : w.id);

export function parseCardKey(key: string): { kind: string; id: string; dir: Dir } {
  const first = key.indexOf(':');
  const last = key.lastIndexOf(':');
  return { kind: key.slice(0, first), id: key.slice(first + 1, last), dir: key.slice(last + 1) as Dir };
}

export const dirsFor = (s: Settings): Dir[] =>
  s.cardDirection === 'both' ? ['en_tr', 'tr_en'] : [s.cardDirection];

export interface Queue {
  due: string[];
  fresh: string[];
  newDoneToday: number;
}

/** Kart kuyruğuna girebilir mi: Türkçesi olmalı; temel kelime ancak elle eklenmişse; çıkarılmamış olmalı. */
export function isQueueable(w: SlimWord, st: ReplayState): boolean {
  const ref = entryRef(w);
  if (!isEnriched(w) || st.removed.has(ref)) return false;
  if (isBasic(w)) return st.added.has(ref);
  return true;
}

export function compareForNew(a: SlimWord, b: SlimWord): number {
  if (a.priority !== b.priority) return a.priority - b.priority;
  if ((a.kind ?? 'word') === (b.kind ?? 'word')) return b.yds.count - a.yds.count || a.idx - b.idx;
  return (a.rel ?? 0) - (b.rel ?? 0);
}

export function buildQueue(args: {
  words: SlimWord[];
  state: ReplayState;
  settings: Settings;
  now: number;
}): Queue {
  const { words, state, settings, now } = args;
  const today = studyDay(now);
  const byId = new Map(words.map((w) => [`${w.kind ?? 'word'}:${w.id}`, w]));

  const due: { key: string; at: number }[] = [];
  let newDoneToday = 0;
  for (const [key, cs] of state.cards) {
    if (cs.firstReviewTs !== undefined && studyDay(cs.firstReviewTs) === today) newDoneToday++;
    if (cs.known || cs.card.reps === 0) continue;
    const { kind, id } = parseCardKey(key);
    const ref = kind === 'word' ? id : `${kind}:${id}`;
    const entry = byId.get(`${kind}:${id}`);
    if (state.removed.has(ref) || (entry && !isEnriched(entry))) continue;
    const at = cs.card.due.getTime();
    if (at <= now) due.push({ key, at });
  }
  due.sort((a, b) => a.at - b.at);

  const limit = Math.max(0, settings.dailyNew - newDoneToday);
  const fresh: string[] = [];
  if (limit > 0) {
    const dirs = dirsFor(settings);
    const candidates = words.filter((w) => isQueueable(w, state)).sort(compareForNew);
    outer: for (const w of candidates) {
      for (const d of dirs) {
        const k = cardKey(w.id, d, w.kind ?? 'word');
        if (state.cards.has(k)) continue;
        fresh.push(k);
        if (fresh.length >= limit) break outer;
      }
    }
  }
  return { due: due.map((d) => d.key), fresh, newDoneToday };
}
