import type { SlimWord } from '../content/types';
import { ProfileStore } from '../db/profileStore';
import { Registry } from '../db/registry';
import { AppEvent, DbFactory, DEFAULT_SETTINGS, Hasher, ProfileMeta, Settings } from '../db/types';
import { applyBackup, BackupV1, buildBackup } from '../lib/backup';
import { addDays, dayKey, daysUntil, parseDayKey, studyDay } from '../lib/dates';
import { buildQueue, cardKey, Dir, EntryKind, parseCardKey, Queue } from '../lib/queue';
import { applyEvent, emptyReplay, isLearned, Rating, replay, ReplayState } from '../lib/srs';
import {
  Badge,
  badges,
  examRoad,
  levelForXp,
  streakInfo,
  StreakInfo,
  weeklyRun,
  wordOfDay,
  xpLedger,
} from '../lib/game';
import type { SlimWord as Word } from '../content/types';
import type { Methods, QuestionBank, QuestionType, Question, StudyPlan } from '../content/methodsSchema';
import { bandPools, effectiveWeek, PlacementRecord, placementProgress, PlacementResult, type Band } from '../lib/placement';
import { dailySet, DAILY_SET_SIZE, isExamLocked, planWeek } from '../lib/questions';
import { scoreMock, unlockedExams } from '../lib/mock';
import { aliasMap, remapEvents } from '../lib/aliases';
import { GameResult, gamePool, gameRecords, gameXp, gameXpToday, struggledWords } from '../lib/games';
import { examRoad as progressRoad, personalRecords, progressRings, Records, Road, WeeklyReport, weeklyReport } from '../lib/progress';

export interface ProgressView {
  road: Road;
  rings: ReturnType<typeof progressRings>;
  weekly: WeeklyReport;
  records: Records;
}
import { fillLine, MotivationLine, MotivationTrigger, pickLine, pickTrigger, rememberSeen } from '../lib/motivation';
import { ActivityCounts, chestXp, dailyCounts, dailyQuests, QUEST_XP, questProgress, WEEKLY_XP, weeklyChallenge, weeklyProgress } from '../lib/quests';

const REWARD_EVENTS = new Set<string>(['quest_done', 'chest_open', 'weekly_done', 'day_complete']);

const EMPTY_CONTENT: { bank: QuestionBank; methods: Methods } = {
  bank: { questions: [], passages: [] },
  methods: { strategies: [], tactics: [], plan: { exam_date: '', plan_start: '', default_new_words_per_day: 20, notes_tr: '', weeks: [] } },
};

export const MINI_QUIZ_SIZE = 10;
export const MINI_QUIZ_MIN_LEARNED = 4;
const WEEK = 7 * 86_400_000;

export interface TodaySummary {
  daysLeft: number;
  streak: number;
  due: number;
  fresh: number;
  newDone: number;
  doneToday: number;
  learned: number;
  miniQuizAvailable: boolean;
  miniQuizDone: boolean;
  complete: boolean;
  progress: number;
  backupDue: boolean;
  /** Plan görevleri: tekrar, yeni, mini quiz (mevcutsa). Soru seti/gramer Aşama 2'de eklenir. */
  planDone: number;
  planTotal: number;
  /** Günün soru seti (gün boyunca sabit) ve bugün çözülen sayısı. */
  daily: { type: QuestionType | null; questions: Question[]; answered: number; done: boolean };
  /** Haftanın gramer konusu (study-plan.json) ve bu hafta seti bitirildi mi. */
  grammar: { topic: string | null; done: boolean };
}

export interface GameSummary {
  xp: number;
  todayXp: number;
  /** Çalışma günü → XP (haftalık grafik için). */
  xpByDay: Map<string, number>;
  dailyGoal: number;
  level: { level: number; into: number; needed: number; fraction: number };
  streak: StreakInfo;
  badges: Badge[];
  wordOfDay: Word | null;
  wordOfDaySeen: boolean;
  road: ReturnType<typeof examRoad>;
  /** Bugünkü quiz doğru oranı (0–1) ya da null. */
  accuracyToday: number | null;
}

