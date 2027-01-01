import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createNodeFactory } from '../../db/nodeDriver';
import { ProfileStore } from '../../db/profileStore';
import { applyBackup, buildBackup, parseBackup } from '../backup';

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yds-bk-'));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

async function sourceBackup() {
  const f = createNodeFactory(dir);
  const s = await ProfileStore.open(f, 'src', 'DEV-A');
  await s.append('card_review', { card: 'word:a:en_tr', rating: 3 }, 1000);
  await s.append('card_review', { card: 'word:b:en_tr', rating: 1 }, 2000);
  await s.setSetting('dailyNew', 25, 5000);
  const b = buildBackup({ name: 'Ayşe' }, await s.settingRows(), await s.events(), 'DEV-A', 9000);
  await s.close();
  return JSON.stringify(b);
}

describe('yedek', () => {
  it('aynı yedek iki kez birleştirilince olay çoğalmaz', async () => {
    const json = await sourceBackup();
    const t = await ProfileStore.open(createNodeFactory(dir), 'dst', 'DEV-B');
    await t.append('quiz_answer', { word: 'x', correct: true }, 3000);
    expect((await applyBackup(t, parseBackup(json), 'merge')).added).toBe(2);
    expect((await applyBackup(t, parseBackup(json), 'merge')).added).toBe(0);
    expect(await t.events()).toHaveLength(3);
    expect((await t.getSettings()).dailyNew).toBe(25);
    await t.close();
  });

  it('eski tarihli ayar yeni yerel ayarı ezmez', async () => {
    const json = await sourceBackup();
    const t = await ProfileStore.open(createNodeFactory(dir), 'dst', 'DEV-B');
    await t.setSetting('dailyNew', 10, 6000);
    await applyBackup(t, parseBackup(json), 'merge');
    expect((await t.getSettings()).dailyNew).toBe(10);
    await t.close();
  });

  it('tamamen değiştir yerel veriyi siler', async () => {
    const json = await sourceBackup();
    const t = await ProfileStore.open(createNodeFactory(dir), 'dst', 'DEV-B');
    await t.append('quiz_answer', { word: 'x', correct: true }, 3000);
    await t.setSetting('dailyNew', 10, 6000);
    await applyBackup(t, parseBackup(json), 'replace');
    const ev = await t.events();
    expect(ev.map((e) => e.device_id)).toEqual(['DEV-A', 'DEV-A']);
    expect((await t.getSettings()).dailyNew).toBe(25);
    await t.close();
  });

  it('bozuk ya da bilinmeyen sürümlü dosyayı reddeder', () => {
    expect(() => parseBackup('{bozuk')).toThrow(/okunamadı/);
    expect(() => parseBackup(JSON.stringify({ format: 'yds-backup', version: 2 }))).toThrow(/sürüm/);
    expect(() => parseBackup(JSON.stringify({ foo: 1 }))).toThrow(/yedek dosyası değil/);
  });
});
