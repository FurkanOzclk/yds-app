import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createNodeFactory } from '../../db/nodeDriver';
import { ProfileStore } from '../../db/profileStore';
import { applyBackup, parseBackup } from '../backup';
import { replay } from '../srs';
import { xpLedger } from '../game';
import { pinLockout } from '../pin';

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yds-fix-'));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

const backupWith = (events: unknown[]) =>
  JSON.stringify({ format: 'yds-backup', version: 1, exported_at: 1, device_id: 'X', profile: { name: 'A' }, settings: [], events });

describe('yedek dayanıklılığı', () => {
  it('bilinmeyen olay tipi reddedilmez; içe aktarılır ve hesaplamada yok sayılır', async () => {
    const b = parseBackup(backupWith([{ id: 'E'.repeat(26), device_id: 'X', ts: 1, type: 'future_thing', payload: { a: 1 } }]));
    const s = await ProfileStore.open(createNodeFactory(dir), 'p', 'D');
    expect((await applyBackup(s, b, 'merge')).added).toBe(1);
    const ev = await s.events();
    expect(() => replay(ev)).not.toThrow();
    expect(xpLedger(ev).total).toBe(0);
    await s.close();
  });

  it('"tamamen değiştir" atomik: içe aktarma başarısız olursa yerel veri silinmez', async () => {
    const s = await ProfileStore.open(createNodeFactory(dir), 'p', 'D');
    await s.append('card_review', { card: 'word:a:en_tr', rating: 3 }, 5);
    const bad = parseBackup(backupWith([{ id: 'F'.repeat(26), device_id: 'X', ts: 1, type: 'card_review', payload: {} }]));
    // Olay kaydını bozarak yazma hatası üret (payload JSON'a çevrilemez: döngüsel nesne).
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    (bad.events[0] as { payload: unknown }).payload = cyclic;
    await expect(applyBackup(s, bad, 'replace')).rejects.toThrow();
    expect(await s.events()).toHaveLength(1);
    await s.close();
  });
});

describe('PIN deneme sınırı', () => {
  it('5 yanlıştan sonra 30 sn bekleme; süre dolunca serbest', () => {
    expect(pinLockout({ failures: 4, lastFailAt: 1000 }, 1000)).toBe(0);
    expect(pinLockout({ failures: 5, lastFailAt: 1000 }, 1000)).toBe(30_000);
    expect(pinLockout({ failures: 5, lastFailAt: 1000 }, 21_000)).toBe(10_000);
    expect(pinLockout({ failures: 5, lastFailAt: 1000 }, 40_000)).toBe(0);
  });
});

import { DEFAULT_SETTINGS } from '../../db/types';
import { buildQueue } from '../queue';
import type { SlimWord } from '../../content/types';

describe('gün sınırı 03:00 (§7.3)', () => {
  const w = (id: string, idx: number): SlimWord => ({ id, lemma: id, pos: ['noun'], cefr: 'B2', tr: ['t'], def_en: '', example_en: '', example_tr: '', family: [], synonyms: [], yds: { count: 1, exams: [], context: null }, priority: 1, tags: [], idx });
  it('gece 02:30 çalışılan yeni kart önceki günün hedefine sayılır', () => {
    const words = Array.from({ length: 30 }, (_, i) => w(`w${i}`, i));
    const ev = [{ id: '1'.padStart(26, '0'), device_id: 'D', ts: new Date(2026, 11, 2, 2, 30).getTime(), type: 'card_review' as const, payload: { card: 'word:w0:en_tr', rating: 3 } }];
    const st = replay(ev);
    expect(buildQueue({ words, state: st, settings: DEFAULT_SETTINGS, now: new Date(2026, 11, 2, 2, 50).getTime() }).newDoneToday).toBe(1);
    expect(buildQueue({ words, state: st, settings: DEFAULT_SETTINGS, now: new Date(2026, 11, 2, 10, 0).getTime() }).newDoneToday).toBe(0);
  });
});
