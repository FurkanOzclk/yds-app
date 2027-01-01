/**
 * Motivasyon cümleleri (H18 §7.2): tetikleyici seçimi ve profil+gün tohumlu deterministik seçim.
 * Aynı cümle 7 gün içinde tekrar gelmez (gösterilenler `motivationSeen` ayarında tutulur).
 */
import { addDays } from './dates';
import { seeded } from './seed';

export const MOTIVATION_TRIGGERS = [
  'morning', 'afternoon', 'evening', 'late_night',
  'streak_3', 'streak_7', 'streak_30', 'streak_saved',
  'comeback_2d', 'comeback_7d', 'after_mistakes', 'goal_done',
  'exam_100d', 'exam_30d', 'exam_7d', 'exam_1d',
  'level_up', 'quest_done', 'chest', 'placement_improved', 'mock_done', 'idle_today',
] as const;
export type MotivationTrigger = (typeof MOTIVATION_TRIGGERS)[number];
export const MOTIVATION_MAX_LEN = 90;
/** Maskotun adı (tasarım: A · Yay). `{name}` yer tutucusu kullanıcının adıdır, maskot değil. */
export const MASCOT_NAME = 'Yay';
export const NO_REPEAT_DAYS = 7;

export interface MotivationLine {
  id: string;
  trigger: MotivationTrigger;
  text: string;
  mood: string;
}
export interface SeenLine {
  id: string;
  day: string;
}

/** Şema denetimi (içerik derlemede): bilinmeyen tetikleyici, 90+ karakter, bilinmeyen yer tutucu, yinelenen id. */
export function validateMotivation(raw: unknown): { lines: MotivationLine[]; errors: string[] } {
  const errors: string[] = [];
  const lines: MotivationLine[] = [];
  const ids = new Set<string>();
  if (!Array.isArray(raw)) return { lines, errors: ['motivation.json bir dizi değil'] };
  for (const r of raw as Record<string, unknown>[]) {
    const id = String(r?.id ?? '');
    const text = String(r?.text ?? '');
    const bad = (m: string) => errors.push(`${id || '?'}: ${m}`);
    if (!id || ids.has(id)) { bad('id eksik ya da yinelenmiş'); continue; }
    ids.add(id);
    if (!(MOTIVATION_TRIGGERS as readonly string[]).includes(String(r.trigger))) { bad(`bilinmeyen tetikleyici ${String(r.trigger)}`); continue; }
    if (!text || text.length > MOTIVATION_MAX_LEN) { bad(`metin boş ya da ${MOTIVATION_MAX_LEN} karakterden uzun`); continue; }
    const ph = text.match(/\{[^}]*\}/g)?.filter((p) => !['{n}', '{days}', '{name}'].includes(p));
    if (ph?.length) { bad(`bilinmeyen yer tutucu ${ph.join(', ')}`); continue; }
    lines.push({ id, trigger: r.trigger as MotivationTrigger, text, mood: String(r.mood ?? 'happy') });
  }
  return { lines, errors };
}

/** Günün saatine göre tetikleyici (çalışma günü 03:00'te başlar; 23–03 gece). */
export function timeOfDayTrigger(hour: number): MotivationTrigger {
  if (hour >= 23 || hour < 3) return 'late_night';
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

export interface MotivationContext {
  hour: number;
  /** Sınava kalan gün. */
  examDays: number;
  /** Bugünden önceki son aktif güne olan uzaklık (gün); hiç yoksa null. */
  daysSinceActive: number | null;
  streak: number;
  /** Seri bugün dondurma hakkıyla kurtarıldı mı. */
  streakSaved?: boolean;
  xpToday: number;
  goalDone: boolean;
  /** Bugün ard arda yapılan son yanlış sayısı. */
  recentMistakes?: number;
}

/**
 * Ana sayfa için tetikleyici; öncelik: sınav eşiği > geri dönüş > seri > hedef > hatalar > akşam boş gün > saat.
 * Olay anı tetikleyicileri (level_up, quest_done, chest, placement_improved, mock_done) olayın kendisinden çağrılır.
 */
export function pickTrigger(c: MotivationContext): MotivationTrigger {
  const exam: Record<number, MotivationTrigger> = { 1: 'exam_1d', 7: 'exam_7d', 30: 'exam_30d', 100: 'exam_100d' };
  if (exam[c.examDays]) return exam[c.examDays];
  if (c.daysSinceActive !== null && c.daysSinceActive >= 7) return 'comeback_7d';
  if (c.daysSinceActive !== null && c.daysSinceActive >= 2) return 'comeback_2d';
  if (c.streakSaved) return 'streak_saved';
  if (c.streak === 30) return 'streak_30';
  if (c.streak === 7) return 'streak_7';
  if (c.streak === 3) return 'streak_3';
  if (c.goalDone) return 'goal_done';
  if ((c.recentMistakes ?? 0) >= 3) return 'after_mistakes';
  if (c.xpToday === 0 && c.hour >= 18 && c.hour < 23) return 'idle_today';
  return timeOfDayTrigger(c.hour);
}

/**
 * Deterministik seçim: aynı profil+gün+tetikleyici hep aynı cümle; önceki 7 günde gösterilenler
 * dışarıda (hepsi gösterildiyse en eski gösterilen). Bugün gösterilen tekrar seçilebilir (gün boyu sabit).
 */
export function pickLine(a: { lines: MotivationLine[]; trigger: MotivationTrigger; profileId: string; day: string; seen: SeenLine[] }): MotivationLine | null {
  const pool = a.lines.filter((l) => l.trigger === a.trigger);
  if (!pool.length) return null;
  const from = addDays(a.day, -NO_REPEAT_DAYS);
  const last = new Map<string, string>();
  for (const s of a.seen) if ((last.get(s.id) ?? '') < s.day) last.set(s.id, s.day);
  const todays = pool.find((l) => last.get(l.id) === a.day);
  if (todays) return todays;
  const fresh = pool.filter((l) => { const d = last.get(l.id); return !d || d < from; });
  const rng = seeded(`${a.profileId}|${a.day}|${a.trigger}`);
  if (fresh.length) return fresh[Math.floor(rng() * fresh.length)];
  return [...pool].sort((x, y) => ((last.get(x.id) ?? '') < (last.get(y.id) ?? '') ? -1 : 1))[0];
}

/** Yer tutucuları doldurur; değer yoksa ilgili parça doğal biçimde düşer ("Günaydın {name}." → "Günaydın."). */
export function fillLine(text: string, v: { n?: number; days?: number; name?: string }): string {
  return text
    .replace(/,? ?\{name\}/g, (m) => (v.name ? m.replace('{name}', v.name) : ''))
    .replace(/\{n\}/g, String(v.n ?? ''))
    .replace(/\{days\}/g, String(v.days ?? ''))
    .replace(/ {2,}/g, ' ')
    .replace(/ ([.,!?])/g, '$1')
    .trim();
}

/** Gösterilenler listesine ekler; 14 günden eskileri atar. */
export function rememberSeen(seen: SeenLine[], id: string, day: string): SeenLine[] {
  const from = addDays(day, -14);
  if (seen.some((s) => s.id === id && s.day === day)) return seen;
  return [...seen.filter((s) => s.day >= from), { id, day }];
}
