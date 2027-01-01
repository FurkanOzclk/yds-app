import type { StudyWeek } from '../../content/methodsSchema';
import { BANDS, confidentBands, effectiveWeek, estimateScore, makePlan, nextBand, VOCAB_COUNT, vocabLevel } from '../placement';

const week: StudyWeek = { week: 3, start: '', focus_types: ['vocabulary'], grammar_topic_ids: ['tenses'], new_words_per_day: 20, mock_exam: null, notes_tr: 'n' };

describe('seviye testi: uyarlamalı kelime bölümü', () => {
  it('B1 ile başlar; doğruda bir bant yukarı, yanlışta bir bant aşağı; uçlarda sabit', () => {
    expect(nextBand([])).toBe('B1');
    expect(nextBand([{ band: 'B1', correct: true }])).toBe('B2');
    expect(nextBand([{ band: 'B1', correct: false }])).toBe('A2');
    expect(nextBand([{ band: 'C2', correct: true }])).toBe('C2');
    expect(nextBand([{ band: 'A2', correct: false }])).toBe('A2');
    expect(VOCAB_COUNT).toBe(40);
    expect(BANDS).toEqual(['A2', 'B1', 'B2', 'C1', 'C2']);
  });
  it('seviye: en az 3 soru ve %70 doğru olan en yüksek bant', () => {
    const a = (band: string, ok: number, n: number) => Array.from({ length: n }, (_, i) => ({ band, correct: i < ok }));
    expect(vocabLevel([...a('A2', 4, 4), ...a('B1', 5, 6), ...a('B2', 2, 6), ...a('C1', 1, 1)])).toBe('B1');
    expect(vocabLevel([...a('B1', 3, 3), ...a('B2', 3, 4), ...a('C1', 3, 4)])).toBe('C1');
    expect(vocabLevel(a('A2', 1, 5))).toBe('A1');
  });
  it('emin olunan alt bantlar: seviyenin altında ve ≥%85', () => {
    const a = (band: string, ok: number, n: number) => Array.from({ length: n }, (_, i) => ({ band, correct: i < ok }));
    expect(confidentBands([...a('A2', 4, 4), ...a('B1', 6, 7), ...a('B2', 5, 6)], 'B2')).toEqual(['A2', 'B1']);
    expect(confidentBands([...a('A2', 3, 4), ...a('B1', 6, 7)], 'B1')).toEqual([]);
  });
});

describe('puan tahmini', () => {
  it('tüm bölümler iyiyse yüksek, zayıfsa düşük; aralık 0–100 içinde', () => {
    const hi = estimateScore({ vocab: 'C1', grammarAcc: 0.9, typesAcc: 0.85 });
    const lo = estimateScore({ vocab: 'A2', grammarAcc: 0.3, typesAcc: 0.2 });
    expect(hi.mid).toBeGreaterThan(75);
    expect(lo.mid).toBeLessThan(35);
    expect(hi.high).toBeLessThanOrEqual(100);
    expect(lo.low).toBeGreaterThanOrEqual(0);
    expect(hi.high - hi.low).toBe(14);
  });
});