/**
 * Uygulama durumunun tek sahibi (React'tan bağımsız, test edilebilir).
 * Aynı anda yalnızca bir profil açıktır; profil değişince tüm bellek içi durum yeniden kurulur.
 */
export class AppController {
  profiles: ProfileMeta[] = [];
  profile: ProfileMeta | null = null;
  settings: Settings = { ...DEFAULT_SETTINGS };
  state: ReplayState = emptyReplay();
  events: AppEvent[] = [];
  version = 0;
  /** Gün tamamlandı kutlaması gösterilmeyi bekliyor (§7.6). */
  pendingCelebration = false;
  /** Son açık profilin tema tercihi: profil seçim ekranı bununla açılır (§3 tema seçici). */
  lastThemePref: Settings['theme'] = DEFAULT_SETTINGS.theme;
  private gameCache: { v: number; day: string; g: GameSummary } | null = null;
  private store: ProfileStore | null = null;
  private listeners = new Set<() => void>();

  private constructor(
    private factory: DbFactory,
    public registry: Registry,
    public words: SlimWord[],
    public content: { bank: QuestionBank; methods: Methods; lexicon?: Word[]; motivation?: MotivationLine[] },
  ) {
    this.entries = [...words, ...(content.lexicon ?? [])];
    this.aliases = aliasMap(words);
  }
  /** Eski kelime id → yeni id (içerikteki `aliases`). */
  private aliases: Map<string, string>;
  /** Kart kuyruğundaki tüm kayıtlar: kelimeler + kalıplar + bağlaçlar. */
  entries: Word[];

