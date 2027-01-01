import type { SlimWord } from '../../content/types';
import type { AppEvent } from '../../db/types';
import { DEFAULT_SETTINGS } from '../../db/types';
import { buildQueue, cardKey, parseCardKey } from '../queue';
import { makeContextQuiz, makeQuiz, makeSynonymQuiz } from '../quiz';
import { planReminders } from '../reminders';
import { review, replay, previewIntervals } from '../srs';
import { activeDays, streak } from '../streak';

const NOW = new Date(2026, 11, 1, 10, 0).getTime();
let n = 0;
const ev = (type: AppEvent['type'], payload: Record<string, unknown>, ts = NOW): AppEvent => ({
  id: String(++n).padStart(26, '0'),
  device_id: 'D',
  ts,
  type,
  payload,
});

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

describe('srs', () => {
  it('yeni kart Good ile ileri tarihlenir', () => {
    const c = review(undefined, 3, NOW);
    expect(c.due.getTime()).toBeGreaterThan(NOW);
    expect(c.reps).toBe(1);
  });
  it('replay deterministik; known ve removed işaretlenir', () => {
    const events = [
      ev('card_review', { card: 'word:a:en_tr', rating: 3 }),
      ev('card_review', { card: 'word:a:en_tr', rating: 4 }, NOW + 86_400_000),
      ev('card_known', { card: 'word:b:en_tr' }),
      ev('card_removed', { word: 'c' }),
      ev('card_added', { word: 'd' }),
    ];
    const s1 = replay(events);
    const s2 = replay(events);
    expect(s1.cards.get('word:a:en_tr')!.card.due.getTime()).toBe(s2.cards.get('word:a:en_tr')!.card.due.getTime());
    expect(s1.cards.get('word:a:en_tr')!.firstReviewTs).toBe(NOW);
    expect(s1.cards.get('word:b:en_tr')!.known).toBe(true);
    expect(s1.removed.has('c')).toBe(true);
    expect(s1.added.has('d')).toBe(true);
  });
  it('aralık önizlemesi 4 derece için metin üretir', () => {
    const p = previewIntervals(undefined, NOW);
    expect(Object.keys(p)).toEqual(['1', '2', '3', '4']);
    expect(p[4]).toMatch(/g|dk|sa|ay/);
  });
});

describe('kuyruk', () => {
  const words = [
    w('a', { priority: 1, yds: { count: 5, exams: [], context: null }, idx: 0 }),
    w('b', { priority: 1, yds: { count: 9, exams: [], context: null }, idx: 1 }),
    w('c', { priority: 2, idx: 2 }),
    w('notr', { tr: [], idx: 3 }),
    w('the', { tags: ['basic'], priority: 3, idx: 4 }),
    w('extra', { tags: ['basic'], priority: 3, idx: 5 }),
  ];
  it('tr boş ve basic kelimeler kuyruğa girmez; elle eklenen basic girer; sıra öncelik + sıklık', () => {
    const st = replay([ev('card_added', { word: 'extra' })]);
    const q = buildQueue({ words, state: st, settings: DEFAULT_SETTINGS, now: NOW });
    expect(q.fresh).toEqual(['word:b:en_tr', 'word:a:en_tr', 'word:c:en_tr', 'word:extra:en_tr']);
  });
  it('bugün çalışılan yeni kartlar günlük hedeften düşer; zamanı gelen tekrarlar due listesinde', () => {
    const many = Array.from({ length: 40 }, (_, i) => w(`w${i}`, { idx: i }));
    const events = Array.from({ length: 5 }, (_, i) =>
      ev('card_review', { card: `word:w${i}:en_tr`, rating: 1 }, NOW - 3600_000),
    );
    const q = buildQueue({ words: many, state: replay(events), settings: DEFAULT_SETTINGS, now: NOW });
    expect(q.newDoneToday).toBe(5);
    expect(q.fresh).toHaveLength(15);
    expect(q.due).toHaveLength(5);
  });
  it('known ve removed kuyruğa girmez', () => {
    const st = replay([ev('card_known', { card: 'word:a:en_tr' }), ev('card_removed', { word: 'b' })]);
    const q = buildQueue({ words, state: st, settings: DEFAULT_SETTINGS, now: NOW });
    expect(q.fresh).toEqual(['word:c:en_tr']);
  });
  it('iki yönlü modda önce en_tr sonra tr_en', () => {
    const q = buildQueue({
      words: [w('a')],
      state: replay([]),
      settings: { ...DEFAULT_SETTINGS, cardDirection: 'both' },
      now: NOW,
    });
    expect(q.fresh).toEqual(['word:a:en_tr', 'word:a:tr_en']);
  });
  it('kart anahtarı', () => {
    expect(cardKey('deterrent', 'en_tr')).toBe('word:deterrent:en_tr');
    expect(parseCardKey('word:in-terms-of:tr_en')).toEqual({ kind: 'word', id: 'in-terms-of', dir: 'tr_en' });
  });
});

