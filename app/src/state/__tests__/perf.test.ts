/**
 * Donma regresyonu (0.9.1, gerçek cihaz): olay günlüğü büyüyünce her cevapta açık ekranların
 * yeniden hesapladığı özetler yavaşlıyordu. Gerçekçi boyutta günlükle süreleri ölçer.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createNodeFactory, nodeHasher } from '../../db/nodeDriver';
import { AppController } from '../controller';
import { examProgress, typeStats } from '../../lib/questions';
import { mockState } from '../../lib/mock';
import { makeLetters, makeListen, makeMatch, makeSpeed } from '../../lib/games';

const gen = path.join(__dirname, '../../content/generated');
const words = require(path.join(gen, 'words.js'));
const lex = require(path.join(gen, 'lexicon.js'));
const bank = require(path.join(gen, 'questions.js'));
const methods = require(path.join(gen, 'methods.js'));

jest.setTimeout(120_000);

// Tam kelime listesi ister; bu depodaki 38 kelimelik örnekle atlanır.
const withFullList = words.length > 1000 ? it : it.skip;

withFullList('gerçekçi günlükle özetler hızlı', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'perf-'));
  const c = await AppController.init(createNodeFactory(dir), nodeHasher, words, { bank, methods, lexicon: lex.entries });
  await c.createProfile({ name: 'B', examDate: '2027-03-28', dailyNew: 20 });
  const day = 86_400_000;
  const now = Date.now();
  const keys = c.entries.filter((e: { tr: string[] }) => e.tr.length).slice(0, 400).map((e: { kind?: string; id: string }) => `${e.kind ?? 'word'}:${e.id}:en_tr`);
  for (let i = 0; i < 400; i++) await c.rate(keys[i], 3, now - day * (i % 4) - i * 1000);
  const qs = bank.questions.filter((q: { source: string }) => q.source === 'osym').slice(0, 200);
  for (let i = 0; i < 200; i++) await c.answerQuestion(qs[i].id, 'A', i % 2 === 0, 'practice', 0);
  for (let i = 0; i < 100; i++) await c.answerQuiz('x', 'en_tr', true, 'free', 0);
  const ms = (f: () => unknown) => {
    const s = performance.now();
    f();
    return performance.now() - s;
  };
  const r = {
    events: c.events.length,
    today: ms(() => c.today()),
    game: ms(() => c.game()),
    questionsTab: ms(() => {
      for (const e of bank.exams) examProgress(bank, e.id, c.events);
      for (const m of ['2020-1', '2021-1', '2021-2', 'mt-mock-1', 'mt-mock-2']) mockState(c.events, m);
      typeStats(c.events, bank);
    }),
  };
  // H18: oyun sonuçları + ilk açılış (önbelleksiz) süreleri; ekran açılışı < 300 ms bütçesi.
  for (let i = 0; i < 60; i++) await c.recordGame({ game: 'speed', score: i, correct: 5, total: 8, wrong: [keys[i].split(':')[1]] }, now - day * (i % 20));
  const h18 = {
    quests: ms(() => c.quests()),
    progress: ms(() => c.progress()),
    games: ms(() => {
      const pool = c.gamePool();
      makeMatch(pool);
      makeSpeed(pool, words);
      makeLetters(pool);
      makeListen(pool, words);
    }),
  };
  console.log(JSON.stringify(h18));
  for (const v of Object.values(h18)) expect(v).toBeLessThan(300);
  const s = performance.now();
  await c.answerQuiz('y', 'en_tr', true, 'free', 1);
  console.log(JSON.stringify({ ...r, answerQuiz: performance.now() - s }));
});
