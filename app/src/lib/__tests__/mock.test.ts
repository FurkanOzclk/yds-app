import type { Question, QuestionBank } from '../../content/methodsSchema';
import type { AppEvent } from '../../db/types';
import { badges, xpLedger } from '../game';
import { MOCK_DURATION_MS, mockState, scoreMock, unlockedExams } from '../mock';
import { examProgress, isExamLocked, practicePool } from '../questions';

let n = 0;
const T = new Date(2026, 11, 1, 10).getTime();
const ev = (type: AppEvent['type'], payload: Record<string, unknown>, ts = T + n): AppEvent => ({ id: String(++n).padStart(26, '0'), device_id: 'D', ts, type, payload });
const q = (id: string, o: Partial<Question> = {}): Question => ({
  id, source: 'osym', exam: '2018-1', number: 1, type: 'vocabulary', passage_id: null, stem: 's',
  options: { A: 'a', B: 'b', C: 'c', D: 'd', E: 'e' }, answer: 'A', explanation_tr: null,
  grammar_topics: [], strategy_ids: [], difficulty: null, mock_set: null, group: null, ...o,
});

describe('gerçek sorular pratik havuzunda', () => {
  const bank: QuestionBank = {
    questions: [q('o1', { source: 'original', exam: null }), q('2018-1-001'), q('2021-1-001', { exam: '2021-1' }), q('g1', { source: 'original', exam: null, group: 'grammar' })],
    passages: [],
  };
  it('özgün + pratik sınavları; deneme sınavı yalnızca çözüldükten sonra; gramer alıştırması değil', () => {
    expect(practicePool(bank, 'vocabulary').map((x) => x.id)).toEqual(['o1', '2018-1-001']);
    expect(practicePool(bank, 'vocabulary', new Set(['2021-1'])).map((x) => x.id)).toEqual(['o1', '2018-1-001', '2021-1-001']);
  });
  it('sınav bazında ilerleme: çözülen/toplam', () => {
    const p = examProgress(bank, '2018-1', [ev('question_answer', { question: '2018-1-001', correct: true })]);
    expect(p).toEqual({ answered: 1, total: 1, correct: 1 });
  });
});

describe('deneme sınavı', () => {
  const qs = [q('2021-1-001', { exam: '2021-1', type: 'vocabulary', answer: 'A' }), q('2021-1-002', { exam: '2021-1', type: 'grammar', answer: 'B' }), q('2021-1-003', { exam: '2021-1', type: 'grammar', answer: 'C' })];
  it('durum: başlamamış → sürüyor (son cevap geçerli, süre en son kayıttan) → bitti', () => {
    expect(mockState([], '2021-1').status).toBe('new');
    const events = [
      ev('mock_answer', { exam: '2021-1', question: '2021-1-001', choice: 'B', elapsedMs: 60_000 }),
      ev('mock_answer', { exam: '2021-1', question: '2021-1-001', choice: 'A', elapsedMs: 90_000 }),
      ev('mock_pause', { exam: '2021-1', elapsedMs: 120_000 }),
    ];
    const s = mockState(events, '2021-1');
    expect(s.status).toBe('in_progress');
    expect(s.answers.get('2021-1-001')).toBe('A');
    expect(s.elapsedMs).toBe(120_000);
    expect(s.remainingMs).toBe(MOCK_DURATION_MS - 120_000);
  });
  it('puan: doğru × 1,25, yanlış götürmez, tip dökümü', () => {
    const r = scoreMock(qs, new Map([['2021-1-001', 'A'], ['2021-1-002', 'C']]));
    expect(r).toMatchObject({ correct: 1, wrong: 1, empty: 1, score: 1.25 });
    expect(r.byType.grammar).toEqual({ correct: 0, total: 2 });
  });
  it('bitirince sınav pratik havuzuna açılır; XP 100 + 2/doğru; rozetler', () => {
    const fin = ev('mock_finish', { exam: '2021-1', correct: 41, wrong: 30, empty: 9, score: 51.25, byType: {} });
    expect(unlockedExams([fin])).toEqual(new Set(['2021-1']));
    expect(mockState([fin], '2021-1').status).toBe('done');
    expect(xpLedger([fin, ev('question_answer', { question: 'x', correct: true, source: 'mock' })]).total).toBe(100 + 41 * 2);
    const b = Object.fromEntries(badges({ events: [fin], words: [], xp: 0, longestStreak: 0, weeklyRun: 0 }).map((x) => [x.id, x]));
    expect(b.first_mock.earned).toBe(true);
    expect(b.threshold.earned).toBe(true);
  });
});

describe('ayrılmış sınavlar profil ayarından', () => {
  const bank: QuestionBank = { questions: [q('2018-1-001'), q('2021-1-001', { exam: '2021-1' })], passages: [] };
  it('kullanıcının seçtiği liste kullanılır; kilitli sınav listesi açılanları düşer', () => {
    expect(practicePool(bank, 'vocabulary', new Set(), ['2018-1']).map((x) => x.id)).toEqual(['2021-1-001']);
    expect(isExamLocked('2018-1', ['2018-1'], new Set())).toBe(true);
    expect(isExamLocked('2018-1', ['2018-1'], new Set(['2018-1']))).toBe(false);
    expect(isExamLocked('2017-1', ['2018-1'], new Set())).toBe(false);
  });
});