  static async init(
    factory: DbFactory,
    hasher: Hasher,
    words: SlimWord[],
    content: { bank: QuestionBank; methods: Methods; lexicon?: Word[]; motivation?: MotivationLine[] } = EMPTY_CONTENT,
  ): Promise<AppController> {
    const c = new AppController(factory, await Registry.open(factory, hasher), words, content);
    c.profiles = await c.registry.list();
    const t = await c.registry.getMeta('theme');
    if (t === 'dark' || t === 'light' || t === 'system') c.lastThemePref = t;
    return c;
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getVersion = () => this.version;
  private emit() {
    this.version++;
    for (const l of this.listeners) l();
  }

  get deviceId() {
    return this.registry.deviceId;
  }

  async refreshProfiles() {
    this.profiles = await this.registry.list();
    if (this.profile) this.profile = this.profiles.find((p) => p.id === this.profile!.id) ?? null;
    this.emit();
  }

  async openProfile(id: string): Promise<void> {
    await this.closeProfile(false);
    this.store = await ProfileStore.open(this.factory, id, this.registry.deviceId);
    await this.registry.touch(id);
    this.profiles = await this.registry.list();
    this.profile = this.profiles.find((p) => p.id === id) ?? null;
    await this.reload();
  }

  /** Olay günlüğünü ve ayarları depodan yeniden okur (ör. yedek içe aktarma sonrası). */
  async reload(): Promise<void> {
    if (!this.store) return;
    this.events = remapEvents(await this.store.events(), this.aliases);
    this.settings = await this.store.getSettings();
    this.state = replay(this.events);
    await this.rememberTheme();
    this.emit();
  }

  private async rememberTheme() {
    this.lastThemePref = this.settings.theme;
    await this.registry.setMeta('theme', this.settings.theme);
  }

  async closeProfile(emit = true): Promise<void> {
    if (this.store) await this.store.close();
    this.store = null;
    this.profile = null;
    this.pendingCelebration = false;
    this.gameCache = null;
    this.settings = { ...DEFAULT_SETTINGS };
    this.state = emptyReplay();
    this.events = [];
    if (emit) this.emit();
  }

  async createProfile(input: {
    name: string;
    pin?: string | null;
    examDate: string;
    dailyNew: number;
  }): Promise<ProfileMeta> {
    const meta = await this.registry.create({ name: input.name, pin: input.pin });
    await this.openProfile(meta.id);
    await this.updateSetting('examDate', input.examDate);
    await this.updateSetting('dailyNew', input.dailyNew);
    return meta;
  }

  async deleteProfile(id: string): Promise<void> {
    if (this.profile?.id === id) await this.closeProfile(false);
    await this.registry.remove(id);
    this.profiles = await this.registry.list();
    this.emit();
  }

  private requireStore(): ProfileStore {
    if (!this.store) throw new Error('Açık profil yok');
    return this.store;
  }

  private async log(type: AppEvent['type'], payload: Record<string, unknown>, now = Date.now()) {
    const e = await this.requireStore().append(type, payload, now);
    this.events.push(e);
    applyEvent(this.state, e);
    this.emit();
    if (!REWARD_EVENTS.has(type)) await this.checkRewards(now);
    if (type !== 'day_complete') await this.checkDayComplete(now);
    return e;
  }

  private countsCache: { v: number; m: Map<string, ActivityCounts> } | null = null;
  /** Gün → etkinlik sayımları (görevler, haftalık meydan okuma, karne). */
  activityCounts(): Map<string, ActivityCounts> {
    if (this.countsCache?.v !== this.version) this.countsCache = { v: this.version, m: dailyCounts(this.events) };
    return this.countsCache.m;
  }

  /** Günün görevleri, sandık ve haftalık meydan okuma (H18 §7.3). */
  quests(now = Date.now()) {
    const day = studyDay(now);
    const pid = this.profile?.id ?? '';
    const counts = this.activityCounts();
    const g = this.game(now);
    const qs = questProgress(
      dailyQuests({ profileId: pid, day, dailyNew: this.settings.dailyNew, counts, grammarAvailable: this.content.methods.plan.weeks.length > 0 }),
      counts.get(day),
      g.todayXp,
      this.settings.dailyXpGoal,
    );
    const dayEvents = (t: AppEvent['type']) => this.events.filter((e) => e.type === t && e.payload.day === day);
    const chestEvent = dayEvents('chest_open')[0];
    const ch = weeklyChallenge(pid, day, this.settings.dailyNew);
    const wp = weeklyProgress(ch, counts, g.xpByDay, this.settings.dailyXpGoal);
    return {
      day,
      quests: qs.map((q) => ({ ...q, rewarded: dayEvents('quest_done').some((e) => e.payload.quest === q.kind) })),
      chest: { ready: qs.every((q) => q.done), opened: !!chestEvent, xp: chestEvent ? Number(chestEvent.payload.xp) : chestXp(pid, day) },
      weekly: { ...ch, ...wp, rewarded: this.events.some((e) => e.type === 'weekly_done' && e.payload.week === ch.week), xp: WEEKLY_XP },
    };
  }

  /** Biten görev (+10 XP) ve haftalık meydan okuma (+150 XP) için ödül olayları; idempotent. */
  private async checkRewards(now: number) {
    if (!this.profile) return;
    for (let pass = 0; pass < 2; pass++) {
      const q = this.quests(now);
      let wrote = false;
      for (const x of q.quests) {
        if (x.done && !x.rewarded) {
          await this.logReward('quest_done', { day: q.day, quest: x.kind, xp: QUEST_XP }, now);
          wrote = true;
        }
      }
      if (q.weekly.done && !q.weekly.rewarded) {
        await this.logReward('weekly_done', { week: q.weekly.week, challenge: q.weekly.kind, xp: WEEKLY_XP }, now);
        wrote = true;
      }
      // Görev XP'si günlük hedefi tamamlayabilir → bir tur daha.
      if (!wrote) break;
    }
  }

  private async logReward(type: AppEvent['type'], payload: Record<string, unknown>, now: number) {
    const e = await this.requireStore().append(type, payload, now);
    this.events.push(e);
    this.emit();
    return e;
  }

  /** Üç görev de bitince sandık bir kez açılır (20–50 XP). Açılan XP'yi döndürür; açılamazsa null. */
  async openChest(now = Date.now()): Promise<number | null> {
    const q = this.quests(now);
    if (!q.chest.ready || q.chest.opened) return null;
    await this.logReward('chest_open', { day: q.day, xp: q.chest.xp }, now);
    await this.checkRewards(now);
    await this.checkDayComplete(now);
    return q.chest.xp;
  }

  /** Mini oyun sonucu: XP günlük tavana kadar; `game_round` olayı. FSRS'ye dokunmaz. */
  async recordGame(r: GameResult, now = Date.now()): Promise<{ xp: number; record: boolean }> {
    const day = studyDay(now);
    const prev = gameRecords(this.events)[r.game];
    const xp = gameXp(r, gameXpToday(this.events, day));
    await this.log('game_round', { ...r, xp }, now);
    return { xp, record: prev === undefined ? r.score > 0 : r.score > prev };
  }

  /** Oyun havuzu: öğrenilen + zorlanılan kelimeler, yetmezse seviye bandındaki öncelik-1. */
  gamePool(now = Date.now()) {
    const lapsed = new Set<string>();
    for (const [k, st] of this.state.cards) {
      const p = parseCardKey(k);
      if (p.kind === 'word' && st.card.lapses >= 1) lapsed.add(p.id);
    }
    const band = this.placement()?.level ?? null;
    return gamePool({ words: this.words, learned: this.learnedWordIds(), lapsed, struggled: struggledWords(this.events, studyDay(now)), band: band === 'A1' ? 'A2' : band });
  }

  /** "Kelimeyi sesli dinle" görevi: kelime başına günde bir kez sayılır. */
  async noteListen(ref: string, now = Date.now()) {
    if (!this.profile) return;
    const day = studyDay(now);
    if (this.events.some((e) => e.type === 'word_listen' && e.payload.word === ref && studyDay(e.ts) === day)) return;
    await this.log('word_listen', { word: ref }, now);
  }

  /** Plan tamamlanınca günde bir kez `day_complete` olayı (+50 XP) ve kutlama bayrağı. */
  private async checkDayComplete(now: number) {
    const day = studyDay(now);
    if (this.events.some((e) => e.type === 'day_complete' && studyDay(e.ts) === day)) return;
    if (!this.today(now).complete) return;
    this.pendingCelebration = true;
    await this.log('day_complete', { day }, now);
  }

  rate(key: string, rating: Rating, now = Date.now(), extra = false) {
    return this.log('card_review', extra ? { card: key, rating, extra: true } : { card: key, rating }, now);
  }

  async viewWordOfDay(wordId: string, now = Date.now()) {
    const day = studyDay(now);
    if (this.events.some((e) => e.type === 'word_of_day' && studyDay(e.ts) === day)) return;
    await this.log('word_of_day', { word: wordId }, now);
  }

  async markKnown(id: string, kind: EntryKind = 'word') {
    for (const d of ['en_tr', 'tr_en'] as Dir[]) await this.log('card_known', { card: cardKey(id, d, kind) });
  }

  /** `ref`: kelimede id, kalıp/bağlaçta `tür:id` (bkz. entryRef). */
  setInCards(ref: string, add: boolean) {
    return this.log(add ? 'card_added' : 'card_removed', { word: ref });
  }

  /**
   * Son günlerde öğrenilen (ilk kez İyi/Kolay ya da "biliyorum") kayıtlar, en yeni önce.
   * Gün içi bildirimlerin asıl içeriği.
   */
  recentLearned(days = 3, now = Date.now()): { ref: string; lemma: string; tr: string; day: string }[] {
    const from = addDays(studyDay(now), -days);
    const first = new Map<string, number>();
    for (const e of this.events) {
      const p = e.payload as { card?: string; rating?: number };
      if (!p.card || !((e.type === 'card_review' && (p.rating ?? 0) >= 3) || e.type === 'card_known')) continue;
      const { kind, id } = parseCardKey(p.card);
      const ref = kind === 'word' ? id : `${kind}:${id}`;
      if (!first.has(ref) || first.get(ref)! > e.ts) first.set(ref, e.ts);
    }
    const byRef = new Map(this.entries.map((w) => [w.kind && w.kind !== 'word' ? `${w.kind}:${w.id}` : w.id, w]));
    return [...first]
      .filter(([, ts]) => studyDay(ts) >= from)
      .sort((a, b) => b[1] - a[1])
      .map(([ref, ts]) => ({ ref, ts, w: byRef.get(ref) }))
      .filter((x) => x.w && x.w.tr.length)
      .map((x) => ({ ref: x.ref, lemma: x.w!.lemma, tr: x.w!.tr[0], day: studyDay(x.ts) }));
  }

  /** Denemesi bitirilen (pratik havuzuna açılan) sınavlar. */
  unlocked(): Set<string> {
    return unlockedExams(this.events);
  }

  /** Deneme: cevap (son seçim geçerli; boş = seçimi kaldır) ve geçen süre kaydı. */
  /** Pratikte gizli (denemeye ayrılmış, çözülmemiş) sınav mı. */
  isExamLocked(exam: string): boolean {
    return isExamLocked(exam, this.settings.reservedExams, this.unlocked());
  }

  mockAnswer(exam: string, question: string, choice: string | null, elapsedMs: number) {
    return this.log('mock_answer', { exam, question, choice, elapsedMs });
  }

  mockPause(exam: string, elapsedMs: number) {
    return this.log('mock_pause', { exam, elapsedMs });
  }

  /**
   * Denemeyi bitirir: cevaplar soru cevabı olarak da yazılır (yanlışlar defteri, istatistik),
   * sonra sonuç (`mock_finish`: 100 + 2/doğru XP). Sınav artık pratik havuzunda.
   */
  async finishMock(exam: string, questions: Question[], answers: Map<string, string>) {
    const r = scoreMock(questions, answers);
    for (const q of questions) {
      const a = answers.get(q.id);
      if (a) await this.log('question_answer', { question: q.id, choice: a, correct: a === q.answer, source: 'mock' });
    }
    await this.log('mock_finish', { exam, ...r });
    return r;
  }

  /** Gramer alıştırma seti bitti (+30 XP, konu başına günde bir). */
  finishGrammarSet(topic: string, correct?: number, total?: number) {
    return this.log('grammar_set', total ? { topic, correct: correct ?? 0, total } : { topic });
  }

  /** Soru cevabı (özgün ya da gerçek soru). `combo`: oturumdaki art arda doğru sayısı. */
  answerQuestion(questionId: string, choice: string, correct: boolean, source: 'practice' | 'wrongbook' | 'daily' | 'grammar' | 'exam', combo = 0) {
    return this.log('question_answer', { question: questionId, choice, correct, source, combo });
  }

  /** Günün soru seti: bugünden önceki cevaplarla seçilir ki gün içinde değişmesin. */
  dailyQuestions(now = Date.now()) {
    const day = studyDay(now);
    const before = this.events.filter((e) => studyDay(e.ts) < day);
    return dailySet({ bank: this.content.bank, plan: this.studyPlan(), examDate: this.settings.examDate, day, events: before, n: DAILY_SET_SIZE, unlocked: unlockedExams(before), reserved: this.settings.reservedExams });
  }

  /** `combo`: bu cevap dahil oturumdaki art arda doğru sayısı (yanlışta 0). */
  answerQuiz(wordId: string, mode: string, correct: boolean, source: 'mini' | 'free', combo = 0) {
    return this.log('quiz_answer', { word: wordId, mode, correct, source, combo });
  }

  async updateSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
    await this.requireStore().setSetting(key, value);
    this.settings = { ...this.settings, [key]: value };
    if (key === 'theme') await this.rememberTheme();
    this.emit();
  }

