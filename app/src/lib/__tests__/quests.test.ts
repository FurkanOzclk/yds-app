import type { AppEvent } from '../../db/types';
import { addDays } from '../dates';
import { chestXp, dailyCounts, dailyQuests, questProgress, weeklyChallenge, weeklyProgress } from '../quests';

let n = 0;
const at = (day: string, h = 12) => new Date(`${day}T${String(h).padStart(2, '0')}:00:00`).getTime();
const ev = (type: AppEvent['type'], day: string, payload: Record<string, unknown> = {}): AppEvent => ({ id: String(++n).padStart(6, '0'), device_id: 'd', ts: at(day), type, payload });

describe('günlük görevler', () => {
  const day = '2026-12-07';
  it('profil+gün tohumuyla deterministik 3 farklı görev; gün/profil değişince değişebilir', () => {
    const a = dailyQuests({ profileId: 'p1', day, dailyNew: 20, counts: new Map() });
    expect(a).toHaveLength(3);
    expect(new Set(a.map((q) => q.kind)).size).toBe(3);
    expect(dailyQuests({ profileId: 'p1', day, dailyNew: 20, counts: new Map() })).toEqual(a);
    const many = new Set(Array.from({ length: 20 }, (_, i) => dailyQuests({ profileId: 'p1', day: addDays(day, i), dailyNew: 20, counts: new Map() }).map((q) => q.kind).join()));
    expect(many.size).toBeGreaterThan(3);
    expect(dailyQuests({ profileId: 'p1', day, dailyNew: 20, counts: new Map(), grammarAvailable: false }).some((q) => q.kind === 'grammar')).toBe(false);
  });
  it('N: plan ve son 7 günün ortalamasına göre (~%80), sınırlar içinde', () => {
    const counts = new Map([[addDays(day, -1), { reviews: 100, newCards: 20, games: 0, correct: 20, grammarSets: 0, listens: 0 }], [addDays(day, -2), { reviews: 50, newCards: 20, games: 0, correct: 10, grammarSets: 0, listens: 0 }]]);
    const all = Array.from({ length: 40 }, (_, i) => dailyQuests({ profileId: `p${i}`, day, dailyNew: 25, counts })).flat();
    expect(all.find((q) => q.kind === 'review')?.n).toBe(60); // 75*0.8 = 60
    expect(all.find((q) => q.kind === 'new')?.n).toBe(20);
    expect(all.find((q) => q.kind === 'correct')?.n).toBe(10); // 15*0.8 = 12 → 10
    const fresh = Array.from({ length: 40 }, (_, i) => dailyQuests({ profileId: `p${i}`, day, dailyNew: 10, counts: new Map() })).flat();
    expect(fresh.find((q) => q.kind === 'review')?.n).toBe(15);
    expect(fresh.find((q) => q.kind === 'new')?.n).toBe(10);
  });
  it('sayımlar ve ilerleme: yeni kart = ilk kez görülen kart; bilinen kart yeni sayılmaz', () => {
    const evs = [ev('card_known', day, { card: 'word:k:en_tr' }), ev('card_review', day, { card: 'word:a:en_tr' }), ev('card_review', day, { card: 'word:a:en_tr' }), ev('card_review', day, { card: 'word:k:en_tr' }), ev('question_answer', day, { correct: true, source: 'practice' }), ev('question_answer', day, { correct: true, source: 'mock' }), ev('game_round', day), ev('word_listen', day), ev('grammar_set', day)];
    const c = dailyCounts(evs).get(day)!;
    expect(c).toEqual({ reviews: 3, newCards: 1, games: 1, correct: 1, grammarSets: 1, listens: 1 });
    const p = questProgress([{ kind: 'review', n: 3, title: '' }, { kind: 'listen', n: 5, title: '' }, { kind: 'xp_goal', n: 1, title: '' }], c, 160, 150);
    expect(p.map((x) => [x.value, x.done])).toEqual([[3, true], [1, false], [1, true]]);
  });
  it('sandık 20–50 XP, deterministik', () => {
    const xs = Array.from({ length: 50 }, (_, i) => chestXp('p', addDays(day, i)));
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(20);
    expect(Math.max(...xs)).toBeLessThanOrEqual(50);
    expect(chestXp('p', day)).toBe(chestXp('p', day));
  });
});

describe('haftalık meydan okuma', () => {
  it('hafta pazartesiden; profil+hafta tohumuyla sabit; ilerleme hafta içinden', () => {
    const ch = weeklyChallenge('p', '2026-12-09', 20);
    expect(ch.week).toBe('2026-12-07');
    expect(weeklyChallenge('p', '2026-12-13', 20)).toEqual(ch);
    const xp = new Map([['2026-12-07', 200], ['2026-12-08', 160], ['2026-12-06', 999]]);
    const goal = weeklyProgress({ week: '2026-12-07', kind: 'goal_days', n: 5, title: '' }, new Map(), xp, 150);
    expect(goal).toEqual({ value: 2, done: false });
    const counts = new Map([['2026-12-08', { reviews: 120, newCards: 0, games: 0, correct: 0, grammarSets: 0, listens: 0 }], ['2026-12-10', { reviews: 90, newCards: 0, games: 0, correct: 0, grammarSets: 0, listens: 0 }], ['2026-12-14', { reviews: 500, newCards: 0, games: 0, correct: 0, grammarSets: 0, listens: 0 }]]);
    expect(weeklyProgress({ week: '2026-12-07', kind: 'reviews', n: 200, title: '' }, counts, new Map(), 150)).toEqual({ value: 200, done: true });
  });
});
