/**
 * "Yolda mıyım" göstergesi (§6 İstatistik, H10): son 14 günün öğrenme hızıyla çekirdek
 * kelimelerin ne zaman biteceği ve sınava yetişip yetişmediği.
 */
import type { AppEvent } from '../db/types';
import { daysUntil } from './dates';
import { parseCardKey } from './queue';

const WINDOW_DAYS = 14;

export function onTrack(a: { events: AppEvent[]; coreIds: Set<string>; examDate: string; now: number }) {
  // Kelimenin "öğrenildiği" an: ilk İyi/Kolay ya da "biliyorum".
  const firstLearned = new Map<string, number>();
  for (const e of [...a.events].sort((x, y) => x.ts - y.ts)) {
    const p = e.payload as { card?: string; rating?: number };
    if (!p.card) continue;
    if ((e.type === 'card_review' && (p.rating ?? 0) >= 3) || e.type === 'card_known') {
      const { kind, id } = parseCardKey(p.card);
      if (kind === 'word' && a.coreIds.has(id) && !firstLearned.has(id)) firstLearned.set(id, e.ts);
    }
  }
  const from = a.now - WINDOW_DAYS * 86_400_000;
  const recent = [...firstLearned.values()].filter((t) => t > from).length;
  const perDay = recent / WINDOW_DAYS;
  const remaining = a.coreIds.size - firstLearned.size;
  const daysLeft = Math.max(1, daysUntil(a.examDate, a.now));
  const daysNeeded = remaining === 0 ? 0 : perDay > 0 ? Math.ceil(remaining / perDay) : null;
  return {
    learned: firstLearned.size,
    remaining,
    perDay,
    daysLeft,
    daysNeeded,
    needPerDay: Math.ceil(remaining / daysLeft),
    onTrack: remaining === 0 || (daysNeeded !== null && daysNeeded <= daysLeft),
  };
}