  queue(now = Date.now()): Queue {
    // Hafif gün: günlük yeni kart hedefi yarıya iner (§7.2).
    const s = this.settings.lightDay ? { ...this.settings, dailyNew: Math.ceil(this.settings.dailyNew / 2) } : this.settings;
    return buildQueue({ words: this.entries, state: this.state, settings: s, now });
  }

  /** Son seviye testi sonucu (olay günlüğünden). */
  placement(): (PlacementResult & { ts: number }) | null {
    for (let i = this.events.length - 1; i >= 0; i--) {
      const e = this.events[i];
      if (e.type === 'placement_result') return { ...(e.payload as unknown as PlacementResult), ts: e.ts };
    }
    return null;
  }

  /** Geçerli çalışma planı: kişisel plan açıksa haftaların odak/gramer konusu plandan. */
  studyPlan(): StudyPlan {
    const base = this.content.methods.plan;
    const p = this.settings.personalPlan ? this.placement() : null;
    if (!p?.plan) return base;
    return { ...base, weeks: base.weeks.map((w) => effectiveWeek(w, p.plan)) };
  }

  /** Varsayılan plandaki bugünkü hafta numarası (kişisel planın başlangıcı). */
  currentWeekNumber(now = Date.now()): number {
    return planWeek(this.content.methods.plan, this.settings.examDate, studyDay(now))?.week ?? 1;
  }

