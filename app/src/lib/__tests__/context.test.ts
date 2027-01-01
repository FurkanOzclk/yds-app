import type { SlimWord } from '../../content/types';
import { visibleContext } from '../context';
import { isExamLocked } from '../questions';
import { makeContextQuiz } from '../quiz';

const w = (id: string, exam: string | null): SlimWord => ({
  id, lemma: id, pos: ['verb'], cefr: 'B2', tr: [`${id}-tr`], def_en: '', example_en: '', example_tr: '', family: [], synonyms: [],
  yds: { count: 1, exams: [], context: exam ? { exam, q: 1, text: `They ${id} it.` } : null }, priority: 1, tags: [], idx: 0,
});

describe('denemeye ayrılmış sınavların cümleleri (§7)', () => {
  const reserved = ['2020-1', '2021-1', '2021-2'];
  const locked = (unlocked: string[]) => (exam: string) => isExamLocked(exam, reserved, new Set(unlocked));
  it('ayrılmış ve denemesi bitmemiş sınavın cümlesi gizlenir; deneme bitince görünür', () => {
    expect(visibleContext(w('deter', '2020-1'), locked([]))).toBeNull();
    expect(visibleContext(w('deter', '2020-1'), locked(['2020-1']))?.exam).toBe('2020-1');
    expect(visibleContext(w('deter', '2018-1'), locked([]))?.exam).toBe('2018-1');
    expect(visibleContext(w('deter', null), locked([]))).toBeNull();
  });
  it('sınav cümlesi quizi gizli cümleli kelimeleri havuzdan çıkarır', () => {
    const all = [w('deter', '2020-1'), w('alter', '2018-1'), w('a1', null), w('a2', null), w('a3', null)];
    const qs = makeContextQuiz(all, all, 5, () => 0.3, locked([]));
    expect(qs.map((q) => q.wordId)).toEqual(['alter']);
  });
});
