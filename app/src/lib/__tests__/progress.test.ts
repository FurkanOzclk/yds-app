import type { AppEvent } from '../../db/types';
import { examRoad, masteredTopics, personalRecords, progressRings, typeAccuracy, weeklyReport, weekStats } from '../progress';

let n = 0;
const at = (day: string, h = 12) => new Date(`${day}T${String(h).padStart(2, '0')}:00:00`).getTime();
const ev = (type: AppEvent['type'], day: string, payload: Record<string, unknown> = {}): AppEvent => ({ id: String(++n).padStart(6, '0'), device_id: 'd', ts: at(day), type, payload });

describe('sınava giden yol', () => {
  const examDate = '2027-03-28';
  it('17 durak, son durak sınavdan önceki hafta; bulunulan hafta planWeek ile aynı', () => {
    const r = examRoad({ examDate, today: '2026-12-07', placementDays: [], mockDays: [] });
    expect(r.stops).toHaveLength(17);
    expect(r.stops[16].start).toBe('2027-03-21');
    expect(r.stops[0].start).toBe('2026-11-29');
    expect(r.current).toBe(2);
    expect(r.stops.map((s) => s.state).slice(0, 3)).toEqual(['done', 'current', 'next']);
    expect(r.daysLeft).toBe(111);
  });
  it('seviye testleri ve denemeler kilometre taşı; sınavdan sonrası ve öncesi sınırda', () => {
    const r = examRoad({ examDate, today: '2027-03-25', placementDays: ['2026-12-07', '2026-01-01'], mockDays: ['2027-01-31', '2027-03-15', '2027-03-28'] });
    expect(r.current).toBe(17);
    expect(r.stops[1].marks).toEqual(['placement']);
    expect(r.stops[0].marks).toEqual(['placement']);
    expect(r.stops.filter((s) => s.marks.includes('mock')).map((s) => s.week)).toEqual([10, 16]);
  });
});

describe('dört halka', () => {
  it('gramer ustalığı: son 2 puanlı set ≥%80', () => {
    const evs = [
      ev('grammar_set', '2026-12-01', { topic: 'a', correct: 9, total: 10 }),
      ev('grammar_set', '2026-12-02', { topic: 'a', correct: 8, total: 10 }),
      ev('grammar_set', '2026-12-01', { topic: 'b', correct: 10, total: 10 }),
      ev('grammar_set', '2026-12-02', { topic: 'b', correct: 5, total: 10 }),
      ev('grammar_set', '2026-12-01', { topic: 'c', correct: 5, total: 10 }),
      ev('grammar_set', '2026-12-02', { topic: 'c', correct: 9, total: 10 }),
      ev('grammar_set', '2026-12-03', { topic: 'c', correct: 10, total: 10 }),
      ev('grammar_set', '2026-12-03', { topic: 'd' }),
      ev('grammar_set', '2026-12-04', { topic: 'd', correct: 10, total: 10 }),
    ];
    expect([...masteredTopics(evs)].sort()).toEqual(['a', 'c']);
  });
  it('soru tipleri: her sorunun son cevabı; okuma = paragraf tipleri; ortalama tip doğruluğu', () => {
    const types: Record<string, 'reading' | 'grammar' | 'paragraph_completion'> = { r1: 'reading', r2: 'reading', g1: 'grammar', p1: 'paragraph_completion' };
    const evs = [
      ev('question_answer', '2026-12-01', { question: 'r1', correct: false }),
      ev('question_answer', '2026-12-02', { question: 'r1', correct: true }),
      ev('question_answer', '2026-12-02', { question: 'r2', correct: false }),
      ev('question_answer', '2026-12-02', { question: 'g1', correct: true }),
      ev('question_answer', '2026-12-02', { question: 'p1', correct: true }),
      ev('question_answer', '2026-12-02', { question: 'zz', correct: true }),
    ];
    expect(typeAccuracy(evs, (id) => types[id]).get('reading')).toEqual({ correct: 1, total: 2 });
    const r = progressRings({ learned: 300, coreTotal: 1200, events: evs, typeOf: (id) => types[id] });
    expect(r.vocab).toEqual({ value: 300, total: 1200, ratio: 0.25 });
    expect(r.grammar.total).toBe(22);
    expect(r.reading).toEqual({ value: 2, total: 3, ratio: 2 / 3 });
    expect(r.types.value).toBe(Math.round(((0.5 + 1 + 1) / 3) * 100));
    expect(progressRings({ learned: 0, coreTotal: 0, events: [], typeOf: () => undefined }).reading.ratio).toBe(0);
  });
});

