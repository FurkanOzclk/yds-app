/**
 * Donma kök nedeni (0.9.1, gerçek cihaz): Hermes/Android'de toLocaleLowerCase(locale) ve normalize()
 * her çağrıda JNI üzerinden Intl'e gider (~onlarca µs). Quiz üreteçleri tüm kelime listesi × soru sayısı
 * kadar, kelime araması her tuşta tüm liste kadar çağırıyordu → saniyelerce kilitli JS iş parçacığı.
 * Bu test, sıcak döngülerde liste boyutuyla orantılı Intl çağrısı olmadığını garanti eder.
 */
import type { SlimWord } from '../../content/types';
import { DEFAULT_FILTERS, searchWords } from '../../content';
import { makeContextQuiz, makeLinkerQuiz, makeQuiz, makeSynonymQuiz } from '../quiz';
import { lowerTr } from '../text';
import { gamePool, makeLetters, makeListen, makeMatch, makeSpeed } from '../games';

const N = 3000;
const w = (i: number, o: Partial<SlimWord> = {}): SlimWord => ({
  id: `w${i}`, lemma: `Word${i}`, pos: ['noun'], cefr: 'B2', tr: [`anlam${i}`, `İkinci${i}`], def_en: '', example_en: `We saw word${i} here.`, example_tr: '',
  family: [], synonyms: [`syn${i}`], yds: { count: 1, exams: [], context: { exam: '2018-1', q: 1, text: `The word${i} was there.` } }, priority: 1, tags: [], idx: i, ...o,
});
const all = Array.from({ length: N }, (_, i) => w(i));
const linkers = Array.from({ length: 200 }, (_, i) => ({ ...w(i), id: `l${i}`, lemma: `link${i}`, kind: 'linker' as const, function: i % 3 ? 'contrast' : 'cause', confused_with: [`link${i + 1}`] }));

function countIntl(f: () => unknown) {
  const p = String.prototype as unknown as Record<string, (...a: unknown[]) => string>;
  const orig = { a: p.toLocaleLowerCase, b: p.normalize, c: p.localeCompare as unknown as (...a: unknown[]) => string };
  let n = 0;
  p.toLocaleLowerCase = function (this: string, ...a) { n++; return orig.a.apply(this, a); };
  p.normalize = function (this: string, ...a) { n++; return orig.b.apply(this, a); };
  p.localeCompare = function (this: string, ...a) { n++; return orig.c.apply(this, a); };
  try {
    f();
  } finally {
    p.toLocaleLowerCase = orig.a;
    p.normalize = orig.b;
    p.localeCompare = orig.c;
  }
  return n;
}

describe('sıcak döngülerde Intl çağrısı yok (Hermes donması)', () => {
  it('quiz üreteçleri liste boyutundan bağımsız', () => {
    expect(countIntl(() => makeQuiz(all.slice(0, 50), all, 'en_tr', 10))).toBeLessThan(20);
    expect(countIntl(() => makeQuiz(all.slice(0, 50), all, 'tr_en', 10))).toBeLessThan(20);
    expect(countIntl(() => makeContextQuiz(all.slice(0, 50), all, 10))).toBeLessThan(20);
    expect(countIntl(() => makeSynonymQuiz(all.slice(0, 50), all, 10))).toBeLessThan(20);
    expect(countIntl(() => makeLinkerQuiz(linkers.slice(0, 20), linkers, 10))).toBeLessThan(20);
  });
  it('kelime araması her tuşta tüm listeyi Intl ile dolaşmaz', () => {
    searchWords(all, 'x', DEFAULT_FILTERS); // dizin ısınır
    expect(countIntl(() => searchWords(all, 'İkinci12', DEFAULT_FILTERS))).toBeLessThan(5);
    expect(searchWords(all, 'ikinci12', DEFAULT_FILTERS)[0].id).toBe('w12');
    expect(searchWords(all, 'WORD7', DEFAULT_FILTERS)[0].id).toBe('w7');
  });
  it('oyun üreteçleri liste boyutunda Intl çağırmaz', () => {
    expect(countIntl(() => {
      const pool = gamePool({ words: all, learned: new Set(), lapsed: new Set(), struggled: [], band: 'B2' });
      makeMatch(pool);
      makeSpeed(pool, all);
      makeLetters(pool);
      makeListen(pool, all);
    })).toBe(0);
  });
  it('Türkçe küçük harf: I→ı, İ→i', () => {
    expect(lowerTr('IŞIK İzmir')).toBe('ışık izmir');
  });
});
