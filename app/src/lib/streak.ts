import type { AppEvent } from '../db/types';
import { addDays, dayKey } from './dates';

/** Çalışma yapılan yerel günler (kart tekrarı ya da quiz cevabı). */
export function activeDays(events: AppEvent[]): Set<string> {
  const s = new Set<string>();
  for (const e of events) if (e.type === 'card_review' || e.type === 'quiz_answer') s.add(dayKey(e.ts));
  return s;
}

/** Ardışık çalışma günü. Bugün henüz çalışılmadıysa seri dünden sayılır (kırılmış sayılmaz). */
export function streak(days: Set<string>, today: string): number {
  let d = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}
