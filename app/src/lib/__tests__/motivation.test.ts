import fs from 'node:fs';
import path from 'node:path';
import { addDays } from '../dates';
import { fillLine, MotivationLine, MOTIVATION_TRIGGERS, pickLine, pickTrigger, rememberSeen, SeenLine, timeOfDayTrigger, validateMotivation } from '../motivation';

const sample: MotivationLine[] = Array.from({ length: 10 }, (_, i) => ({ id: `m${i}`, trigger: 'morning', text: `Günaydın {name}, cümle ${i}.`, mood: 'happy' }));

describe('motivasyon seçimi', () => {
  const base = { hour: 10, examDays: 50, daysSinceActive: 1, streak: 4, xpToday: 10, goalDone: false };
  it('tetikleyici önceliği', () => {
    expect(pickTrigger({ ...base, examDays: 30, daysSinceActive: 9 })).toBe('exam_30d');
    expect(pickTrigger({ ...base, daysSinceActive: 9 })).toBe('comeback_7d');
    expect(pickTrigger({ ...base, daysSinceActive: 3 })).toBe('comeback_2d');
    expect(pickTrigger({ ...base, streakSaved: true })).toBe('streak_saved');
    expect(pickTrigger({ ...base, streak: 7 })).toBe('streak_7');
    expect(pickTrigger({ ...base, goalDone: true })).toBe('goal_done');
    expect(pickTrigger({ ...base, recentMistakes: 3 })).toBe('after_mistakes');
    expect(pickTrigger({ ...base, xpToday: 0, hour: 20 })).toBe('idle_today');
    expect(pickTrigger({ ...base, hour: 20 })).toBe('evening');
    expect([2, 5, 13, 23].map(timeOfDayTrigger)).toEqual(['late_night', 'morning', 'afternoon', 'late_night']);
  });
  it('profil+gün tohumuyla deterministik; 7 gün içinde tekrar yok', () => {
    const a = { lines: sample, trigger: 'morning' as const, profileId: 'p', seen: [] as SeenLine[] };
    expect(pickLine({ ...a, day: '2026-12-07' })).toEqual(pickLine({ ...a, day: '2026-12-07' }));
    let seen: SeenLine[] = [];
    const ids: string[] = [];
    for (let i = 0; i < 20; i++) {
      const day = addDays('2026-12-07', i);
      const l = pickLine({ ...a, day, seen })!;
      expect(pickLine({ ...a, day, seen: rememberSeen(seen, l.id, day) })!.id).toBe(l.id); // gün boyu sabit
      ids.push(l.id);
      seen = rememberSeen(seen, l.id, day);
    }
    for (let i = 0; i < ids.length; i++) for (let j = Math.max(0, i - 7); j < i; j++) expect(ids[j]).not.toBe(ids[i]);
    expect(seen.every((s) => s.day >= addDays('2026-12-26', -14))).toBe(true);
  });
  it('hepsi yakın zamanda gösterildiyse en eskisi; havuz boşsa null', () => {
    const seen = sample.map((l, i) => ({ id: l.id, day: addDays('2026-12-01', i % 5) }));
    expect(pickLine({ lines: sample, trigger: 'morning', profileId: 'p', day: '2026-12-07', seen })!.id).toBe('m0');
    expect(pickLine({ lines: sample, trigger: 'chest', profileId: 'p', day: '2026-12-07', seen: [] })).toBeNull();
  });
  it('yer tutucular', () => {
    expect(fillLine('Günaydın {name}. {n} gün seri, sınava {days} gün.', { name: 'Ayşe', n: 7, days: 30 })).toBe('Günaydın Ayşe. 7 gün seri, sınava 30 gün.');
    expect(fillLine('Günaydın {name}.', {})).toBe('Günaydın.');
    expect(fillLine('Hey, {name}!', {})).toBe('Hey!');
  });
  it('şema denetimi', () => {
    const r = validateMotivation([
      { id: 'a', trigger: 'morning', text: 'ok', mood: 'happy' },
      { id: 'a', trigger: 'morning', text: 'dup', mood: 'happy' },
      { id: 'b', trigger: 'nope', text: 'x', mood: 'happy' },
      { id: 'c', trigger: 'chest', text: 'x'.repeat(91), mood: 'happy' },
      { id: 'd', trigger: 'chest', text: 'Selam {isim}', mood: 'happy' },
    ]);
    expect(r.lines.map((l) => l.id)).toEqual(['a']);
    expect(r.errors).toHaveLength(4);
  });
  it('gerçek motivation.json geçerli ve her tetikleyiciyi kapsıyor', () => {
    const f = path.resolve(__dirname, '../../../../content/methods/motivation.json');
    if (!fs.existsSync(f)) return;
    const r = validateMotivation(JSON.parse(fs.readFileSync(f, 'utf8')));
    expect(r.errors).toEqual([]);
    for (const t of MOTIVATION_TRIGGERS) expect(r.lines.some((l) => l.trigger === t)).toBe(true);
  });
});