  /** Henüz öğrenilmemiş çekirdek (öncelik 1) kelime sayısı. */
  coreRemaining(): number {
    const learned = this.learnedWordIds();
    return this.words.filter((w) => w.priority === 1 && w.tr.length && !w.tags.includes('basic') && !learned.has(w.id)).length;
  }

  /** Tüm seviye testleri (eskiden yeniye). */
  placements(): PlacementRecord[] {
    return this.events
      .filter((e) => e.type === 'placement_result')
      .map((e) => ({ ...(e.payload as unknown as PlacementResult), ts: e.ts, day: studyDay(e.ts) }));
  }

  placementProgress(now = Date.now()) {
    return placementProgress(this.placements(), studyDay(now), this.settings.examDate);
  }

  /** Sonucu kaydeder; kişisel plan zaten açıksa günlük yeni kart da yeni plana güncellenir. */
  async savePlacement(r: PlacementResult) {
    const e = await this.log('placement_result', r as unknown as Record<string, unknown>);
    if (this.settings.personalPlan) await this.updateSetting('dailyNew', r.plan.dailyNew);
    return e;
  }

  /** Planı uygula: günlük yeni kart plandan, kişisel plan açık. */
  async applyPlan(r: PlacementResult) {
    await this.updateSetting('dailyNew', r.plan.dailyNew);
    await this.updateSetting('personalPlan', true);
  }

