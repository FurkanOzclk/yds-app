import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createNodeFactory, nodeHasher } from '../../db/nodeDriver';
import { validateWords } from '../../content/schema';
import { searchWords, DEFAULT_FILTERS } from '../../content/index';
import { AppController } from '../controller';
import { wrongBook } from '../../lib/questions';
import { scorePlacement } from '../../lib/placement';

const sample = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../../content/sample/words.json'), 'utf8'),
);

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yds-ctl-'));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('içerik şeması', () => {
  it('örnek veri geçerli', () => {
    const r = validateWords(sample);
    expect(r.errors).toEqual([]);
    expect(r.words.length).toBe(sample.length);
  });
  it('tr alanı eksik kayıt hata verir', () => {
    const bad = [{ ...sample[0], tr: undefined }];
    expect(validateWords(bad).errors[0]).toMatch(/tr/);
  });
  it('arama: temel kelimeler varsayılan gizli', () => {
    const { words } = validateWords(sample);
    const basic = words.find((w) => w.tags.includes('basic'))!;
    expect(searchWords(words, basic.lemma, DEFAULT_FILTERS).some((w) => w.id === basic.id)).toBe(false);
    expect(searchWords(words, basic.lemma, { ...DEFAULT_FILTERS, showBasic: true })[0].id).toBe(basic.id);
  });
});

describe('AppController profil ayrımı', () => {
  it('A profilindeki ilerleme B profiline sızmaz', async () => {
    const { words } = validateWords(sample);
    const c = await AppController.init(createNodeFactory(dir), nodeHasher, words);
    const a = await c.createProfile({ name: 'A', examDate: '2027-03-28', dailyNew: 15 });
    const q = c.queue();
    expect(q.fresh.length).toBe(15);
    await c.rate(q.fresh[0], 3);
    await c.markKnown(words[5].id);
    expect(c.state.cards.size).toBeGreaterThan(0);

    const b = await c.createProfile({ name: 'B', pin: '1111', examDate: '2027-03-28', dailyNew: 20 });
    expect(c.profile?.id).toBe(b.id);
    expect(c.state.cards.size).toBe(0);
    expect(c.settings.dailyNew).toBe(20);
    expect(c.events).toEqual([]);

    await c.openProfile(a.id);
    expect(c.state.cards.size).toBeGreaterThan(0);
    expect(c.settings.dailyNew).toBe(15);

    await c.deleteProfile(a.id);
    expect(c.profile).toBeNull();
    expect(c.profiles.map((p) => p.name)).toEqual(['B']);
  });
});

describe('AppController oyunlaştırma', () => {
  it('plan bitince günde bir kez day_complete (+50 XP) ve kutlama bayrağı', async () => {
    const { words } = validateWords(sample);
    const c = await AppController.init(createNodeFactory(dir), nodeHasher, words);
    await c.createProfile({ name: 'A', examDate: '2027-03-28', dailyNew: 2 });
    expect(c.today().complete).toBe(false);
    for (const k of c.queue().fresh) await c.rate(k, 3);
    expect(c.today().complete).toBe(true);
    expect(c.pendingCelebration).toBe(true);
    expect(c.events.filter((e) => e.type === 'day_complete')).toHaveLength(1);
    expect(c.game().xp).toBe(2 * 5 + 50);
    expect(c.game().streak.current).toBe(1);
    // ekstra tur: XP yok, ikinci day_complete yok
    await c.rate('word:extra:en_tr', 4, Date.now(), true);
    expect(c.game().xp).toBe(60);
    expect(c.events.filter((e) => e.type === 'day_complete')).toHaveLength(1);
  });

  it('hafif gün yeni kart hedefini yarıya indirir', async () => {
    const { words } = validateWords(sample);
    const c = await AppController.init(createNodeFactory(dir), nodeHasher, words);
    await c.createProfile({ name: 'A', examDate: '2027-03-28', dailyNew: 20 });
    await c.updateSetting('lightDay', true);
    expect(c.queue().fresh).toHaveLength(10);
  });
});