describe('quiz', () => {
  const all = [
    w('a', { tr: ['elma'] }),
    w('b', { tr: ['armut'] }),
    w('c', { tr: ['kiraz'] }),
    w('d', { tr: ['erik'] }),
    w('e', { tr: ['elma'] }),
    w('v', { pos: ['verb'], tr: ['koşmak'] }),
    w('x', { tr: [] }),
  ];
  const rng = () => 0.42;
  it('az kelimeli havuzda bile 4 farklı şık üretir, doğru cevap işaretli', () => {
    const qs = makeQuiz([all[0], all[1]], all, 'en_tr', 10, rng);
    expect(qs).toHaveLength(2);
    for (const q of qs) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      const word = all.find((x) => x.id === q.wordId)!;
      expect(q.options[q.answer]).toBe(word.tr[0]);
      expect(q.options).not.toContain('');
    }
  });
  it('TR→EN modunda şıklar lemma', () => {
    const [q] = makeQuiz([all[2]], all, 'tr_en', 1, rng);
    expect(q.prompt).toBe('kiraz');
    expect(q.options[q.answer]).toBe('c');
  });
  it('yeterli çeldirici yoksa soruyu atlar', () => {
    expect(makeQuiz([all[0]], [all[0], all[1]], 'en_tr', 5, rng)).toEqual([]);
  });
});

describe('seri', () => {
  const t = '2026-12-01';
  it('bugün + dün + önceki gün = 3', () => {
    expect(streak(new Set(['2026-11-29', '2026-11-30', '2026-12-01']), t)).toBe(3);
  });
  it('bugün henüz çalışılmadıysa dünden sayar', () => {
    expect(streak(new Set(['2026-11-30']), t)).toBe(1);
  });
  it('boşluk seriyi kırar', () => {
    expect(streak(new Set(['2026-11-28']), t)).toBe(0);
  });
  it('aktif günler olaylardan çıkarılır', () => {
    expect(activeDays([ev('card_review', { card: 'k', rating: 3 }, new Date(2026, 10, 30, 23, 59).getTime())])).toEqual(
      new Set(['2026-11-30']),
    );
  });
});

describe('hatırlatmalar', () => {
  const base = {
    profileId: 'p1',
    name: 'Ayşe',
    time: '20:00',
    enabled: true,
    streakReminder: false,
    streak: 0,
    todayComplete: false,
    now: NOW,
  };
  it('kapalıysa boş', () => {
    expect(planReminders({ ...base, enabled: false })).toEqual([]);
  });
  it('haftanın 7 günü için tekrarlayan tetikleyici (uygulama açılmasa da sürer); başlıkta profil adı', () => {
    const r = planReminders(base);
    expect(r).toHaveLength(7);
    expect(r.map((x) => x.weekday).sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(r[0]).toMatchObject({ hour: 20, minute: 0 });
    expect(r[0].id).toMatch(/^rem-p1-w[1-7]$/);
    expect(r[0].title).toContain('Ayşe');
  });
  it('bugün tamamlandıysa bugünün hafta günü atlanır (açılışta yeniden kurulur)', () => {
    // 1 Aralık 2026 Salı → expo weekday 3 (1 = Pazar)
    const r = planReminders({ ...base, todayComplete: true });
    expect(r).toHaveLength(6);
    expect(r.some((x) => x.weekday === 3)).toBe(false);
  });
  it('ek seri bildirimi yok; metin davetkâr (§7.3, §7.9)', () => {
    const r = planReminders({ ...base, streakReminder: true, streak: 4 });
    expect(r.every((x) => x.id.startsWith('rem-'))).toBe(true);
    expect(r[0].body).toBe('Bugünün 5 dakikası hazır.');
  });
});

describe('sınav cümlesi ve eş anlamlı quizleri', () => {
  const mk = (id: string, o: Partial<SlimWord> = {}): SlimWord => w(id, { tr: [`${id}-tr`], ...o });
  const all = [
    mk('deter', { pos: ['verb'], synonyms: ['discourage', 'prevent'], yds: { count: 3, exams: [], context: { exam: '2018-1', q: 4, text: 'High taxes may deter investors from entering the market.' } } }),
    mk('enhance', { pos: ['verb'] }),
    mk('reduce', { pos: ['verb'] }),
    mk('obtain', { pos: ['verb'] }),
    mk('discourage', { pos: ['verb'] }),
    mk('nocontext', { pos: ['verb'] }),
  ];
  const rng = () => 0.37;
  it('gerçek sınav cümlesinde kelime boşluk olur; şıklar kelime; cümlesi olmayan atlanır', () => {
    const qs = makeContextQuiz(all, all, 5, rng);
    expect(qs).toHaveLength(1);
    expect(qs[0].prompt).toBe('High taxes may ---- investors from entering the market.');
    expect(qs[0].options[qs[0].answer]).toBe('deter');
    expect(new Set(qs[0].options).size).toBe(4);
  });
  it('eş anlamlı: doğru şık eş anlamlılardan; çeldiriciler eş anlamlı değil', () => {
    const qs = makeSynonymQuiz([all[0]], all, 1, rng);
    expect(qs).toHaveLength(1);
    const q = qs[0];
    expect(q.prompt).toBe('deter');
    expect(['discourage', 'prevent']).toContain(q.options[q.answer]);
    const others = q.options.filter((_, i) => i !== q.answer);
    expect(others).not.toContain('discourage');
    expect(others).not.toContain('prevent');
    expect(new Set(q.options).size).toBe(4);
  });
});
