import type { AppEvent } from '../db/types';

/**
 * Kelime id göçü: düzeltilen kayıtların eski id'leri (`aliases`) yeni id'ye taşınır. Yüklemede bellekte
 * uygulanır (depo değişmez) → idempotent; yedekler de aynı yoldan geçer. Silinen id'lere ait olaylar
 * olduğu gibi kalır; içerikte karşılığı olmadığı için kuyruk ve listelerde görünmez.
 */
export function aliasMap(words: { id: string; aliases?: string[] }[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const w of words) for (const a of w.aliases ?? []) if (a !== w.id) m.set(a, w.id);
  return m;
}

/** `word:<id>:<yön>` kart anahtarı ve olay yüklerindeki kelime id'leri. */
export function remapEvents(events: AppEvent[], map: Map<string, string>): AppEvent[] {
  if (!map.size) return events;
  const card = (k: unknown) => {
    if (typeof k !== 'string' || !k.startsWith('word:')) return k;
    const [, id, dir] = k.split(':');
    const to = map.get(id);
    return to ? `word:${to}:${dir}` : k;
  };
  const word = (v: unknown) => (typeof v === 'string' && map.has(v) ? map.get(v)! : v);
  return events.map((e) => {
    const p = e.payload;
    const c = card(p.card);
    const w = word(p.word);
    return c === p.card && w === p.word ? e : { ...e, payload: { ...p, ...(p.card !== undefined ? { card: c } : {}), ...(p.word !== undefined ? { word: w } : {}) } };
  });
}
