import type { Question, QuestionBank, StudyPlan } from '../../content/methodsSchema';
import type { AppEvent } from '../../db/types';
import { badges, xpLedger } from '../game';
import { dailySet, pickPractice, planWeek, typeStats, wrongBook } from '../questions';

let n = 0;
const T0 = new Date(2026, 11, 1, 10).getTime();
const ans = (question: string, correct: boolean, ts = T0, source = 'practice', combo = 0): AppEvent => ({
  id: String(++n).padStart(26, '0'),
  device_id: 'D',
  ts,
  type: 'question_answer',
  payload: { question, choice: correct ? 'A' : 'B', correct, source, combo },
});

const q = (id: string, type: Question['type'] = 'vocabulary', passage_id: string | null = null, source: Question['source'] = 'original'): Question => ({
  id,
  source,
  exam: source === 'osym' ? '2018-1' : null,
  number: null,
  type,
  passage_id,
  stem: 's',
  options: { A: 'a', B: 'b', C: 'c', D: 'd', E: 'e' },
  answer: 'A',
  explanation_tr: null,
  grammar_topics: [],
  strategy_ids: [],
  difficulty: null,
  mock_set: null,
  group: null,
});

const bank: QuestionBank = {
  questions: [
    q('v1'),
    q('v2'),
    q('v3'),
    q('v4'),
    q('osym-1', 'vocabulary', null, 'osym'),
    q('c1', 'cloze', 'p1'),
    q('c2', 'cloze', 'p1'),
    q('c3', 'cloze', 'p2'),
    q('c4', 'cloze', 'p2'),
  ],
  passages: [
    { id: 'p1', exam: null, type: 'cloze', text: 't', question_ids: ['c1', 'c2'] },
    { id: 'p2', exam: null, type: 'cloze', text: 't', question_ids: ['c3', 'c4'] },
  ],
};

describe('yanlışlar defteri', () => {
  it('son cevabı yanlış olan sorular; doğru çözülünce çıkar', () => {
    const ev = [ans('v1', false), ans('v2', false), ans('v1', true, T0 + 1), ans('v3', true)];
    expect(wrongBook(ev)).toEqual(['v2']);
  });
});

describe('pratik seçimi', () => {
  it('önce çözülmemiş, sonra yanlış, en son doğru; pratik sınavlarının gerçek soruları da havuzda', () => {
    const ev = [ans('v1', true), ans('v2', false)];
    expect(pickPractice({ bank, type: 'vocabulary', events: ev, n: 5 }).map((x) => x.id)).toEqual(['osym-1', 'v3', 'v4', 'v2', 'v1']);
  });
  it('parçalı tiplerde parça grubu bölünmez', () => {
    const ids = pickPractice({ bank, type: 'cloze', events: [], n: 3 }).map((x) => x.id);
    expect(ids).toEqual(['c1', 'c2', 'c3', 'c4']);
  });
});

describe('tip istatistiği', () => {
  it('tip başına cevap ve doğru sayısı', () => {
    const ev = [ans('v1', true), ans('v2', false), ans('c1', true)];
    const s = typeStats(ev, bank);
    expect(s.vocabulary).toEqual({ answered: 2, correct: 1 });
    expect(s.cloze).toEqual({ answered: 1, correct: 1 });
  });
});

describe('çalışma planı', () => {
  const plan: StudyPlan = {
    exam_date: '2027-03-28',
    plan_start: '2026-12-01',
    default_new_words_per_day: 20,
    notes_tr: '',
    weeks: Array.from({ length: 17 }, (_, i) => ({
      week: i + 1,
      start: '',
      focus_types: i === 0 ? ['vocabulary', 'grammar'] : ['cloze'],
      grammar_topic_ids: [],
      new_words_per_day: 20,
      mock_exam: null,
      notes_tr: `hafta ${i + 1}`,
    })),
  };
  it('sınava kalan haftaya göre plan haftası (sınav tarihi değişse de son hafta sınav haftası)', () => {
    expect(planWeek(plan, '2027-03-28', '2026-12-01')?.week).toBe(1);
    expect(planWeek(plan, '2027-03-28', '2027-03-25')?.week).toBe(17);
    expect(planWeek(plan, '2027-06-01', '2026-12-01')?.week).toBe(1);
  });
  it('günün soru seti haftanın odak tiplerinden, aynı gün aynı tip', () => {
    const a = dailySet({ bank, plan, examDate: '2027-03-28', day: '2026-12-01', events: [], n: 3 });
    const b = dailySet({ bank, plan, examDate: '2027-03-28', day: '2026-12-01', events: [], n: 3 });
    expect(a.type).toBe(b.type);
    expect(['vocabulary', 'grammar']).toContain(a.type);
  });
});

describe('soru XP ve rozetleri', () => {
  it('doğru 4 + kombo; aynı soru aynı gün ikinci kez XP vermez; yanlış 0', () => {
    const l = xpLedger([ans('v1', true, T0, 'practice', 1), ans('v1', true, T0 + 1, 'practice', 2), ans('v2', false), ans('v3', true, T0, 'practice', 3)]);
    expect(l.total).toBe(4 + 0 + 0 + (4 + 1));
  });
  it('yanlış avcısı ve konu ustası', () => {
    const ev = [
      ...Array.from({ length: 20 }, (_, i) => ans(`v${i}`, i < 17)),
      ...Array.from({ length: 5 }, (_, i) => ans(`w${i}`, true, T0, 'wrongbook')),
    ];
    const b = Object.fromEntries(badges({ events: ev, words: [], xp: 0, longestStreak: 0, weeklyRun: 0, questionTypes: { ...Object.fromEntries(ev.map((e) => [e.payload.question as string, 'vocabulary'])) } }).map((x) => [x.id, x]));
    expect(b.topic_master.earned).toBe(true);
    expect(b.wrong_hunter.progress).toBeCloseTo(0.1);
  });
});
