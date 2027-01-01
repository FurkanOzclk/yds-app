import type { SlimWord } from '../../content/types';
import type { AppEvent } from '../../db/types';
import { seeded } from '../seed';
import {
  DAILY_GAME_XP_CAP, editDistance, gamePool, gameRecords, gameXp, gameXpToday, makeLetters, makeListen, makeMatch, makeSpeed,
  MATCH_PAIRS, MATCH_ROUNDS, scoreLetter, scoreMatch, scoreSpeed, speedMultiplier, struggledWords,
} from '../games';

const w = (id: string, o: Partial<SlimWord> = {}): SlimWord => ({
  id, lemma: id, pos: ['noun'], cefr: 'B2', tr: [`${id}-tr`], def_en: '', example_en: '', example_tr: '', family: [], synonyms: [],
  yds: { count: 1, exams: [], context: null }, priority: 1, tags: [], idx: 0, ...o,
});
const LEMMAS = ['abandon', 'abolish', 'absorb', 'abstain', 'abundant', 'accept', 'access', 'accuse', 'achieve', 'acquire', 'adapt', 'adhere', 'adjust', 'admire', 'admit', 'adopt', 'advance', 'affect', 'afford', 'aggregate', 'beneath', 'benefit', 'betray', 'bias', 'boost', 'brief', 'burden', 'cease', 'claim', 'clarify', 'collapse', 'commit', 'compel', 'concede', 'conduct'];
const words = LEMMAS.map((l, i) => w(l, { idx: i }));
let n = 0;
const at = (day: string) => new Date(`${day}T12:00:00`).getTime();
const ev = (type: AppEvent['type'], day: string, payload: Record<string, unknown> = {}): AppEvent => ({ id: String(++n).padStart(6, '0'), device_id: 'd', ts: at(day), type, payload });

describe('oyun havuzu', () => {
  it('önce zorlanılan, sonra lapse, sonra öğrenilen; yetmezse banttaki öncelik-1 ile tamamlanır', () => {
    const all = [...words, w('basic1', { tags: ['basic'] }), w('lowp', { priority: 2 }), w('c1', { cefr: 'C1' })];
    const p = gamePool({ words: all, learned: new Set(['accept']), lapsed: new Set(['adapt']), struggled: ['bias'], band: 'C1', min: 5 });
    expect(p.slice(0, 3).map((x) => x.id)).toEqual(['bias', 'adapt', 'accept']);
    expect(p[3].id).toBe('c1');
    expect(p).toHaveLength(5);
    expect(p.some((x) => x.id === 'basic1' || x.id === 'lowp')).toBe(false);
  });
});

describe('Eşleştir', () => {
  it('3 tur × 5 benzersiz çift, kelime turlar arasında tekrar etmez', () => {
    const r = makeMatch(words, seeded('m'));
    expect(r).toHaveLength(MATCH_ROUNDS);
    for (const round of r) expect(new Set(round.map((p) => p.tr)).size).toBe(MATCH_PAIRS);
    expect(new Set(r.flat().map((p) => p.id)).size).toBe(MATCH_ROUNDS * MATCH_PAIRS);
    expect(makeMatch(words.slice(0, 7), seeded('m'))).toHaveLength(1);
  });
  it('puan: çift, hata, kombo ve süre bonusu; negatife düşmez', () => {
    expect(scoreMatch({ pairs: 15, mistakes: 0, ms: 60_000 })).toBe(30);
    expect(scoreMatch({ pairs: 15, mistakes: 2, ms: 30_000 })).toBe(30 - 2 + 6);
    expect(scoreMatch({ pairs: 0, mistakes: 20, ms: 200_000 })).toBe(0);
  });
});

