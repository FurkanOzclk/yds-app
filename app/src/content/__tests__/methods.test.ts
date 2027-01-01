import { validateMethods, validateQuestionBank } from '../methodsSchema';

const q = (id: string, o: Record<string, unknown> = {}) => ({
  id,
  source: 'original',
  exam: null,
  number: null,
  type: 'vocabulary',
  passage_id: null,
  stem: 'A ---- B',
  options: { A: 'a', B: 'b', C: 'c', D: 'd', E: 'e' },
  answer: 'C',
  explanation_tr: 'çünkü',
  grammar_topics: [],
  word_ids: [],
  strategy_ids: ['st-vocabulary'],
  difficulty: 1,
  ...o,
});

const strategy = (type: string, examples: string[]) => ({
  id: `st-${type}`,
  question_type: type,
  title_tr: 'Başlık',
  summary_tr: 'Özet',
  steps_md: '1. adım',
  pitfalls_md: '- tuzak',
  time_budget_sec: 45,
  worked_examples: examples.map((question_id) => ({ question_id, walkthrough_md: 'çözüm' })),
});

describe('soru bankası şeması', () => {
  it('özgün ve ÖSYM sorularını parçalarıyla birleştirir', () => {
    const r = validateQuestionBank({
      practice: {
        version: 1,
        passages: [{ id: 'mt-cloze-p01', exam: null, type: 'cloze', text: '(1)----', question_ids: ['mt-cloze-001'] }],
        questions: [q('mt-vocab-001'), q('mt-cloze-001', { type: 'cloze', passage_id: 'mt-cloze-p01', stem: '(1)' })],
      },
      osym: [q('2018-1-005', { source: 'osym', exam: '2018-1', number: 5, explanation_tr: null, pdf_page: 3 })],
      osymPassages: [],
    });
    expect(r.errors).toEqual([]);
    expect(r.bank.questions).toHaveLength(3);
    expect(r.bank.passages).toHaveLength(1);
    expect(r.bank.questions.find((x) => x.id === '2018-1-005')).not.toHaveProperty('pdf_page');
  });

  it('bilinmeyen tip, eksik şık ve kayıp parça hata verir', () => {
    const r = validateQuestionBank({
      practice: {
        version: 1,
        passages: [],
        questions: [q('x1', { type: 'poetry' }), q('x2', { answer: 'F' }), q('x3', { passage_id: 'yok' })],
      },
      osym: [],
      osymPassages: [],
    });
    expect(r.errors.join('\n')).toMatch(/x1/);
    expect(r.errors.join('\n')).toMatch(/x2/);
    expect(r.errors.join('\n')).toMatch(/x3.*yok/);
  });
});

describe('yöntem içeriği şeması', () => {
  const bankIds = new Set(['2018-1-005', '2021-1-007']);
  it('geçerli strateji, taktik ve planı kabul eder', () => {
    const r = validateMethods(
      {
        strategies: [strategy('vocabulary', ['2018-1-005'])],
        tactics: [{ id: 'tc-a', title_tr: 'T', body_md: 'b' }],
        plan: {
          exam_date: '2027-03-28',
          plan_start: '2026-12-01',
          default_new_words_per_day: 20,
          notes_tr: 'n',
          weeks: [{ week: 1, start: '2026-12-01', focus_types: ['vocabulary'], grammar_topic_ids: [], new_words_per_day: 15, mock_exam: null, notes_tr: 'n' }],
        },
      },
      bankIds,
    );
    expect(r.errors).toEqual([]);
  });
  it('olmayan ya da denemeye ayrılmış sınavdan örnek çözümü reddeder', () => {
    const r = validateMethods(
      { strategies: [strategy('vocabulary', ['2018-1-999', '2021-1-007'])], tactics: [], plan: { exam_date: '2027-03-28', plan_start: '2026-12-01', default_new_words_per_day: 20, notes_tr: '', weeks: [] } },
      bankIds,
    );
    expect(r.errors.join('\n')).toMatch(/2018-1-999/);
    expect(r.errors.join('\n')).toMatch(/2021-1-007.*deneme/);
  });
});