describe('kişisel plan', () => {
  const base = {
    target: 70,
    startWeek: 3,
    est: 55,
    daysLeft: 112,
    coreRemaining: 1200,
    typeAcc: { vocabulary: 1, grammar: 0.5, cloze: 0, reading: 0.5 } as Record<string, number>,
    grammarWrong: ['passive_voice', 'inversion'],
    grammarAll: ['tenses', 'modals', 'passive_voice', 'inversion'],
  };
  it('günlük yeni kart: çekirdeği sınavdan 3 hafta önce bitirecek hız; hedef açığı büyükse artar; 10–40 arası', () => {
    // 1200 / (112-21) ≈ 13.2 → 14; açık 15 → +5 = 19
    expect(makePlan(base).dailyNew).toBe(19);
    expect(makePlan({ ...base, est: 75 }).dailyNew).toBe(14);
    expect(makePlan({ ...base, coreRemaining: 100 }).dailyNew).toBe(10);
    expect(makePlan({ ...base, coreRemaining: 5000 }).dailyNew).toBe(40);
  });
  it('odak tipler zayıftan güçlüye; gramer önce yanlış konular, sonra kalanlar sırasıyla', () => {
    const p = makePlan(base);
    expect(p.focusTypes).toEqual(['cloze', 'grammar', 'reading', 'vocabulary']);
    expect(p.grammarOrder).toEqual(['passive_voice', 'inversion', 'tenses', 'modals']);
  });
  it('plan haftalık odağın yerine geçer: haftaya göre dönen 2 tip ve sıradaki gramer konusu', () => {
    const p = makePlan(base);
    expect(effectiveWeek(week, p)).toMatchObject({ week: 3, focus_types: ['cloze', 'grammar'], grammar_topic_ids: ['passive_voice'] });
    expect(effectiveWeek({ ...week, week: 4 }, p)).toMatchObject({ focus_types: ['reading', 'vocabulary'], grammar_topic_ids: ['inversion'] });
    expect(effectiveWeek(week, null)).toBe(week);
  });
});

import type { QuestionBank } from '../../content/methodsSchema';
import type { SlimWord } from '../../content/types';
import { bandPools, grammarSection, scorePlacement, typesSection, vocabQuestion } from '../placement';