describe('AppController sorular', () => {
  it('günün soru seti gün içinde sabit kalır, plana görev olarak girer; doğru cevap 4 XP', async () => {
    const { words } = validateWords(sample);
    const mkQ = (id: string) => ({
      id, source: 'original' as const, exam: null, number: null, type: 'vocabulary' as const, passage_id: null, stem: 's',
      options: { A: 'a', B: 'b', C: 'c', D: 'd', E: 'e' }, answer: 'A' as const, explanation_tr: null,
      grammar_topics: [], strategy_ids: [], difficulty: null, mock_set: null, group: null,
    });
    const bank = { questions: Array.from({ length: 10 }, (_, i) => mkQ(`v${i}`)), passages: [] };
    const plan = {
      exam_date: '2027-03-28', plan_start: '2026-12-01', default_new_words_per_day: 20, notes_tr: '',
      weeks: Array.from({ length: 17 }, (_, i) => ({ week: i + 1, start: '', focus_types: ['vocabulary' as const], grammar_topic_ids: [], new_words_per_day: 20, mock_exam: null, notes_tr: '' })),
    };
    const c = await AppController.init(createNodeFactory(dir), nodeHasher, words, { bank, methods: { strategies: [], tactics: [], plan } });
    await c.createProfile({ name: 'A', examDate: '2027-03-28', dailyNew: 2 });
    const first = c.today().daily.questions.map((q) => q.id);
    expect(first).toHaveLength(7);
    expect(c.today().planTotal).toBe(3);
    await c.answerQuestion(first[0], 'A', true, 'daily', 1);
    expect(c.today().daily.questions.map((q) => q.id)).toEqual(first);
    expect(c.today().daily.answered).toBe(1);
    expect(c.game().xp).toBe(4);
  });
});

describe('AppController gramer', () => {
  it('haftanın gramer konusu plana görev olarak girer; set bitince bu hafta tamam ve +30 XP', async () => {
    const { words } = validateWords(sample);
    const plan = {
      exam_date: '2027-03-28', plan_start: '2026-12-01', default_new_words_per_day: 20, notes_tr: '',
      weeks: Array.from({ length: 17 }, (_, i) => ({ week: i + 1, start: '', focus_types: [], grammar_topic_ids: ['tenses'], new_words_per_day: 20, mock_exam: null, notes_tr: '' })),
    };
    const c = await AppController.init(createNodeFactory(dir), nodeHasher, words, { bank: { questions: [], passages: [] }, methods: { strategies: [], tactics: [], plan } });
    await c.createProfile({ name: 'A', examDate: '2027-03-28', dailyNew: 2 });
    expect(c.today().grammar).toEqual({ topic: 'tenses', done: false });
    expect(c.today().planTotal).toBe(3);
    for (const k of c.queue().fresh) await c.rate(k, 3);
    // Gramer görevi bitmeden gün tamamlanmış sayılmaz (planTotal ile tutarlı).
    expect(c.today().complete).toBe(false);
    await c.finishGrammarSet('tenses');
    expect(c.today().complete).toBe(true);
    expect(c.today().grammar.done).toBe(true);
    // H18: profile göre tohumlanan günlük görevlerden biri bitmiş olabilir (+10 XP ödül olayı).
    const rewards = c.events.filter((e) => e.type === 'quest_done' || e.type === 'chest_open').reduce((s, e) => s + Number(e.payload.xp), 0);
    expect(c.game().xp).toBe(2 * 5 + 30 + 50 + rewards);
  });
});

