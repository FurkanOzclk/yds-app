import { addDays, atTime, dayKey, parseDayKey } from './dates';

export interface PlannedReminder {
  id: string;
  /** expo-notifications haftalık tetikleyici günü: 1 = Pazar … 7 = Cumartesi. */
  weekday: number;
  hour: number;
  minute: number;
  title: string;
  body: string;
}

/**
 * Profil başına yerel hatırlatma planı (§8). Sunucu yok. Haftanın her günü için tekrarlayan
 * tetikleyici: uygulama uzun süre açılmasa da hatırlatma sürer. Bugünün planı tamamsa bugünün
 * hafta günü atlanır; uygulama bir sonraki açılışta onu yeniden kurar.
 * Tasarım §7.3/§7.9: ek "seri" bildirimi yok, dil davetkâr. `streakReminder`/`streak` geriye uyum için alınır.
 */
export function planReminders(a: {
  profileId: string;
  name: string;
  time: string;
  enabled: boolean;
  streakReminder: boolean;
  streak: number;
  todayComplete: boolean;
  now: number;
}): PlannedReminder[] {
  if (!a.enabled) return [];
  const [hour, minute] = a.time.split(':').map(Number);
  const todayWeekday = new Date(a.now).getDay() + 1;
  const out: PlannedReminder[] = [];
  for (let weekday = 1; weekday <= 7; weekday++) {
    if (a.todayComplete && weekday === todayWeekday) continue;
    out.push({
      id: `rem-${a.profileId}-w${weekday}`,
      weekday,
      hour,
      minute,
      title: `YDS — ${a.name}`,
      body: 'Bugünün 5 dakikası hazır.',
    });
  }
  return out;
}

// ── Gün içi aralıklı hatırlatıcılar ──────────────────────────────────────────

/** Tüm profillerin bekleyen bildirimleri için üst sınır (iOS 64; pay bırakılır). */
export const TOTAL_NOTIFICATION_BUDGET = 60;
export const profileBudget = (profiles: number) => Math.floor(TOTAL_NOTIFICATION_BUDGET / Math.max(1, profiles));

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
const toHHMM = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/** Başlangıç ile bitiş arası (bitiş dahil) her `everyMin` dakikada bir saat. */
export function intervalSlots(start: string, end: string, everyMin: number): string[] {
  const s = toMin(start);
  const e = toMin(end);
  if (e < s || everyMin <= 0) return [];
  const out: string[] = [];
  for (let t = s; t <= e; t += everyMin) out.push(toHHMM(t));
  return out;
}

export interface LearnedWord {
  /** entryRef: kelimede id, kalıp/bağlaçta tür:id */
  ref: string;
  lemma: string;
  tr: string;
  /** öğrenildiği çalışma günü */
  day: string;
}

export interface OneShotReminder {
  id: string;
  at: number;
  title: string;
  body: string;
  /** Dokununca açılacak ekran. */
  url: string;
}

export interface WeeklyReminder extends PlannedReminder {
  url: string;
}

/** Dönüşümlü kısa metinler (davetkâr; suçlayıcı ya da "hedef tamam" yok). */
function messages(info: { due: number; xpLeft: number; word: string | null }, isToday: boolean): { body: string; url: string }[] {
  const m: { body: string; url: string }[] = [];
  if (isToday && info.due > 0) m.push({ body: `5 dakikalık tekrar: ${info.due} kart seni bekliyor`, url: '/study' });
  if (isToday && info.xpLeft > 0) m.push({ body: `Serini koru, bugün ${info.xpLeft} XP kaldı`, url: '/today' });
  if (info.word) m.push({ body: `Günün kelimesi: ${info.word}. Bir bakmaya ne dersin?`, url: '/today' });
  m.push(
    { body: '10 kartlık kısa bir tur yapalım mı?', url: '/study' },
    { body: 'Kısa bir mini quiz: 3 dakikan yeter', url: '/quiz?source=mini' },
    { body: 'Bir YDS sorusu çöz, aklında kalsın', url: '/questions' },
    { body: 'Kahve molası = birkaç kart tekrarı', url: '/study' },
    { body: 'Yeni kelimeler hazır, birkaçına göz at', url: '/study' },
  );
  return m;
}