  /** Emin olunan bantlardaki (henüz kartı olmayan) kelimeler için toplu "biliyorum". Eklenen kelime sayısı. */
  async markBandsKnown(bands: string[]): Promise<number> {
    const pools = bandPools(this.words);
    const ids = bands.flatMap((b) => pools[b as Band] ?? []).map((w) => w.id).filter((id) => !this.state.cards.has(cardKey(id, 'en_tr', 'word')));
    if (!ids.length) return 0;
    const evs = await this.requireStore().appendMany(ids.flatMap((id) => (['en_tr', 'tr_en'] as Dir[]).map((d) => ({ type: 'card_known' as const, payload: { card: cardKey(id, d, 'word') } }))));
    for (const e of evs) {
      this.events.push(e);
      applyEvent(this.state, e);
    }
    this.emit();
    return ids.length;
  }

  learnedWordIds(): Set<string> {
    const ids = new Set<string>();
    for (const [k, s] of this.state.cards) {
      const p = parseCardKey(k);
      if (p.kind === 'word' && isLearned(s)) ids.add(p.id);
    }
    return ids;
  }

  today(now = Date.now()): TodaySummary {
    const q = this.queue(now);
    const today = studyDay(now);
    const reviewedToday = new Set<string>();
    let miniAnswers = 0;
    let dailyAnswers = 0;
    for (const e of this.events) {
      if (studyDay(e.ts) !== today) continue;
      if (e.type === 'question_answer' && e.payload.source === 'daily') dailyAnswers++;
      if (e.type === 'card_review') reviewedToday.add(String(e.payload.card));
      if (e.type === 'quiz_answer' && e.payload.source === 'mini') miniAnswers++;
    }
    const learned = this.learnedWordIds().size;
    const miniQuizAvailable = learned >= MINI_QUIZ_MIN_LEARNED;
    const miniQuizDone = miniAnswers >= Math.min(MINI_QUIZ_SIZE, learned);
    const remaining = q.due.length + q.fresh.length + (miniQuizAvailable && !miniQuizDone ? 1 : 0);
    const done = reviewedToday.size + (miniQuizAvailable && miniQuizDone ? 1 : 0);
    const ds = this.dailyQuestions(now);
    const week = planWeek(this.studyPlan(), this.settings.examDate, today);
    const gTopic = week?.grammar_topic_ids[0] ?? null;
    const weekStart = addDays(today, -((parseDayKey(today).getDay() + 6) % 7));
    const gDone = !!gTopic && this.events.some((e) => e.type === 'grammar_set' && e.payload.topic === gTopic && studyDay(e.ts) >= weekStart);
    const dailyDone = ds.questions.length > 0 && dailyAnswers >= ds.questions.length;
    const tasks = [
      q.due.length === 0,
      q.fresh.length === 0,
      ...(miniQuizAvailable ? [miniQuizDone] : []),
      ...(ds.questions.length ? [dailyDone] : []),
      ...(gTopic ? [gDone] : []),
    ];
    const active = reviewedToday.size + miniAnswers + dailyAnswers > 0;
    const planDone = active ? tasks.filter(Boolean).length : 0;
    const last = this.settings.lastBackupAt ?? this.profile?.createdAt ?? now;
    return {
      daysLeft: daysUntil(this.settings.examDate, now),
      streak: this.game(now).streak.current,
      due: q.due.length,
      fresh: q.fresh.length,
      newDone: q.newDoneToday,
      doneToday: reviewedToday.size,
      learned,
      miniQuizAvailable,
      miniQuizDone,
      // Hiç çalışılmamış gün tamamlanmış sayılmaz (bedava bonus yok).
      // Gün tamamı = plandaki tüm görevler (planTotal ile aynı küme) + bugün en az bir çalışma.
      complete: tasks.every(Boolean) && active,
      progress: done + remaining === 0 ? 0 : done / (done + remaining),
      backupDue: now - last > WEEK,
      planDone,
      planTotal: tasks.length,
      daily: { type: ds.type, questions: ds.questions, answered: dailyAnswers, done: dailyDone },
      grammar: { topic: gTopic, done: gDone },
    };
  }

