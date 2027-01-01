import type { AppEvent } from '../../db/types';
import { onTrack } from '../ontrack';

const day = 86_400_000;
const NOW = new Date(2026, 11, 15, 12).getTime();
let n = 0;
const learn = (word: string, ts: number): AppEvent => ({ id: String(++n).padStart(26, '0'), device_id: 'D', ts, type: 'card_review', payload: { card: `word:${word}:en_tr`, rating: 3 } });

describe('yolda mıyım', () => {
  it('son 14 günün öğrenme hızıyla çekirdeğin bitiş tahmini; sınavdan önceyse yolda', () => {
    // 14 günde 280 kelime → 20/gün
    const ev = Array.from({ length: 280 }, (_, i) => learn(`w${i}`, NOW - (i % 14) * day));
    const r = onTrack({ events: ev, coreIds: new Set(Array.from({ length: 1200 }, (_, i) => `w${i}`)), examDate: '2027-03-28', now: NOW });
    expect(r.perDay).toBeCloseTo(20);
    expect(r.remaining).toBe(920);
    expect(r.daysNeeded).toBe(46);
    expect(r.onTrack).toBe(true);
    expect(r.needPerDay).toBe(Math.ceil(920 / r.daysLeft));
  });
  it('hiç çalışma yoksa tahmin yok, yolda değil', () => {
    const r = onTrack({ events: [], coreIds: new Set(['a']), examDate: '2027-03-28', now: NOW });
    expect(r.perDay).toBe(0);
    expect(r.daysNeeded).toBeNull();
    expect(r.onTrack).toBe(false);
  });
  it('çekirdek bitmişse yolda', () => {
    const r = onTrack({ events: [learn('a', NOW)], coreIds: new Set(['a']), examDate: '2027-03-28', now: NOW });
    expect(r.remaining).toBe(0);
    expect(r.onTrack).toBe(true);
  });
});
