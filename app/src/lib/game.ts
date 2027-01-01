/**
 * Oyunlaştırma (design/README.md §7): XP, seviye, seri + dondurma, rozetler, günün kelimesi,
 * sınava giden yol. Hepsi profilin olay günlüğünden türetilir; ayrı tablo yok.
 * Sayılar tasarım belirteçlerinden (`game`) gelir.
 */
import { isBasic, isEnriched, SlimWord } from '../content/types';
import type { AppEvent } from '../db/types';
import { comboBonus, game, levelForXp } from '../theme/tokens';
import { addDays, dayKey, parseDayKey, studyDay } from './dates';
import { parseCardKey } from './queue';

export { levelForXp };

export { studyDay };

export interface XpLedger {
  total: number;
  byDay: Map<string, number>;
}

/** Tek olayın XP'si; `seen` aynı gün tekrarları ve günlük tek seferlik ödülleri izler. */
function xpFor(e: AppEvent, seen: { cards: Set<string>; cardDay: Set<string>; once: Set<string> }): number {
  const p = e.payload as { card?: string; rating?: number; extra?: boolean; correct?: boolean; combo?: number };
  const day = studyDay(e.ts);
  switch (e.type) {
    case 'card_review': {
      if (!p.card) return 0;
      const first = !seen.cards.has(p.card);
      seen.cards.add(p.card);
      const k = `${day}|${p.card}`;
      const repeatToday = seen.cardDay.has(k);
      seen.cardDay.add(k);
      if (p.extra || repeatToday) return 0;
      return first ? game.xp.newCard : game.xp.reviewCard;
    }
    case 'quiz_answer':
      return p.correct ? game.xp.quizCorrect + comboBonus(Number(p.combo ?? 0)) : 0;
    case 'question_answer': {
      // Soru başına 4 + kombo; aynı soru aynı gün ikinci kez doğru çözülürse XP yok.
      const q = (e.payload as { question?: string; source?: string }).question;
      // Gramer alıştırmaları tek tek değil, set bitince 30 XP verir.
      const src = (e.payload as { source?: string }).source;
      // Gramer setleri ve denemeler kendi ödülünü verir; tek tek cevaplar ayrıca XP vermez.
      if (!p.correct || !q || src === 'grammar' || src === 'mock') return 0;
      const k = `q|${day}|${q}`;
      if (seen.once.has(k)) return 0;
      seen.once.add(k);
      return game.xp.questionCorrect + comboBonus(Number(p.combo ?? 0));
    }
    case 'mock_finish':
      return game.xp.mockExamFinish + game.xp.mockExamPerCorrect * Number((e.payload as { correct?: number }).correct ?? 0);
    case 'quest_done':
    case 'chest_open':
    case 'weekly_done':
    case 'game_round':
      // Ödül olayları kendi XP'sini taşır (oyunlarda günlük tavan yazılırken uygulanır).
      return Math.max(0, Number((e.payload as { xp?: number }).xp ?? 0));
    case 'grammar_set': {
      const k = `g|${day}|${String((e.payload as { topic?: string }).topic)}`;
      if (seen.once.has(k)) return 0;
      seen.once.add(k);
      return game.xp.grammarExerciseSet;
    }
    case 'word_of_day':
    case 'day_complete': {
      const k = `${e.type}|${day}`;
      if (seen.once.has(k)) return 0;
      seen.once.add(k);
      return e.type === 'word_of_day' ? game.xp.wordOfDay : game.xp.dailyPlanComplete;
    }
    default:
      return 0;
  }
}

export function xpLedger(events: AppEvent[]): XpLedger {
  const seen = { cards: new Set<string>(), cardDay: new Set<string>(), once: new Set<string>() };
  const byDay = new Map<string, number>();
  let total = 0;
  const sorted = [...events].sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1));
  for (const e of sorted) {
    const xp = xpFor(e, seen);
    if (!xp) continue;
    total += xp;
    const d = studyDay(e.ts);
    byDay.set(d, (byDay.get(d) ?? 0) + xp);
  }
  return { total, byDay };
}

export interface StreakInfo {
  current: number;
  longest: number;
  /** Dondurma hakkıyla korunan günler (takvimde buz simgesi). */
  frozen: Set<string>;
  freezesLeft: number;
  qualified: Set<string>;
}

const isMonday = (key: string) => parseDayKey(key).getDay() === 1;