  /** Gelişim ekranı (H18 §7.5): yol, dört halka, haftalık karne, rekorlar. */
  progress(now = Date.now()): ProgressView {
    const day = studyDay(now);
    if (this.progressCache?.v === this.version && this.progressCache.day === day) return this.progressCache.p;
    const g = this.game(now);
    const types = this.questionTypes() as Record<string, QuestionType>;
    const coreTotal = this.words.filter((w) => w.priority === 1 && w.tr.length && !w.tags.includes('basic')).length;
    const mockDays: string[] = [];
    const examYear = this.settings.examDate.slice(0, 4);
    for (const md of ['01-31', '02-28', '03-15']) mockDays.push(`${examYear}-${md}`);
    for (const e of this.events) if (e.type === 'mock_finish') mockDays.push(studyDay(e.ts));
    const p: ProgressView = {
      road: progressRoad({ examDate: this.settings.examDate, today: day, weeks: this.content.methods.plan.weeks.length || 17, placementDays: this.placements().map((x) => x.day), mockDays }),
      rings: progressRings({ learned: this.learnedWordIds().size, coreTotal, events: this.events, typeOf: (id) => types[id] }),
      weekly: weeklyReport(this.events, g.xpByDay, day),
      records: personalRecords(this.events, g.xpByDay, g.streak.longest),
    };
    this.progressCache = { v: this.version, day, p };
    return p;
  }
  private progressCache: { v: number; day: string; p: ProgressView } | null = null;

