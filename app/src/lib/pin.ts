/** PIN deneme sınırı: 5 yanlıştan sonra 30 sn bekleme (yerel gizlilik; kilitleme değil). */
export const PIN_MAX_FAILURES = 5;
export const PIN_LOCK_MS = 30_000;

/** Kalan bekleme süresi (ms); 0 = denenebilir. */
export function pinLockout(s: { failures: number; lastFailAt: number }, now: number): number {
  if (s.failures < PIN_MAX_FAILURES) return 0;
  return Math.max(0, s.lastFailAt + PIN_LOCK_MS - now);
}