describe('haftalık karne', () => {
  const xp = new Map([['2026-11-30', 100], ['2026-12-01', 60], ['2026-12-07', 200], ['2026-12-08', 80]]);
  const evs = [
    ev('card_review', '2026-11-30', { card: 'word:a:en_tr' }),
    ev('card_review', '2026-12-01', { card: 'word:a:en_tr' }),
    ev('quiz_answer', '2026-12-01', { correct: false }),
    ev('quiz_answer', '2026-12-01', { correct: true }),
    ev('card_review', '2026-12-07', { card: 'word:b:en_tr' }),
    ev('card_review', '2026-12-07', { card: 'word:c:en_tr' }),
    ev('card_review', '2026-12-08', { card: 'word:a:tr_en' }),
    ev('question_answer', '2026-12-08', { correct: true, source: 'practice' }),
    ev('question_answer', '2026-12-08', { correct: false, source: 'mock' }),
  ];
  it('hafta istatistikleri (Pazartesi başlangıç)', () => {
    expect(weekStats(evs, xp, '2026-11-30')).toEqual({ xp: 160, newWords: 1, reviews: 2, accuracy: 0.5, days: 2 });
    expect(weekStats(evs, xp, '2026-12-07')).toEqual({ xp: 280, newWords: 3, reviews: 3, accuracy: 1, days: 2 });
  });
  it('oklar ve yorum', () => {
    const r = weeklyReport(evs, xp, '2026-12-09');
    expect(r.week).toBe('2026-12-07');
    expect(r.arrows).toEqual({ xp: 'up', newWords: 'up', reviews: 'up', accuracy: 'up', days: 'same' });
    expect(r.comment).toMatch(/isabetli/);
    expect(weeklyReport([], new Map(), '2026-12-09').comment).toMatch(/başlamadın/);
    expect(r.comment.length).toBeLessThanOrEqual(90);
    // Geçen hafta çalışılmış, bu hafta hiç: "dengeli" denmez.
    const last = new Map([['2026-12-02', 40]]);
    expect(weeklyReport([], last, '2026-12-07').comment).toMatch(/Yeni hafta/);
    expect(weeklyReport([], last, '2026-12-09').comment).toMatch(/başlamadın/);
  });
});

describe('kişisel rekorlar', () => {
  it('en iyi XP günü, en iyi deneme, en büyük kombo, oyun rekorları', () => {
    const evs = [
      ev('mock_finish', '2026-12-01', { exam: 'm1', score: 55 }),
      ev('mock_finish', '2026-12-05', { exam: 'm2', score: 62.5 }),
      ev('quiz_answer', '2026-12-01', { correct: true, combo: 12 }),
      ev('question_answer', '2026-12-01', { correct: true, combo: 7 }),
      ev('game_round', '2026-12-02', { game: 'match', score: 140, maxCombo: 15 }),
    ];
    const r = personalRecords(evs, new Map([['2026-12-01', 120], ['2026-12-02', 300], ['2026-12-03', 300]]), 9);
    expect(r).toEqual({ longestStreak: 9, bestXpDay: { day: '2026-12-02', xp: 300 }, bestMock: { exam: 'm2', day: '2026-12-05', score: 62.5 }, maxCombo: 15, games: { match: 140 } });
    expect(personalRecords([], new Map(), 0)).toEqual({ longestStreak: 0, bestXpDay: null, bestMock: null, maxCombo: 0, games: {} });
  });
});
