export function toTrDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

/** `GG.AA.YYYY` → `YYYY-MM-DD`; geçersizse null. */
export function parseTrDate(s: string): string | null {
  const m = s.trim().match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export const POS_TR: Record<string, string> = {
  noun: 'isim',
  verb: 'fiil',
  adjective: 'sıfat',
  adverb: 'zarf',
  preposition: 'edat',
  conjunction: 'bağlaç',
  pronoun: 'zamir',
  determiner: 'belirleyici',
  interjection: 'ünlem',
  particle: 'parçacık',
  phrasal_verb: 'phrasal verb',
  collocation: 'eşdizim',
  fixed_expression: 'kalıp ifade',
  prep_phrase: 'edat öbeği',
  conjunction_clause: 'bağlaç + cümle',
  preposition_noun: 'edat + isim',
  adverb_sentence: 'bağlaç zarfı',
  correlative: 'ikili bağlaç',
};

export const posTr = (pos: string[]) => pos.map((p) => POS_TR[p] ?? p).join(', ');

/** Cümlede kelimenin (ve çekimli biçimlerinin) geçtiği yerleri kalın göstermek için parçalar. */
export function highlightParts(text: string, lemma: string): { t: string; b: boolean }[] {
  if (!lemma) return [{ t: text, b: false }];
  const stem = lemma.length > 4 ? lemma.replace(/(e|y)$/, '') : lemma;
  const re = new RegExp(`\\b(${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[a-z]*)`, 'gi');
  const out: { t: string; b: boolean }[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > last) out.push({ t: text.slice(last, m.index), b: false });
    out.push({ t: m[0], b: true });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ t: text.slice(last), b: false });
  return out;
}

export function greeting(now = new Date()): string {
  const h = now.getHours();
  if (h < 5) return 'İyi geceler';
  if (h < 12) return 'Günaydın';
  if (h < 18) return 'İyi günler';
  return 'İyi akşamlar';
}

/**
 * Okunuş satırları: türüne göre farklı okunan kelimede tür başına bir satır ("isim /ˈprezənt/ PRE-zınt"),
 * yoksa tek satır (IPA · Türkçe okunuş). Hiç okunuş yoksa boş.
 */
type PronSrc = { ipa?: string; pron_tr?: string; pos: string[]; ipa_by_pos?: Record<string, string>; pron_tr_by_pos?: Record<string, string> };

/** Okunuş satırları; türe göre farklı okunan kelimede her satır kendi türünü (`pos`) taşır. */
export function pronRows(w: PronSrc): { pos?: string; text: string }[] {
  const ip = w.ipa_by_pos ?? {};
  const pr = w.pron_tr_by_pos ?? {};
  const keys = [...new Set([...Object.keys(ip), ...Object.keys(pr)])];
  if (keys.length) {
    const order = (k: string) => (w.pos.indexOf(k) < 0 ? 99 : w.pos.indexOf(k));
    return keys.sort((a, b) => order(a) - order(b)).map((k) => ({ pos: k, text: [POS_TR[k] ?? k, ip[k], pr[k]].filter(Boolean).join(' ') }));
  }
  const one = [w.ipa, w.pron_tr].filter(Boolean).join('  ·  ');
  return one ? [{ text: one }] : [];
}

export function pronLines(w: PronSrc): string[] {
  return pronRows(w).map((r) => r.text);
}