/**
 * Seri: gün ≥50 XP ile sayılır. Kaçırılan gün, varsa haftalık dondurma hakkıyla korunur
 * (her Pazartesi yenilenir, en fazla 1). Bugün henüz bitmediği için seriyi kırmaz.
 */
export function streakInfo(dayXp: Map<string, number>, today: string): StreakInfo {
  const min = game.streak.countsIfDailyXpAtLeast;
  const qualified = new Set([...dayXp].filter(([, xp]) => xp >= min).map(([d]) => d));
  const frozen = new Set<string>();
  let freezes = game.streak.freezePerWeek;
  let current = 0;
  let longest = 0;
  const first = [...qualified].sort()[0];
  if (first) {
    for (let d = first; d <= today; d = addDays(d, 1)) {
      if (isMonday(d)) freezes = game.streak.freezeMaxStored;
      if (qualified.has(d)) {
        current++;
      } else if (d === today) {
        // bugün henüz bitmedi
      } else if (current > 0 && freezes > 0) {
        freezes--;
        frozen.add(d);
      } else {
        current = 0;
      }
      longest = Math.max(longest, current);
    }
  }
  return { current, longest, frozen, freezesLeft: freezes, qualified };
}

/** Art arda ≥5 aktif günlü en uzun hafta dizisi (Pazartesi başlangıçlı haftalar). */
export function weeklyRun(qualified: Set<string>): number {
  const weeks = new Map<string, number>();
  for (const d of qualified) {
    const dt = parseDayKey(d);
    const monday = addDays(d, -((dt.getDay() + 6) % 7));
    weeks.set(monday, (weeks.get(monday) ?? 0) + 1);
  }
  const good = [...weeks].filter(([, c]) => c >= 5).map(([m]) => m).sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const m of good) {
    run = prev && addDays(prev, 7) === m ? run + 1 : 1;
    best = Math.max(best, run);
    prev = m;
  }
  return best;
}

export interface Badge {
  id: string;
  title: string;
  desc: string;
  icon: string;
  earned: boolean;
  progress: number;
  progressLabel: string;
}

/** Öğrenilmiş kelime: bir kartı en az bir kez İyi/Kolay geçmiş ya da "biliyorum" işaretli. */
export function learnedWords(events: AppEvent[]): Set<string> {
  const s = new Set<string>();
  for (const e of events) {
    const p = e.payload as { card?: string; rating?: number };
    if (!p.card) continue;
    if ((e.type === 'card_review' && (p.rating ?? 0) >= 3) || e.type === 'card_known') s.add(parseCardKey(p.card).id);
  }
  return s;
}

