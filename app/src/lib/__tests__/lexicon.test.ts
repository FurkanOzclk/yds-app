import { slimLinker, slimPhrase } from '../../content/lexiconSchema';
import type { SlimWord } from '../../content/types';
import type { AppEvent } from '../../db/types';
import { DEFAULT_SETTINGS } from '../../db/types';
import { xpLedger } from '../game';
import { buildQueue, cardKey, entryRef, parseCardKey } from '../queue';
import { makeLinkerQuiz } from '../quiz';
import { replay } from '../srs';

const linker = (id: string, o: Record<string, unknown> = {}) =>
  slimLinker(
    {
      id,
      text: id.replace(/-/g, ' '),
      function: 'contrast',
      slot: 'conjunction_clause',
      tr: [`${id}-tr`],
      example_en: `It rained, ${id.replace(/-/g, ' ')} we went out.`,
      example_tr: '',
      similar: [],
      confused_with: [],
      note: '',
      yds: { count: 5, exams: [] },
      priority: 1,
      ...o,
    } as never,
    0,
    1,
  );

describe('kalıp ve bağlaç kayıtları', () => {
  it('kalıp: kind=phrase, lemma=text, tür etiketi pos', () => {
    const p = slimPhrase(
      { id: 'in-terms-of', text: 'in terms of', type: 'prep_phrase', tr: ['açısından'], def_en: '', example_en: 'x', example_tr: 'y', cefr: 'B2', yds: { count: 31, exams: [], context: null }, priority: 1, tags: [], pattern: 'in terms of + isim' } as never,
      3,
      10,
    );
    expect(p).toMatchObject({ kind: 'phrase', id: 'in-terms-of', lemma: 'in terms of', pos: ['prep_phrase'], rel: 0.3, pattern: 'in terms of + isim' });
  });
  it('bağlaç: işlev, yuva ve karıştırılanlar korunur', () => {
    const l = linker('although', { confused_with: ['despite'], function: 'concession' });
    expect(l).toMatchObject({ kind: 'linker', function: 'concession', confused_with: ['despite'], cefr: null });
  });
});

describe('türlü kart anahtarları ve kuyruk', () => {
  it('anahtar biçimi ve geri ayrıştırma', () => {
    expect(cardKey('in-terms-of', 'en_tr', 'phrase')).toBe('phrase:in-terms-of:en_tr');
    expect(parseCardKey('linker:as-long-as:tr_en')).toEqual({ kind: 'linker', id: 'as-long-as', dir: 'tr_en' });
    expect(entryRef({ id: 'but', kind: 'linker' } as SlimWord)).toBe('linker:but');
    expect(entryRef({ id: 'but' } as SlimWord)).toBe('but');
  });
  it('kalıp ve bağlaçlar Türkçesi doluysa kuyruğa girer; öncelik önce, sonra kendi listesindeki göreli sıra', () => {
    const w = (id: string, rel: number): SlimWord => ({ id, lemma: id, pos: ['noun'], cefr: 'B2', tr: ['t'], def_en: '', example_en: '', example_tr: '', family: [], synonyms: [], yds: { count: 1, exams: [], context: null }, priority: 1, tags: [], idx: Math.round(rel * 10), rel });
    const entries = [w('w1', 0.5), { ...linker('but'), rel: 0.1 }, { ...linker('yet', { tr: [] }), rel: 0 }, { ...w('w0', 0.2) }];
    const q = buildQueue({ words: entries, state: replay([]), settings: DEFAULT_SETTINGS, now: Date.now() });
    expect(q.fresh).toEqual(['linker:but:en_tr', 'word:w0:en_tr', 'word:w1:en_tr']);
  });
  it('bağlaç "kartlardan çıkar" yalnızca o bağlacı etkiler (aynı id\'li kelime etkilenmez)', () => {
    const ev: AppEvent = { id: '1'.padStart(26, '0'), device_id: 'D', ts: 1, type: 'card_removed', payload: { word: 'linker:but' } };
    const w: SlimWord = { id: 'but', lemma: 'but', pos: ['conjunction'], cefr: 'A1', tr: ['ama'], def_en: '', example_en: '', example_tr: '', family: [], synonyms: [], yds: { count: 1, exams: [], context: null }, priority: 1, tags: [], idx: 0 };
    const q = buildQueue({ words: [w, linker('but')], state: replay([ev]), settings: DEFAULT_SETTINGS, now: 2 });
    expect(q.fresh).toEqual(['word:but:en_tr']);
  });
});

describe('bağlaç quizi', () => {
  const all = [
    linker('although', { confused_with: ['despite', 'however'], example_en: 'Although it rained, we went out.' }),
    linker('despite'),
    linker('however'),
    linker('because'),
    linker('unless'),
  ];
  it('örnek cümlede bağlaç boşluk olur; çeldiriciler önce confused_with', () => {
    const [q] = makeLinkerQuiz([all[0]], all, 1, () => 0.3);
    expect(q.prompt).toBe('---- it rained, we went out.');
    expect(q.options[q.answer]).toBe('although');
    expect(q.options).toEqual(expect.arrayContaining(['despite', 'however']));
    expect(new Set(q.options).size).toBe(4);
  });
});

describe('gramer seti XP', () => {
  const T = new Date(2026, 11, 1, 10).getTime();
  const e = (type: AppEvent['type'], payload: Record<string, unknown>, ts = T): AppEvent => ({ id: String(Math.random()).slice(2, 28).padEnd(26, '0'), device_id: 'D', ts, type, payload });
  it('set bitirme 30 (konu başına günde bir); alıştırma cevapları ayrıca XP vermez', () => {
    const l = xpLedger([
      e('question_answer', { question: 'gr-tense-001', correct: true, source: 'grammar' }),
      e('grammar_set', { topic: 'tenses' }),
      e('grammar_set', { topic: 'tenses' }, T + 1),
      e('grammar_set', { topic: 'modals' }, T + 2),
    ]);
    expect(l.total).toBe(60);
  });
});
