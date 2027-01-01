import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createNodeFactory, nodeHasher } from '../nodeDriver';
import { migrate, PROFILE_MIGRATIONS } from '../migrations';
import { Registry } from '../registry';
import { ProfileStore } from '../profileStore';
import { DEFAULT_SETTINGS } from '../types';

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yds-'));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('migrations', () => {
  it('iki kez çalışınca hata vermez, sürüm doğru', async () => {
    const f = createNodeFactory(dir);
    const db = await f.open('x.db');
    await migrate(db, PROFILE_MIGRATIONS);
    await migrate(db, PROFILE_MIGRATIONS);
    const row = await db.first<{ user_version: number }>('PRAGMA user_version');
    expect(row?.user_version).toBe(PROFILE_MIGRATIONS.length);
    await db.close();
  });
});

describe('registry ve profil ayrımı', () => {
  it('cihaz id kalıcıdır', async () => {
    const f = createNodeFactory(dir);
    const r1 = await Registry.open(f, nodeHasher);
    const id = r1.deviceId;
    await r1.close();
    const r2 = await Registry.open(f, nodeHasher);
    expect(r2.deviceId).toBe(id);
    expect(id.length).toBeGreaterThan(10);
    await r2.close();
  });

  it('profiller birbirinin verisini görmez; silme yalnızca kendi dosyasını siler', async () => {
    const f = createNodeFactory(dir);
    const reg = await Registry.open(f, nodeHasher);
    const a = await reg.create({ name: 'Ayşe' });
    const b = await reg.create({ name: 'Bora', pin: '1234' });

    const sa = await ProfileStore.open(f, a.id, reg.deviceId);
    await sa.append('card_review', { card: 'word:deter:en_tr', rating: 3 });
    await sa.append('card_review', { card: 'word:deter:en_tr', rating: 4 });
    await sa.append('card_known', { card: 'word:abandon:en_tr' });
    await sa.setSetting('dailyNew', 30);

    const sb = await ProfileStore.open(f, b.id, reg.deviceId);
    expect(await sb.events()).toEqual([]);
    expect((await sb.getSettings()).dailyNew).toBe(DEFAULT_SETTINGS.dailyNew);
    expect((await sa.events())).toHaveLength(3);
    expect((await sa.getSettings()).dailyNew).toBe(30);

    await sb.append('quiz_answer', { word: 'x', correct: true });
    await sa.close();
    await reg.remove(a.id);
    expect(fs.existsSync(path.join(dir, `profile-${a.id}.db`))).toBe(false);
    expect((await reg.list()).map((p) => p.name)).toEqual(['Bora']);
    expect(await sb.events()).toHaveLength(1);
    await sb.close();
    await reg.close();
  });

  it('PIN doğrulama', async () => {
    const f = createNodeFactory(dir);
    const reg = await Registry.open(f, nodeHasher);
    const a = await reg.create({ name: 'A', pin: '0420' });
    const b = await reg.create({ name: 'B' });
    expect(a.hasPin).toBe(true);
    expect(b.hasPin).toBe(false);
    expect(await reg.verifyPin(a.id, '0420')).toBe(true);
    expect(await reg.verifyPin(a.id, '0421')).toBe(false);
    expect(await reg.verifyPin(b.id, '')).toBe(true);
    await reg.update(a.id, { pin: null, name: 'A2' });
    const list = await reg.list();
    expect(list.find((p) => p.id === a.id)).toMatchObject({ name: 'A2', hasPin: false });
    await reg.close();
  });

  it('olaylar ulid, cihaz id ve zamanla kaydedilir; ayarlar son yazan kazanır', async () => {
    const f = createNodeFactory(dir);
    const s = await ProfileStore.open(f, 'p1', 'DEV1');
    const e = await s.append('card_review', { card: 'k', rating: 3 }, 1000);
    expect(e).toMatchObject({ device_id: 'DEV1', ts: 1000, type: 'card_review' });
    expect(e.id).toHaveLength(26);
    expect(await s.importEvents([e, { ...e, id: 'Z'.repeat(26) }])).toBe(1);
    await s.setSetting('theme', 'dark', 2000);
    await s.importSettings([{ key: 'theme', value: 'light', updated_at: 1500 }]);
    expect((await s.getSettings()).theme).toBe('dark');
    await s.importSettings([{ key: 'theme', value: 'light', updated_at: 2500 }]);
    expect((await s.getSettings()).theme).toBe('light');
    await s.close();
  });
});