describe('Hız turu', () => {
  it('doğru/yanlış eşleşmeler; yanlışta başka kelimenin anlamı', () => {
    const items = makeSpeed(words, words, 40, seeded('s'));
    expect(items).toHaveLength(40);
    for (const it of items) expect(it.shown === `${it.id}-tr`).toBe(it.truth);
    const t = items.filter((x) => x.truth).length;
    expect(t).toBeGreaterThan(8);
    expect(t).toBeLessThan(32);
  });
  it('seri çarpanı: her 3 doğruda +1, en çok ×3; yanlış seriyi sıfırlar', () => {
    expect([1, 3, 4, 6, 7, 30].map(speedMultiplier)).toEqual([1, 1, 2, 2, 3, 3]);
    expect(scoreSpeed(Array(3).fill(true)).score).toBe(3);
    expect(scoreSpeed(Array(6).fill(true)).score).toBe(9);
    expect(scoreSpeed(Array(10).fill(true)).score).toBe(3 + 6 + 12);
    const r = scoreSpeed([true, true, false, true]);
    expect(r).toEqual({ score: 3, correct: 3, maxStreak: 2 });
  });
});

describe('Harf avı', () => {
  it('4–10 harf, karışık harfler cevaptan farklı ama aynı harfler', () => {
    const items = makeLetters([...words, w('ox'), w('extraordinarily'), w('give up')], 50, seeded('l'));
    expect(items.length).toBe(words.filter((x) => x.lemma.length >= 4 && x.lemma.length <= 10).length);
    for (const it of items) {
      expect(it.answer.length).toBeGreaterThanOrEqual(4);
      expect(it.answer.length).toBeLessThanOrEqual(10);
      expect(it.letters.join('')).not.toBe(it.answer);
      expect([...it.letters].sort().join('')).toBe([...it.answer].sort().join(''));
    }
  });
  it('ipucu puanı düşürür, en az 2', () => {
    expect(scoreLetter(6, 0)).toBe(6);
    expect(scoreLetter(6, 2)).toBe(2);
    expect(scoreLetter(4, 5)).toBe(1);
  });
});

describe('Dinle ve seç', () => {
  it('Levenshtein', () => {
    expect(editDistance('adapt', 'adopt')).toBe(1);
    expect(editDistance('kitten', 'sitting')).toBe(3);
    expect(editDistance('', 'abc')).toBe(3);
  });
  it('4 seçenek: cevap + aynı baş harfli, yakın uzunlukta, en benzer 3 kelime', () => {
    const items = makeListen(words, words, 8, seeded('d'));
    expect(items.length).toBeGreaterThan(3);
    for (const it of items) {
      expect(it.options).toHaveLength(4);
      expect(new Set(it.options).size).toBe(4);
      expect(it.options).toContain(it.answer);
      for (const o of it.options) expect(o[0]).toBe(it.answer[0]);
    }
    const adapt = makeListen([w('adapt')], words, 1, seeded('x'))[0];
    expect(adapt.options).toEqual(expect.arrayContaining(['adapt', 'adopt']));
  });
});

describe('XP, zorlanılanlar, rekorlar', () => {
  const day = '2026-12-07';
  it('doğru başına 1 + bonus; günlük 60 tavanı', () => {
    expect(gameXp({ correct: 10, total: 12 }, 0)).toBe(15);
    expect(gameXp({ correct: 6, total: 12 }, 0)).toBe(8);
    expect(gameXp({ correct: 2, total: 12 }, 0)).toBe(2);
    expect(gameXp({ correct: 30, total: 30 }, 50)).toBe(10);
    expect(gameXp({ correct: 30, total: 30 }, DAILY_GAME_XP_CAP)).toBe(0);
  });
  it('bugünkü oyun XP toplamı, zorlanılanlar (21 gün, sıklık sırası), rekorlar', () => {
    const evs = [
      ev('game_round', day, { game: 'speed', score: 120, xp: 20, wrong: ['a', 'b'] }),
      ev('game_round', day, { game: 'speed', score: 90, xp: 15, wrong: ['b'] }),
      ev('game_round', '2026-12-06', { game: 'match', score: 150, xp: 10, wrong: ['c'] }),
      ev('game_round', '2026-11-01', { game: 'letters', score: 40, xp: 5, wrong: ['old'] }),
    ];
    expect(gameXpToday(evs, day)).toBe(35);
    expect(struggledWords(evs, day)).toEqual(['b', 'a', 'c']);
    expect(gameRecords(evs)).toEqual({ speed: 120, match: 150, letters: 40 });
  });
});
