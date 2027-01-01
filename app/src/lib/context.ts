/**
 * Gerçek sınav cümlesi (`yds.context`) görünürlüğü — tek yardımcı (§7).
 * Denemeye ayrılmış ve o deneme henüz bitirilmemiş sınavın metni başka hiçbir içerikte görünmez:
 * kart arka yüzü, kelime/kalıp detayı, sınav cümlesi quizi. Deneme bitince görünür olur.
 */
import type { SlimWord } from '../content/types';

export type ExamLockCheck = (exam: string) => boolean;

export function visibleContext(w: SlimWord, isLocked: ExamLockCheck): SlimWord['yds']['context'] {
  const c = w.yds.context;
  if (!c) return null;
  return isLocked(c.exam) ? null : c;
}
