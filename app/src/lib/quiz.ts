import { ExamLockCheck, visibleContext } from './context';
import { isEnriched, SlimWord } from '../content/types';
import { lowerEn, lowerTr } from './text';

export type QuizMode = 'en_tr' | 'tr_en';

export interface QuizQuestion {
  wordId: string;
  prompt: string;
  options: string[];
  answer: number;
}

export type Rng = () => number;

export function shuffle<T>(arr: T[], rng: Rng): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const answerText = (w: SlimWord, mode: QuizMode) => (mode === 'en_tr' ? w.tr[0] : w.lemma);
const promptText = (w: SlimWord, mode: QuizMode) => (mode === 'en_tr' ? w.lemma : w.tr.slice(0, 2).join('; '));

const related = (a: SlimWord, b: SlimWord) =>
  a.synonyms.includes(b.id) || b.synonyms.includes(a.id) || a.family.includes(b.id) || b.family.includes(a.id);

/**
 * Çeldirici seçimi: önce aynı sözcük türü + aynı CEFR, sonra aynı tür, sonra herhangi biri.
 * Eş anlamlı/aile ilişkisi olanlar ve doğru cevapla aynı metne sahip olanlar elenir.
 */
function pickDistractors(target: SlimWord, all: SlimWord[], mode: QuizMode, rng: Rng): string[] | null {
  const correct = lowerTr(answerText(target, mode));
  const seen = new Set([correct]);
  const pool = shuffle(
    all.filter((w) => w.id !== target.id && isEnriched(w) && !related(target, w)),
    rng,
  );
  const tiers = [
    pool.filter((w) => w.pos[0] === target.pos[0] && w.cefr === target.cefr),
    pool.filter((w) => w.pos[0] === target.pos[0]),
    pool,
  ];
  const out: string[] = [];
  for (const tier of tiers) {
    for (const w of tier) {
      const t = answerText(w, mode);
      const k = lowerTr(t);
      if (!t || seen.has(k)) continue;
      seen.add(k);
      out.push(t);
      if (out.length === 3) return out;
    }
  }
  return null;
}

export function makeQuiz(pool: SlimWord[], all: SlimWord[], mode: QuizMode, n: number, rng: Rng = Math.random): QuizQuestion[] {
  const out: QuizQuestion[] = [];
  for (const w of shuffle(pool.filter(isEnriched), rng)) {
    if (out.length >= n) break;
    const distractors = pickDistractors(w, all, mode, rng);
    if (!distractors) continue;
    const options = shuffle([answerText(w, mode), ...distractors], rng);
    out.push({ wordId: w.id, prompt: promptText(w, mode), options, answer: options.indexOf(answerText(w, mode)) });
  }
  return out;
}

/**
 * Bağlaç quizi: örnek cümlede bağlaç boşluk olur. Çeldiriciler önce `confused_with`,
 * sonra aynı işlevden, sonra herhangi bir bağlaç.
 */
export function makeLinkerQuiz(pool: SlimWord[], all: SlimWord[], n: number, rng: Rng = Math.random): QuizQuestion[] {
  const byText = new Map(all.map((w) => [lowerEn(w.lemma), w]));
  const out: QuizQuestion[] = [];
  for (const w of shuffle(pool.filter(isEnriched), rng)) {
    if (out.length >= n) break;
    const l = w as SlimWord & { confused_with?: string[]; function?: string };
    const correct = w.lemma;
    const re = new RegExp(`\\b${correct.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    const prompt = w.example_en && re.test(w.example_en) ? w.example_en.replace(re, '----') : w.tr.slice(0, 2).join('; ');
    const seen = new Set([lowerEn(correct)]);
    const opts: string[] = [];
    const add = (t: string) => {
      const k = lowerEn(t);
      if (opts.length < 3 && !seen.has(k)) {
        seen.add(k);
        opts.push(t);
      }
    };
    for (const t of l.confused_with ?? []) add(byText.get(lowerEn(t))?.lemma ?? t);
    const others = shuffle(all.filter((x) => x.id !== w.id), rng);
    for (const x of others.filter((x) => (x as typeof l).function === l.function)) add(x.lemma);
    for (const x of others) add(x.lemma);
    if (opts.length < 3) continue;
    const options = shuffle([correct, ...opts], rng);
    out.push({ wordId: w.id, prompt, options, answer: options.indexOf(correct) });
  }
  return out;
}

/** Kelimenin (ve çekimli biçimlerinin) cümlede geçtiği ilk yer için desen. */
function wordPattern(lemma: string): RegExp {
  const stem = lemma.length > 4 ? lemma.replace(/(e|y)$/, '') : lemma;
  return new RegExp(`\\b${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[a-z]*\\b`, 'i');
}

/** Kelime çeldiricileri (lemma): aynı tür, mümkünse aynı seviye; ilişkili kelimeler hariç. */
function lemmaDistractors(target: SlimWord, all: SlimWord[], rng: Rng, exclude: Set<string>): string[] | null {
  const pool = shuffle(all.filter((w) => w.id !== target.id && isEnriched(w) && !related(target, w) && !exclude.has(lowerEn(w.lemma))), rng);
  const tiers = [pool.filter((w) => w.pos[0] === target.pos[0] && w.cefr === target.cefr), pool.filter((w) => w.pos[0] === target.pos[0]), pool];
  const out: string[] = [];
  const seen = new Set(exclude);
  for (const tier of tiers)
    for (const w of tier) {
      const k = lowerEn(w.lemma);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(w.lemma);
      if (out.length === 3) return out;
    }
  return null;
}

/** Gerçek sınav cümlesinde boşluk (§6): `yds.context` cümlesinde kelime boşluk olur. */
export function makeContextQuiz(pool: SlimWord[], all: SlimWord[], n: number, rng: Rng = Math.random, isLocked: ExamLockCheck = () => false): QuizQuestion[] {
  const out: QuizQuestion[] = [];
  // Denemeye ayrılmış (çözülmemiş) sınavların cümleleri havuza girmez (§7).
  for (const w of shuffle(pool.filter((x) => isEnriched(x) && visibleContext(x, isLocked)), rng)) {
    if (out.length >= n) break;
    const re = wordPattern(w.lemma);
    const text = w.yds.context!.text;
    if (!re.test(text)) continue;
    const d = lemmaDistractors(w, all, rng, new Set([lowerEn(w.lemma)]));
    if (!d) continue;
    const options = shuffle([w.lemma, ...d], rng);
    out.push({ wordId: w.id, prompt: text.replace(re, '----'), options, answer: options.indexOf(w.lemma) });
  }
  return out;
}

/** Eş anlamlı bulma (§6): doğru şık kelimenin eş anlamlılarından biri. */
export function makeSynonymQuiz(pool: SlimWord[], all: SlimWord[], n: number, rng: Rng = Math.random): QuizQuestion[] {
  const out: QuizQuestion[] = [];
  for (const w of shuffle(pool.filter((x) => isEnriched(x) && x.synonyms.length), rng)) {
    if (out.length >= n) break;
    const correct = shuffle(w.synonyms, rng)[0];
    const excl = new Set([w.lemma, ...w.synonyms].map(lowerEn));
    const d = lemmaDistractors(w, all, rng, excl);
    if (!d) continue;
    const options = shuffle([correct, ...d], rng);
    out.push({ wordId: w.id, prompt: w.lemma, options, answer: options.indexOf(correct) });
  }
  return out;
}