export function badges(a: {
  events: AppEvent[];
  words: SlimWord[];
  xp: number;
  longestStreak: number;
  weeklyRun: number;
  /** Soru id → soru tipi (konu ustası için). */
  questionTypes?: Record<string, string>;
}): Badge[] {
  const learned = learnedWords(a.events);
  const core = a.words.filter((w) => w.priority === 1 && isEnriched(w) && !isBasic(w));
  const coreLearned = core.filter((w) => learned.has(w.id)).length;
  let maxCombo = 0;
  let linkerCorrect = 0;
  let reviewed = false;
  const mocks = a.events.filter((e) => e.type === 'mock_finish').map((e) => Number(e.payload.score ?? 0));
  let wrongFixed = 0;
  const perType = new Map<string, { n: number; ok: number }>();
  for (const e of a.events) {
    if (e.type === 'question_answer') {
      const p = e.payload as { question?: string; correct?: boolean; source?: string };
      if (p.correct && p.source === 'wrongbook') wrongFixed++;
      const t = p.question ? a.questionTypes?.[p.question] : undefined;
      if (t) {
        const s = perType.get(t) ?? { n: 0, ok: 0 };
        s.n++;
        if (p.correct) s.ok++;
        perType.set(t, s);
      }
    }
    const p = e.payload as { combo?: number; correct?: boolean; mode?: string };
    if (e.type === 'card_review') reviewed = true;
    if (e.type === 'quiz_answer') {
      maxCombo = Math.max(maxCombo, Number(p.combo ?? 0));
      if (p.correct && String(p.mode ?? '').startsWith('linker')) linkerCorrect++;
    }
  }
  const mk = (id: string, title: string, desc: string, icon: string, value: number, target: number, label?: string): Badge => ({
    id,
    title,
    desc,
    icon,
    earned: target > 0 && value >= target,
    progress: target > 0 ? Math.min(1, value / target) : 0,
    progressLabel: label ?? `${Math.min(value, target)} / ${target}`,
  });
  return [
    mk('first_step', 'İlk adım', 'İlk kartı çevir', 'leaf', reviewed ? 1 : 0, 1),
    mk('words100', '100 kelime', '100 kelime öğren', 'library', learned.size, 100),
    mk('words500', '500 kelime', '500 kelime öğren', 'trophy', learned.size, 500),
    mk('core_done', 'Çekirdek tamam', 'Tüm çekirdek kelimeleri öğren', 'ribbon', coreLearned, core.length),
    mk('streak7', '7 günlük seri', '7 gün üst üste', 'flame', a.longestStreak, 7),
    mk('streak30', '30 günlük seri', '30 gün üst üste', 'bonfire', a.longestStreak, 30),
    mk('rhythm', 'Ritim', '4 hafta, her hafta 5 gün', 'calendar', a.weeklyRun, 4),
    mk('combo10', 'Kombo x10', 'Quizde art arda 10 doğru', 'flash', maxCombo, 10),
    // En iyi tip: ≥20 soruda doğruluk; ilerleme = min(soru/20, doğruluk/%80).
    (() => {
      let best = 0;
      let label = '0 / 20 soru';
      for (const [, s] of perType) {
        const acc = s.ok / s.n;
        const prog = Math.min(1, s.n / 20) * Math.min(1, acc / 0.8);
        if (prog > best) {
          best = prog;
          label = `${Math.min(s.n, 20)} / 20 soru · %${Math.round(acc * 100)}`;
        }
      }
      return { ...mk('topic_master', 'Konu ustası', 'Bir soru tipinde ≥20 soruda %80', 'locate', best >= 1 ? 1 : 0, 1, label), progress: best };
    })(),
    mk('weekly_champion', 'Haftanın şampiyonu', 'Bir haftalık meydan okumayı bitir', 'trophy', a.events.filter((e) => e.type === 'weekly_done').length, 1),
    mk('first_mock', 'İlk deneme', 'Bir deneme sınavını bitir', 'flag', mocks.length, 1),
    mk('threshold', 'Baraj', 'Denemede puan tahmini ≥50', 'podium', Math.max(0, ...mocks), 50, `en iyi: ${Math.max(0, ...mocks)}`),
    mk('wrong_hunter', 'Yanlış avcısı', 'Yanlışlar defterinden 50 doğru', 'medkit', wrongFixed, 50),
    mk('linker_master', 'Bağlaç ustası', 'Bağlaç quizlerinde 100 doğru', 'git-merge', linkerCorrect, 100),
    mk('level10', 'Seviye 10', '4500 XP topla', 'star', a.xp, 4500),
  ];
}

/** FNV-1a 32 bit — günlük deterministik seçim için. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Günün kelimesi: kartlarda olmayan çekirdek kelimelerden, gün + profil tohumuyla (§7.8). */
export function wordOfDay(words: SlimWord[], inCards: Set<string>, profileId: string, day: string): SlimWord | null {
  const pool = words.filter((w) => w.priority === 1 && isEnriched(w) && !isBasic(w) && !inCards.has(w.id));
  if (!pool.length) return null;
  return pool[hash(`${profileId}|${day}`) % pool.length];
}

const MOCK_DATES = ['01-31', '02-28', '03-15'];

/** Sınava giden yol: profil başlangıcından sınava kadar haftalar (§7.7). */
export function examRoad(a: { startDay: string; today: string; examDate: string; coreTotal: number; dailyNew: number }) {
  const days = (from: string, to: string) => Math.round((parseDayKey(to).getTime() - parseDayKey(from).getTime()) / 86_400_000);
  const weeks = Math.max(1, Math.ceil(days(a.startDay, a.examDate) / 7));
  const weekOf = (d: string) => Math.floor(days(a.startDay, d) / 7) + 1;
  const current = Math.min(weeks, Math.max(1, weekOf(a.today)));
  const milestones = new Set<number>();
  for (let k = 4; k <= weeks; k += 4) milestones.add(k);
  const examYear = a.examDate.slice(0, 4);
  for (const md of MOCK_DATES) {
    const k = weekOf(`${examYear}-${md}`);
    if (k >= 1 && k <= weeks) milestones.add(k);
  }
  const target = Math.min(a.coreTotal, current * 7 * a.dailyNew);
  return { weeks, current, milestones, goalText: `Hafta ${current}: ${target} çekirdek kelime` };
}
