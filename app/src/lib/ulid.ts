// ULID: 48 bit zaman + 80 bit rastgelelik, Crockford base32. Aynı ms içinde monoton.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export type RandomBytes = (n: number) => Uint8Array;

let defaultRandom: RandomBytes = (n) => {
  const out = new Uint8Array(n);
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (c?.getRandomValues) return c.getRandomValues(out);
  for (let i = 0; i < n; i++) out[i] = Math.floor(Math.random() * 256);
  return out;
};

/** Uygulama açılışında güvenli rastgele kaynak (expo-crypto) bağlanır. */
export function setRandomSource(fn: RandomBytes) {
  defaultRandom = fn;
}

let lastTime = -1;
let lastRand: number[] = [];

function encodeTime(t: number): string {
  let s = '';
  for (let i = 0; i < 10; i++) {
    s = ALPHABET[t % 32] + s;
    t = Math.floor(t / 32);
  }
  return s;
}

function increment(r: number[]): number[] {
  const out = [...r];
  for (let i = out.length - 1; i >= 0; i--) {
    if (out[i] < 31) {
      out[i]++;
      return out;
    }
    out[i] = 0;
  }
  return out;
}

export function ulid(now: number = Date.now(), rand: RandomBytes = defaultRandom): string {
  let r: number[];
  if (now === lastTime) {
    r = increment(lastRand);
  } else {
    const bytes = rand(16);
    r = Array.from({ length: 16 }, (_, i) => bytes[i] % 32);
  }
  lastTime = now;
  lastRand = r;
  return encodeTime(now) + r.map((v) => ALPHABET[v]).join('');
}