  /**
   * Motivasyon cümlesi (H18 §7.2). `trigger` verilmezse bağlamdan seçilir (ana sayfa); olay anlarında
   * (level_up, quest_done, chest…) açıkça verilir. Gösterilen cümle `noteMotivation` ile kaydedilir.
   */
  motivation(trigger?: MotivationTrigger, vars: { n?: number } = {}, now = Date.now()): (MotivationLine & { trigger: MotivationTrigger }) | null {
    const lines = this.content.motivation ?? [];
    if (!lines.length || !this.profile) return null;
    const day = studyDay(now);
    const g = this.game(now);
    const examDays = daysUntil(this.settings.examDate, now);
    let lastActive: string | null = null;
    for (const d of g.xpByDay.keys()) if (d < day && (!lastActive || d > lastActive)) lastActive = d;
    const since = lastActive ? Math.round((parseDayKey(day).getTime() - parseDayKey(lastActive).getTime()) / 86_400_000) : null;
    const t =
      trigger ??
      pickTrigger({ hour: new Date(now).getHours(), examDays, daysSinceActive: since, streak: g.streak.current, streakSaved: g.streak.frozen.has(addDays(day, -1)), xpToday: g.todayXp, goalDone: g.todayXp >= this.settings.dailyXpGoal });
    const line = pickLine({ lines, trigger: t, profileId: this.profile.id, day, seen: this.settings.motivationSeen });
    if (!line) return null;
    const n = vars.n ?? (t.startsWith('streak') ? g.streak.current : t.startsWith('comeback') ? (since ?? 0) : undefined);
    return { ...line, trigger: t, text: fillLine(line.text, { n, days: examDays, name: this.profile.name }) };
  }

  /** Gösterilen motivasyon cümlesini kaydeder (7 gün tekrar yok). */
  async noteMotivation(id: string, now = Date.now()) {
    const next = rememberSeen(this.settings.motivationSeen, id, studyDay(now));
    if (next !== this.settings.motivationSeen) await this.updateSetting('motivationSeen', next);
  }

  private qTypes: Record<string, string> | null = null;
  private questionTypes() {
    if (!this.qTypes) this.qTypes = Object.fromEntries(this.content.bank.questions.map((q) => [q.id, q.type]));
    return this.qTypes;
  }

  /** XP, seviye, seri, rozetler, günün kelimesi, sınava giden yol (olay günlüğünden). */
  game(now = Date.now()): GameSummary {
    const day = studyDay(now);
    if (this.gameCache && this.gameCache.v === this.version && this.gameCache.day === day) return this.gameCache.g;
    const ledger = xpLedger(this.events);
    const streak = streakInfo(ledger.byDay, day);
    const inCards = new Set([...this.state.cards.keys()].map((k) => parseCardKey(k).id));
    for (const w of this.state.added) inCards.add(w);
    const wod = this.profile ? wordOfDay(this.words, inCards, this.profile.id, day) : null;
    let ok = 0;
    let all = 0;
    for (const e of this.events) {
      const answer = e.type === 'quiz_answer' || (e.type === 'question_answer' && e.payload.source !== 'mock');
      if (!answer || studyDay(e.ts) !== day) continue;
      all++;
      if (e.payload.correct) ok++;
    }
    const coreTotal = this.words.filter((w) => w.priority === 1 && w.tr.length && !w.tags.includes('basic')).length;
    const g: GameSummary = {
      xp: ledger.total,
      todayXp: ledger.byDay.get(day) ?? 0,
      xpByDay: ledger.byDay,
      dailyGoal: this.settings.dailyXpGoal,
      level: levelForXp(ledger.total),
      streak,
      badges: badges({
        events: this.events,
        words: this.words,
        xp: ledger.total,
        longestStreak: streak.longest,
        weeklyRun: weeklyRun(streak.qualified),
        questionTypes: this.questionTypes(),
      }),
      wordOfDay: wod,
      wordOfDaySeen: this.events.some((e) => e.type === 'word_of_day' && studyDay(e.ts) === day),
      road: examRoad({
        startDay: dayKey(this.profile?.createdAt ?? now),
        today: dayKey(now),
        examDate: this.settings.examDate,
        coreTotal,
        dailyNew: this.settings.dailyNew,
      }),
      accuracyToday: all ? ok / all : null,
    };
    this.gameCache = { v: this.version, day, g };
    return g;
  }

  async exportBackup(now = Date.now()): Promise<BackupV1> {
    const s = this.requireStore();
    const b = buildBackup({ name: this.profile?.name ?? '' }, await s.settingRows(), this.events, this.deviceId, now);
    return b;
  }

  async markBackedUp(now = Date.now()) {
    await this.updateSetting('lastBackupAt', now);
  }

  async importBackup(b: BackupV1, mode: 'merge' | 'replace') {
    const r = await applyBackup(this.requireStore(), b, mode);
    await this.reload();
    return r;
  }
}