/**
 * Aralıklı mod planı. Yöntem (64 bekleyen bildirim sınırı nedeniyle):
 * - Seçili her gün için başlangıç saatinde haftalık tekrarlayan yedek bildirim: uygulama günlerce
 *   açılmasa da her gün en az bir hatırlatma gelir. Metni geneldir (hedef durumunu bilemez).
 * - Kalan bütçeyle önümüzdeki aralıklar (başlangıç saati hariç) tek seferlik planlanır;
 *   uygulama her açılışta ve hedef değişince yeniden planlar. Bugünün hedefi tamamsa bugünkü kalanlar atlanır.
 */
export function planIntervalReminders(a: {
  profileId: string;
  name: string;
  start: string;
  end: string;
  everyMin: number;
  /** expo hafta günü: 1 = Pazar … 7 = Cumartesi */
  days: number[];
  todayGoalMet: boolean;
  now: number;
  budget: number;
  info: {
    due: number;
    xpLeft: number;
    wordOfDay: (day: string) => string | null;
    /** Son günlerde öğrenilen kelimeler (en yeni önce): bildirimlerin asıl içeriği. */
    learned?: LearnedWord[];
  };
}): { oneShots: OneShotReminder[]; weekly: WeeklyReminder[] } {
  const slots = intervalSlots(a.start, a.end, a.everyMin);
  const title = `YDS — ${a.name}`;
  if (!slots.length || !a.days.length || a.budget <= 0) return { oneShots: [], weekly: [] };
  const [sh, sm] = slots[0].split(':').map(Number);
  const weekly: WeeklyReminder[] = [...a.days]
    .sort()
    .slice(0, a.budget)
    .map((weekday) => ({ id: `rem-${a.profileId}-w${weekday}`, weekday, hour: sh, minute: sm, title, body: 'Kısa bir tekrar için güzel bir an', url: '/today' }));
  const oneShots: OneShotReminder[] = [];
  let left = a.budget - weekly.length;
  const today = dayKey(a.now);
  let prev = '';
  for (let d = 0; d < 14 && left > 0; d++) {
    const key = addDays(today, d);
    const weekday = parseDayKey(key).getDay() + 1;
    if (!a.days.includes(weekday)) continue;
    if (d === 0 && a.todayGoalMet) continue;
    const msgs = messages({ due: a.info.due, xpLeft: a.info.xpLeft, word: a.info.wordOfDay(key) }, d === 0);
    // O güne göre "bugün/dün öğrendin": yalnızca o günden önce ya da o gün öğrenilenler.
    const words = (a.info.learned ?? []).filter((w) => w.day <= key && w.day >= addDays(key, -3));
    let wi = 0;
    let mi = 0;
    slots.slice(1).forEach((slot, i) => {
      if (left <= 0) return;
      const at = atTime(key, slot);
      if (at <= a.now) return;
      // Her üç bildirimin ikisi öğrenilen kelime (varsa), biri diğer davetler.
      if (words.length && i % 3 !== 2) {
        const w = words[wi++ % words.length];
        const when = w.day === key ? 'Bugün öğrendin' : w.day === addDays(key, -1) ? 'Dün öğrendin' : 'Hatırla';
        const body = `${when}: ${w.lemma} = ${w.tr}`.slice(0, 70);
        prev = body;
        oneShots.push({ id: `rem-${a.profileId}-i${key}-${slot.replace(':', '')}`, at, title, body, url: `/word/${encodeURIComponent(w.ref)}` });
        left--;
        return;
      }
      let msg = msgs[(mi + d * 3) % msgs.length];
      mi++;
      if (msg.body === prev) msg = msgs[(mi + d * 3) % msgs.length];
      prev = msg.body;
      oneShots.push({ id: `rem-${a.profileId}-i${key}-${slot.replace(':', '')}`, at, title, body: msg.body, url: msg.url });
      left--;
    });
  }
  return { oneShots, weekly };
}