describe('seviye testi soru seçimi', () => {
  const w = (id: string, cefr: string, o: Partial<SlimWord> = {}): SlimWord => ({ id, lemma: id, pos: [], cefr, tr: [`tr-${id}`], def_en: '', example_en: '', example_tr: '', family: [], synonyms: [], yds: { count: 0, exams: [] , context: null }, priority: 1, tags: [], idx: 0, ...o });
  const words = [...['a', 'b', 'c', 'd', 'e'].map((x) => w(x, 'B1')), w('basic', 'B1', { tags: ['basic'] }), w('empty', 'B1', { tr: [] }), w('ph', 'B1', { kind: 'phrase' }), w('c1', 'C1')];
  it('kelime sorusu: aynı banttan 4 farklı şık, doğru cevap içinde; temel/boş/kalıp dışarıda', () => {
    const pools = bandPools(words);
    expect(pools.B1.map((x) => x.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
    const q = vocabQuestion(pools, 'B1', new Set())!;
    expect(new Set(q.options).size).toBe(4);
    expect(q.options[q.answer]).toBe(q.word.tr[0]);
    // bant tükenince başka banda geçer
    const q2 = vocabQuestion(pools, 'C2', new Set())!;
    expect(q2).not.toBeNull();
  });
  const q = (id: string, o: Record<string, unknown> = {}) => ({ id, source: 'original', exam: null, number: null, type: 'vocabulary', passage_id: null, stem: '', options: { A: '', B: '', C: '', D: '', E: '' }, answer: 'A', explanation_tr: null, grammar_topics: [], strategy_ids: [], difficulty: 1, mock_set: null, group: null, ...o });
  const bank = { passages: [], questions: [q('v1'), q('v2'), q('v3'), q('os', { source: 'osym' }), q('mk', { mock_set: 'm1' }), q('g1', { group: 'grammar', type: 'grammar' }), q('g2', { type: 'grammar' })] } as unknown as QuestionBank;
  it('tip bölümü ÖSYM, deneme ve gramer alıştırmalarını almaz; tip başına en çok 2', () => {
    const ids = typesSection(bank).map((x) => x.id);
    expect(ids.filter((x) => x.startsWith('v'))).toHaveLength(2);
    expect(ids).toContain('g2');
    expect(ids).not.toContain('os');
    expect(ids).not.toContain('mk');
    expect(ids).not.toContain('g1');
  });
  it('gramer bölümü: her konudan bir alıştırma; alıştırması olmayan konu atlanır', () => {
    expect(grammarSection(bank, [{ id: 't1', exercise_ids: ['g1'] }, { id: 't2', exercise_ids: [] }])).toEqual([{ topic: 't1', q: expect.objectContaining({ id: 'g1' }) }]);
  });
  it('sonuç: seviye, puan, tip doğrulukları ve plan', () => {
    const r = scorePlacement({
      target: 80,
      vocab: [...Array(4)].map(() => ({ band: 'B2', correct: true })),
      grammar: [{ topic: 'tenses', correct: true }, { topic: 'modals', correct: false }],
      types: [{ type: 'cloze', correct: false }, { type: 'cloze', correct: true }, { type: 'reading', correct: true }],
      grammarAll: ['tenses', 'modals'],
      daysLeft: 100,
      coreRemaining: 800,
      startWeek: 2,
    });
    expect(r.level).toBe('B2');
    expect(r.typeAcc).toEqual({ cloze: 0.5, reading: 1 });
    expect(r.plan.grammarOrder).toEqual(['modals', 'tenses']);
    expect(r.plan.focusTypes[0]).toBe('cloze');
    expect(r.plan.startWeek).toBe(2);
  });
});

import { placementProgress, type PlacementRecord } from '../placement';

describe('seviye testi gelişimi', () => {
  const rec = (day: string, o: Partial<PlacementRecord> = {}): PlacementRecord => ({
    ts: Date.parse(day), day, target: 70, level: 'B1', est: { low: 43, mid: 50, high: 57 }, vocab: [], grammarAcc: 0.5,
    grammarWrong: ['a', 'b', 'c'], typeAcc: { cloze: 0.5, reading: 0.5, vocabulary: 1 }, typesAcc: 0.6, confident: [],
    plan: { target: 70, dailyNew: 20, focusTypes: [], grammarOrder: [], startWeek: 1 }, ...o,
  });
  it('test yoksa boş; tek testte tekrar 28 gün sonra, vadesi gelince hatırlatma', () => {
    expect(placementProgress([], '2026-12-05', '2027-03-28')).toMatchObject({ count: 0, retestDay: null, retestDue: false });
    const one = [rec('2026-12-05')];
    expect(placementProgress(one, '2026-12-10', '2027-03-28')).toMatchObject({ count: 1, retestDay: '2027-01-02', retestDue: false });
    expect(placementProgress(one, '2027-01-02', '2027-03-28').retestDue).toBe(true);
  });
  it('tekrar tarihi sınavdan sonraya düşmez; sınav geçtiyse önerilmez', () => {
    const late = [rec('2027-03-10')];
    expect(placementProgress(late, '2027-03-12', '2027-03-28').retestDay).toBe('2027-03-27');
    expect(placementProgress(late, '2027-03-28', '2027-03-28').retestDay).toBeNull();
  });
  it('2+ test: seviye/puan farkı, en çok gelişen ve geride kalan tipler, gramer yanlışı, sırasız girdi', () => {
    const p = placementProgress(
      [
        rec('2027-01-05', { level: 'B2', est: { low: 55, mid: 62, high: 69 }, grammarWrong: ['a'], typeAcc: { cloze: 1, reading: 0.5, vocabulary: 0.5 } }),
        rec('2026-12-05'),
      ],
      '2027-01-06',
      '2027-03-28',
    );
    expect(p.count).toBe(2);
    expect(p.first?.day).toBe('2026-12-05');
    expect(p.levelDelta).toBe(1);
    expect(p.scoreDelta).toBe(12);
    expect(p.improved).toEqual([{ type: 'cloze', delta: 50 }]);
    expect(p.behind).toEqual([{ type: 'vocabulary', delta: -50 }, { type: 'reading', delta: 0 }]);
    expect(p.grammarWrong).toEqual({ first: 3, last: 1, delta: -2 });
    expect(p.series.map((s) => s.mid)).toEqual([50, 62]);
    expect(p.retestDay).toBe('2027-02-02');
  });
});