describe('AppController deneme', () => {
  it('denemeyi bitirmek: cevaplar yanlışlar defterine, sınav pratik havuzuna; 100 + 2/doğru XP', async () => {
    const { words } = validateWords(sample);
    const mk = (n: number, answer: 'A' | 'B') => ({
      id: `2021-1-00${n}`, source: 'osym' as const, exam: '2021-1', number: n, type: 'vocabulary' as const, passage_id: null, stem: 's',
      options: { A: 'a', B: 'b', C: 'c', D: 'd', E: 'e' }, answer, explanation_tr: null, grammar_topics: [], strategy_ids: [], difficulty: null, mock_set: null, group: null,
    });
    const qs = [mk(1, 'A'), mk(2, 'B')];
    const c = await AppController.init(createNodeFactory(dir), nodeHasher, words);
    await c.createProfile({ name: 'A', examDate: '2027-03-28', dailyNew: 2 });
    await c.mockAnswer('2021-1', qs[0].id, 'A', 1000);
    await c.mockAnswer('2021-1', qs[1].id, 'C', 2000);
    const r = await c.finishMock('2021-1', qs, new Map([[qs[0].id, 'A'], [qs[1].id, 'C']]));
    expect(r).toMatchObject({ correct: 1, wrong: 1, score: 1.25 });
    expect(c.unlocked().has('2021-1')).toBe(true);
    expect(c.game().xp).toBe(102);
    expect(wrongBook(c.events)).toEqual([qs[1].id]);
  });
});

describe('AppController öğrenilen kelimeler (bildirim içeriği)', () => {
  it('son günlerde öğrenilenler en yeni önce; Tekrar/Zor ile geçilen öğrenilmiş sayılmaz', async () => {
    const { words } = validateWords(sample);
    const c = await AppController.init(createNodeFactory(dir), nodeHasher, words);
    await c.createProfile({ name: 'A', examDate: '2027-03-28', dailyNew: 5 });
    const [k1, k2, k3] = c.queue().fresh;
    const t = Date.now();
    await c.rate(k1, 3, t - 2000);
    await c.rate(k2, 1, t - 1000);
    await c.rate(k3, 4, t);
    const r = c.recentLearned();
    expect(r.map((x) => x.ref)).toEqual([k3, k1].map((k) => k.split(':')[1]));
    expect(r[0].tr.length).toBeGreaterThan(0);
  });
});

describe('AppController seviye testi (H16)', () => {
  it('sonuç olay günlüğüne yazılır; plan uygulanınca gramer konusu ve günlük yeni kart plandan; yedeğe girer', async () => {
    const { words } = validateWords(sample);
    const plan = {
      exam_date: '2027-03-28', plan_start: '2026-12-01', default_new_words_per_day: 20, notes_tr: '',
      weeks: Array.from({ length: 17 }, (_, i) => ({ week: i + 1, start: '', focus_types: [], grammar_topic_ids: ['tenses'], new_words_per_day: 20, mock_exam: null, notes_tr: '' })),
    };
    const c = await AppController.init(createNodeFactory(dir), nodeHasher, words, { bank: { questions: [], passages: [] }, methods: { strategies: [], tactics: [], plan } });
    await c.createProfile({ name: 'A', examDate: '2027-03-28', dailyNew: 20 });
    expect(c.placement()).toBeNull();
    const r = scorePlacement({
      target: 70, vocab: [], grammar: [{ topic: 'modals', correct: false }], types: [{ type: 'cloze', correct: false }, { type: 'reading', correct: true }],
      grammarAll: ['tenses', 'modals'], daysLeft: 100, coreRemaining: c.coreRemaining(), startWeek: c.currentWeekNumber(),
    });
    await c.savePlacement(r);
    expect(c.placement()?.plan.grammarOrder).toEqual(['modals', 'tenses']);
    // Uygulanmadan varsayılan plan geçerli.
    expect(c.today().grammar.topic).toBe('tenses');
    await c.applyPlan(r);
    expect(c.settings.dailyNew).toBe(r.plan.dailyNew);
    expect(c.today().grammar.topic).toBe('modals');
    const b = await c.exportBackup();
    expect(b.events.some((e) => e.type === 'placement_result')).toBe(true);
  });

  it('emin olunan bantlar toplu "biliyorum" olur; kartı olanlara dokunulmaz', async () => {
    const { words } = validateWords(sample);
    const c = await AppController.init(createNodeFactory(dir), nodeHasher, words);
    await c.createProfile({ name: 'A', examDate: '2027-03-28', dailyNew: 20 });
    const band = words.find((w) => w.cefr === 'B1' && w.tr.length && !w.tags.includes('basic'))!;
    await c.markKnown(band.id);
    const before = c.events.length;
    const n = await c.markBandsKnown(['B1']);
    const expected = words.filter((w) => w.cefr === 'B1' && w.tr.length && !w.tags.includes('basic') && (w.kind ?? 'word') === 'word').length - 1;
    expect(n).toBe(expected);
    expect(c.events.length - before).toBe(expected * 2);
    expect(await c.markBandsKnown(['B1'])).toBe(0);
  });
});