describe('özgün deneme setleri', () => {
  it('mock_set soruları mock_number ile numaralanır; mock-passages yoksa ya da boşsa sorun yok', () => {
    const base = { practice: { version: 1, passages: [], questions: [q('mt-mock1-001', { mock_set: 'mt-mock-1', mock_number: 7 })] }, osym: [], osymPassages: [] };
    const r = validateQuestionBank(base);
    expect(r.errors).toEqual([]);
    expect(r.bank.questions[0]).toMatchObject({ mock_set: 'mt-mock-1', number: 7 });
    expect(validateQuestionBank({ ...base, mockPassages: [] }).errors).toEqual([]);
    const withP = validateQuestionBank({
      ...base,
      practice: { ...base.practice, questions: [q('mt-mock1-017', { mock_set: 'mt-mock-1', mock_number: 17, type: 'cloze', passage_id: 'mt-mock1-p1' })] },
      mockPassages: [{ id: 'mt-mock1-p1', exam: null, type: 'cloze', text: '(17)----', question_ids: ['mt-mock1-017'] }],
    });
    expect(withP.errors).toEqual([]);
    expect(withP.bank.passages).toHaveLength(1);
  });
});

import { validateWords } from '../schema';

describe('telaffuz ve fiil halleri (H15)', () => {
  const base = { id: 'overcome', lemma: 'overcome', pos: ['verb'], cefr: 'B2', tr: ['üstesinden gelmek'], yds: { count: 1, exams: [] }, priority: 1, tags: [] };
  it('ipa, pron_tr, forms ve irregular korunur', () => {
    const { words, errors } = validateWords([{ ...base, ipa: '/ˌoʊvərˈkʌm/', pron_tr: 'ov-ır-KAM', forms: { v2: 'overcame', v3: 'overcome', ing: 'overcoming', s: 'overcomes' }, irregular: true }]);
    expect(errors).toEqual([]);
    expect(words[0]).toMatchObject({ ipa: '/ˌoʊvərˈkʌm/', pron_tr: 'ov-ır-KAM', forms: { v2: 'overcame', v3: 'overcome' }, irregular: true });
  });
  it('alanlar isteğe bağlı; yoksa tanımsız kalır', () => {
    const { words, errors } = validateWords([base]);
    expect(errors).toEqual([]);
    expect(words[0].ipa).toBeUndefined();
    expect(words[0].forms).toBeUndefined();
  });
});

import { pronLines } from '../../ui/format';

describe('türe göre okunuş (ipa_by_pos)', () => {
  const base = { id: 'present', lemma: 'present', pos: ['adjective', 'noun', 'verb'], cefr: 'B1', tr: ['sunmak'], yds: { count: 1, exams: [] }, priority: 1, tags: [] };
  it('alanlar korunur ve tür başına satır; yoksa tek satır; hiç yoksa boş', () => {
    const { words, errors } = validateWords([
      { ...base, ipa: '/ˈprezənt/', ipa_by_pos: { verb: '/prɪˈzent/', noun: '/ˈprezənt/' }, pron_tr_by_pos: { noun: 'PRE-zınt', verb: 'pri-ZENT' } },
      { ...base, id: 'x', ipa: '/x/', pron_tr: 'iks' },
      { ...base, id: 'y', ipa_by_pos: {} },
    ]);
    expect(errors).toEqual([]);
    expect(pronLines(words[0])).toEqual(['isim /ˈprezənt/ PRE-zınt', 'fiil /prɪˈzent/ pri-ZENT']);
    expect(pronLines(words[1])).toEqual(['/x/  ·  iks']);
    expect(words[2].ipa_by_pos).toBeUndefined();
    expect(pronLines(words[2])).toEqual([]);
  });
});
