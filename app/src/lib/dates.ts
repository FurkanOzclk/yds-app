const pad = (n: number) => String(n).padStart(2, '0');

/** Çalışma günü sınırı (§7.3): 03:00'e kadar yapılan çalışma önceki güne sayılır. */
export const DAY_START_HOUR = 3;

/** Çalışma günü anahtarı: plan, hedef, seri ve XP bu güne göre sayılır. */
export const studyDay = (ts: number) => dayKey(ts - DAY_START_HOUR * 3_600_000);

/** Yerel takvim günü anahtarı `YYYY-MM-DD` (UTC değil). Tarih gösterimi ve bildirim saatleri için. */
export function dayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, n: number): string {
  const d = parseDayKey(key);
  d.setDate(d.getDate() + n);
  return dayKey(d.getTime());
}

/** Sınav gününe kalan tam gün sayısı (sınav günü 0). */
export function daysUntil(dateIso: string, now: number): number {
  const target = parseDayKey(dateIso).getTime();
  const today = parseDayKey(dayKey(now)).getTime();
  return Math.max(0, Math.round((target - today) / 86_400_000));
}

/** `HH:MM` saatini verilen günün yerel zaman damgasına çevirir. */
export function atTime(key: string, hhmm: string): number {
  const d = parseDayKey(key);
  const [h, m] = hhmm.split(':').map(Number);
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

export function formatDateTr(key: string): string {
  const [y, m, d] = key.split('-');
  return `${d}.${m}.${y}`;
}

const MONTHS_TR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
/** "2027-03-28" → "28 Mart" (Intl'siz). */
export function formatDayMonthTr(key: string): string {
  const [, m, d] = key.split('-');
  return `${Number(d)} ${MONTHS_TR[Number(m) - 1]}`;
}

/** "20/gün ile çekirdek liste Şubat sonunda biter": kalan çekirdek kelime ve günlük yeni kart sayısından. */
export function coreFinishTr(remaining: number, perDay: number, today: string, exam?: string): string {
  if (remaining <= 0) return 'Çekirdek listeyi bitirdin; yeni kartlar diğer kelimelerden gelir.';
  const end = addDays(today, Math.ceil(remaining / Math.max(1, perDay)));
  if (exam && end > exam) return `${perDay}/gün ile çekirdek liste sınava yetişmez; sayıyı biraz artır.`;
  const [, m, d] = end.split('-').map(Number);
  const part = d <= 10 ? 'başında' : d <= 20 ? 'ortasında' : 'sonunda';
  return `${perDay}/gün ile çekirdek liste ${MONTHS_TR[m - 1]} ${part} biter.`;
}