describe('kelime id göçü (aliases)', () => {
  it('eski id kartları ve olayları yeni id\'ye taşınır; silinen id çökertmez; tekrar açılışta aynı', async () => {
    const { words } = validateWords(sample);
    const target = words[3];
    const renamed = words.map((w) => (w.id === target.id ? { ...w, aliases: ['oldid'] } : w));
    const c1 = await AppController.init(createNodeFactory(dir), nodeHasher, words);
    const p = await c1.createProfile({ name: 'A', examDate: '2027-03-28', dailyNew: 20 });
    // Eski sürümün yazdığı olaylar: eski id ve sonradan silinen id.
    await c1.rate('word:oldid:en_tr', 3);
    await c1.markKnown('oldid');
    await c1.answerQuiz('oldid', 'en_tr', true, 'free', 1);
    await c1.rate('word:fastidiosa:en_tr', 3);
    await c1.setInCards('fastidiosa', true);
    for (let i = 0; i < 2; i++) {
      const c = await AppController.init(createNodeFactory(dir), nodeHasher, renamed);
      await c.openProfile(p.id);
      expect(c.state.cards.has(`word:${target.id}:en_tr`)).toBe(true);
      expect(c.state.cards.has(`word:${target.id}:tr_en`)).toBe(true);
      expect(c.state.cards.has('word:oldid:en_tr')).toBe(false);
      expect(c.learnedWordIds().has(target.id)).toBe(true);
      expect(c.events.some((e) => e.payload.word === 'oldid')).toBe(false);
      // Silinen kelime: sessizce yok sayılır.
      expect(() => { c.today(); c.game(); c.queue(); c.recentLearned(); }).not.toThrow();
      expect(c.queue().fresh.some((k) => k.includes('fastidiosa'))).toBe(false);
    }
  });
});

describe('seviye testi tekrarı', () => {
  it('kişisel plan açıkken yeni test planı (günlük kart, gramer sırası) günceller; geçmiş tutulur', async () => {
    const { words } = validateWords(sample);
    const c = await AppController.init(createNodeFactory(dir), nodeHasher, words);
    await c.createProfile({ name: 'A', examDate: '2027-03-28', dailyNew: 20 });
    const base = { target: 70, vocab: [], grammarAll: ['tenses', 'modals'], daysLeft: 100, startWeek: 1 };
    const r1 = scorePlacement({ ...base, grammar: [{ topic: 'modals', correct: false }], types: [], coreRemaining: 3000 });
    await c.savePlacement(r1);
    await c.applyPlan(r1);
    const r2 = scorePlacement({ ...base, grammar: [{ topic: 'tenses', correct: false }], types: [], coreRemaining: 800 });
    await c.savePlacement(r2);
    expect(c.settings.dailyNew).toBe(r2.plan.dailyNew);
    expect(r2.plan.dailyNew).not.toBe(r1.plan.dailyNew);
    expect(c.placement()?.plan.grammarOrder[0]).toBe('tenses');
    expect(c.placements()).toHaveLength(2);
    expect(c.placementProgress().count).toBe(2);
  });
});

