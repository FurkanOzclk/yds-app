import { countUpAt, staggerDelay, STAGGER_MAX, STAGGER_MS } from '../anim';

it('sırayla belirme gecikmesi sınırlı', () => {
  expect(staggerDelay(0)).toBe(0);
  expect(staggerDelay(3)).toBe(3 * STAGGER_MS);
  expect(staggerDelay(100)).toBe(STAGGER_MAX * STAGGER_MS);
  expect(staggerDelay(-1)).toBe(0);
});
it('sayarak artış: uçlar ve tekdüze artış (azalan hedef dahil)', () => {
  expect(countUpAt(0, 120, 0)).toBe(0);
  expect(countUpAt(0, 120, 1)).toBe(120);
  expect(countUpAt(0, 120, 2)).toBe(120);
  expect(countUpAt(50, 10, 1)).toBe(10);
  let prev = -1;
  for (let k = 0; k <= 1; k += 0.05) {
    const v = countUpAt(0, 1000, k);
    expect(v).toBeGreaterThanOrEqual(prev);
    prev = v;
  }
  expect(countUpAt(0, 100, 0.5)).toBeGreaterThan(50); // ease-out: başta hızlı
});
