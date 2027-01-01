/** Animasyonların saf hesapları (H18 §3 canlı tasarım); bileşenler `ui/motion.tsx`te. */

/** Sırayla beliren kartlar: öğe başına 50 ms, en çok 8 öğe gecikir (uzun listeler beklemez). */
export const STAGGER_MS = 50;
export const STAGGER_MAX = 8;
export const staggerDelay = (i: number) => Math.min(Math.max(0, i), STAGGER_MAX) * STAGGER_MS;

/** Sayarak artan sayı: k ∈ [0,1] anındaki değer (ease-out cubic), başlangıçtan hedefe. */
export function countUpAt(from: number, to: number, k: number): number {
  const t = Math.min(1, Math.max(0, k));
  return Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3)));
}

/** Yay ayarları: düğme basışı (kısa, sert), ödül/rozet (yaylanan). */
export const SPRINGS = {
  press: { stiffness: 420, damping: 26, mass: 0.6 },
  pop: { stiffness: 260, damping: 12, mass: 0.8 },
  settle: { stiffness: 180, damping: 20, mass: 1 },
} as const;
export const PRESS_SCALE = 0.96;