describe('görev ödülleri (H18)', () => {
  it('biten görev bir kez +10 XP; sandık üçü bitince bir kez açılır; olaylar yedeğe girer', async () => {
    const { words } = validateWords(sample);
    const c = await AppController.init(createNodeFactory(dir), nodeHasher, words);
    await c.createProfile({ name: 'A', examDate: '2027-03-28', dailyNew: 10 });
    const now = Date.now();
    const q0 = c.quests(now);
    expect(q0.quests).toHaveLength(3);
    expect(await c.openChest(now)).toBeNull();
    // Görevleri bitir: bol tekrar, yeni kart, dinleme, oyun, soru, gramer, XP hedefi.
    const keys = c.queue(now).fresh;
    for (const k of keys) await c.rate(k, 3, now);
    for (const k of keys) await c.rate(k, 3, now, true);
    for (const w of words.slice(0, 6)) await c.noteListen(w.id, now);
    await c.noteListen(words[0].id, now); // aynı kelime aynı gün bir kez
    for (let i = 0; i < 3; i++) await c.recordGame({ game: 'speed', score: 5, correct: 5, total: 6, wrong: [] }, now);
    await c.finishGrammarSet('tenses');
    const qs = c.quests(now);
    const done = qs.quests.filter((x) => x.done).length;
    const rewards = c.events.filter((e) => e.type === 'quest_done');
    expect(rewards).toHaveLength(done);
    expect(new Set(rewards.map((e) => e.payload.quest)).size).toBe(rewards.length);
    expect(c.events.filter((e) => e.type === 'word_listen')).toHaveLength(6);
    if (qs.chest.ready) {
      const xp = await c.openChest(now);
      expect(xp).toBeGreaterThanOrEqual(20);
      expect(await c.openChest(now)).toBeNull();
    }
    const b = await c.exportBackup();
    expect(b.events.some((e) => e.type === 'quest_done')).toBe(true);
  });
});

describe('oyunlar, gelişim, motivasyon (H18)', () => {
  it('oyun XP günlük 60 tavanı; rekor bilgisi; FSRS kartlarına dokunmaz', async () => {
    const { words } = validateWords(sample);
    const c = await AppController.init(createNodeFactory(dir), nodeHasher, words);
    await c.createProfile({ name: 'G', examDate: '2027-03-28', dailyNew: 10 });
    const now = Date.now();
    const cards = c.state.cards.size;
    const r1 = await c.recordGame({ game: 'match', score: 100, correct: 15, total: 15, wrong: [words[0].id], maxCombo: 9 }, now);
    expect(r1).toEqual({ xp: 20, record: true });
    expect((await c.recordGame({ game: 'match', score: 90, correct: 15, total: 15, wrong: [] }, now)).record).toBe(false);
    await c.recordGame({ game: 'speed', score: 300, correct: 30, total: 30, wrong: [] }, now);
    const last = await c.recordGame({ game: 'speed', score: 10, correct: 30, total: 30, wrong: [] }, now);
    expect(last.xp).toBe(0);
    const total = c.events.filter((e) => e.type === 'game_round').reduce((s, e) => s + Number(e.payload.xp), 0);
    expect(total).toBe(60);
    expect(c.state.cards.size).toBe(cards);
    expect(c.gamePool(now)[0].id).toBe(words[0].id);
    const p = c.progress(now);
    expect(p.records.games).toEqual({ match: 100, speed: 300 });
    expect(p.records.maxCombo).toBe(9);
    expect(p.road.stops.length).toBeGreaterThan(0);
    expect(p.weekly.thisWeek.xp).toBeGreaterThanOrEqual(60);
  });
  it('motivasyon: deterministik, isim dolar, gösterilen 7 gün tekrar etmez', async () => {
    const { words } = validateWords(sample);
    const lines = Array.from({ length: 8 }, (_, i) => ({ id: `c${i}`, trigger: 'chest' as const, text: `Sandık ${i}, {name}!`, mood: 'happy' }));
    const c = await AppController.init(createNodeFactory(dir), nodeHasher, words, { bank: { questions: [], passages: [] }, methods: { strategies: [], tactics: [], plan: { weeks: [] } } as never, motivation: lines });
    await c.createProfile({ name: 'Ece', examDate: '2027-03-28', dailyNew: 10 });
    const now = Date.now();
    const m = c.motivation('chest', {}, now)!;
    expect(m.text).toMatch(/, Ece!$/);
    expect(c.motivation('chest', {}, now)!.id).toBe(m.id);
    await c.noteMotivation(m.id, now);
    expect(c.settings.motivationSeen).toHaveLength(1);
    const next = c.motivation('chest', {}, now + 86_400_000)!;
    expect(next.id).not.toBe(m.id);
    expect(c.motivation(undefined, {}, now)).toBeNull(); // saat tetikleyicisi için cümle yok
  });
});
