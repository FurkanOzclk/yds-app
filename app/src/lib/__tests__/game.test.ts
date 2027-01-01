import type { SlimWord } from '../../content/types';
import type { AppEvent } from '../../db/types';
import {
  badges,
  examRoad,
  studyDay,
  streakInfo,
  wordOfDay,
  xpLedger,
} from '../game';

let n = 0;
const at = (y: number, m: number, d: number, h = 10, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const ev = (type: AppEvent['type'], payload: Record<string, unknown>, ts: number): AppEvent => ({
  id: String(++n).padStart(26, '0'),
  device_id: 'D',
  ts,
  type,
  payload,
});
const review = (card: string, rating: number, ts: number, extra?: boolean) =>
  ev('card_review', { card, rating, ...(extra ? { extra } : {}) }, ts);
const quiz = (correct: boolean, combo: number, ts: number, mode = 'en_tr') =>
  ev('quiz_answer', { word: 'w', mode, correct, combo, source: 'mini' }, ts);

const w = (id: string, o: Partial<SlimWord> = {}): SlimWord => ({
  id,
  lemma: id,
  pos: ['noun'],
  cefr: 'B2',
  tr: [`${id}-tr`],
  def_en: '',
  example_en: '',
  example_tr: '',
  family: [],
  synonyms: [],
  yds: { count: 1, exams: [], context: null },
  priority: 1,
  tags: [],
  idx: 0,
  ...o,
});

describe('çalışma günü', () => {
  it('03:00 öncesi önceki güne yazılır', () => {
    expect(studyDay(at(2026, 12, 2, 2, 59))).toBe('2026-12-01');
    expect(studyDay(at(2026, 12, 2, 3, 0))).toBe('2026-12-02');
  });
});

describe('XP', () => {
  it('yeni kart 5, aynı gün ikinci tekrar 0, ertesi gün tekrar 2', () => {
    const l = xpLedger([
      review('word:a:en_tr', 1, at(2026, 12, 1, 10)),
      review('word:a:en_tr', 3, at(2026, 12, 1, 10, 5)),
      review('word:a:en_tr', 3, at(2026, 12, 2, 10)),
    ]);
    expect(l.byDay.get('2026-12-01')).toBe(5);
    expect(l.byDay.get('2026-12-02')).toBe(2);
    expect(l.total).toBe(7);
  });
  it('quiz doğru 3 + kombo bonusu; yanlış XP düşürmez', () => {
    const t = at(2026, 12, 1);
    const l = xpLedger([quiz(true, 1, t), quiz(true, 2, t), quiz(true, 3, t), quiz(false, 0, t), quiz(true, 5, t), quiz(true, 10, t)]);
    // 3 + 3 + (3+1) + 0 + (3+2) + (3+3)
    expect(l.total).toBe(21);
  });
  it('günün kelimesi ve plan bonusu günde bir kez; ekstra tur kartları XP vermez', () => {
    const t = at(2026, 12, 1);
    const l = xpLedger([
      ev('word_of_day', { word: 'x' }, t),
      ev('word_of_day', { word: 'x' }, t + 1),
      ev('day_complete', {}, t),
      ev('day_complete', {}, t + 2),
      review('word:z:en_tr', 4, t, true),
    ]);
    expect(l.total).toBe(60);
  });
});

describe('seri', () => {
  const dayXp = (days: string[], xp = 60) => new Map(days.map((d) => [d, xp]));
  it('gün en az 50 XP ile sayılır', () => {
    const s = streakInfo(new Map([['2026-11-30', 49], ['2026-12-01', 60]]), '2026-12-01');
    expect(s.current).toBe(1);
  });
  it('bugün henüz çalışılmadıysa seri dünden devam eder', () => {
    expect(streakInfo(dayXp(['2026-11-29', '2026-11-30']), '2026-12-01').current).toBe(2);
  });
  it('kaçırılan bir gün haftalık dondurma hakkıyla korunur; ikinci kaçırmada kopar', () => {
    // 2026-11-30 Pazartesi. Salı boş → dondurma; Perşembe boş → hak yok → kopar.
    const s1 = streakInfo(dayXp(['2026-11-30', '2026-12-02']), '2026-12-02');
    expect(s1.current).toBe(2);
    expect(s1.frozen.has('2026-12-01')).toBe(true);
    expect(s1.freezesLeft).toBe(0);
    const s2 = streakInfo(dayXp(['2026-11-30', '2026-12-02', '2026-12-04']), '2026-12-04');
    expect(s2.current).toBe(1);
    expect(s2.longest).toBe(2);
  });
  it('dondurma hakkı Pazartesi yenilenir, en fazla 1 birikir', () => {
    // Paz 29 Kas boş (hak kullanılır), Pzt 30 Kas yenilenir, Salı boş (yeni hak kullanılır).
    const s = streakInfo(dayXp(['2026-11-27', '2026-11-28', '2026-11-30', '2026-12-02']), '2026-12-02');
    expect(s.current).toBe(4);
    expect([...s.frozen].sort()).toEqual(['2026-11-29', '2026-12-01']);
  });
});

describe('rozetler', () => {
  it('ilk adım, kombo x10 ve seviye 10 ölçütleri', () => {
    const t = at(2026, 12, 1);
    const events = [review('word:a:en_tr', 3, t), quiz(true, 10, t)];
    const b = badges({ events, words: [w('a'), w('b')], xp: 4500, longestStreak: 0, weeklyRun: 0 });
    const byId = Object.fromEntries(b.map((x) => [x.id, x]));
    expect(b).toHaveLength(15);
    expect(byId.first_step.earned).toBe(true);
    expect(byId.combo10.earned).toBe(true);
    expect(byId.level10.earned).toBe(true);
    expect(byId.words100.earned).toBe(false);
    expect(byId.words100.progress).toBeCloseTo(0.01);
    expect(byId.core_done.progress).toBeCloseTo(0.5);
  });
  it('yalnızca Tekrar/Zor ile geçilen kart öğrenilmiş sayılmaz', () => {
    const t = at(2026, 12, 1);
    const b = badges({ events: [review('word:a:en_tr', 1, t), review('word:a:en_tr', 2, t)], words: [w('a')], xp: 0, longestStreak: 0, weeklyRun: 0 });
    expect(b.find((x) => x.id === 'core_done')!.earned).toBe(false);
  });
});

describe('günün kelimesi', () => {
  const words = Array.from({ length: 50 }, (_, i) => w(`w${i}`, { idx: i }));
  it('aynı gün ve profil için aynı, farklı günde genellikle farklı', () => {
    const a = wordOfDay(words, new Set(), 'p1', '2026-12-01');
    expect(wordOfDay(words, new Set(), 'p1', '2026-12-01')?.id).toBe(a?.id);
    const days = new Set(['01', '02', '03', '04', '05'].map((d) => wordOfDay(words, new Set(), 'p1', `2026-12-${d}`)?.id));
    expect(days.size).toBeGreaterThan(1);
  });
  it('kartlarda olan, temel ya da Türkçesi olmayan kelimeyi seçmez', () => {
    const pool = [w('a'), w('b', { tags: ['basic'] }), w('c', { tr: [] }), w('d', { priority: 2 })];
    expect(wordOfDay(pool, new Set(['a']), 'p1', '2026-12-01')).toBeNull();
  });
});

describe('sınava giden yol', () => {
  it('başlangıçtan sınava hafta sayısı, şimdiki hafta ve kilometre taşları', () => {
    const r = examRoad({ startDay: '2026-12-01', today: '2026-12-09', examDate: '2027-03-28', coreTotal: 1239, dailyNew: 20 });
    expect(r.weeks).toBe(17);
    expect(r.current).toBe(2);
    expect(r.milestones.has(4)).toBe(true);
    expect(r.milestones.has(9)).toBe(true); // Ocak sonu deneme haftası
    expect(r.goalText).toBe('Hafta 2: 280 çekirdek kelime');
  });
});
