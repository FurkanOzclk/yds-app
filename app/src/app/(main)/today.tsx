import { withArea } from '../../theme';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { ReactNode, useCallback } from 'react';
import { View } from 'react-native';
import { getTopic } from '../../content';
import { addDays, formatDateTr, parseDayKey } from '../../lib/dates';
import { studyDay } from '../../lib/game';
import { planWeek, QUESTION_TYPE_TR } from '../../lib/questions';
import { shareBackup } from '../../services/backupIO';
import { MINI_QUIZ_SIZE } from '../../state/controller';
import { useApp } from '../../state/app';
import { alpha, game as G, layout, space, useLayout, useTheme } from '../../theme';
import { posTr } from '../../ui/format';
import { XpPill } from '../../ui/game';
import { Icon } from '../../ui/Icon';
import {
  Banner,
  Button,
  Chip,
  DashBar,
  GradientText,
  LevelBadge,
  NextUpCard,
  PlanRow,
  Row,
  ProgressBar,
  ProgressRing,
  Screen,
  T,
  Tile,
} from '../../ui/kit';
import { Markdown } from '../../ui/Markdown';
import { TopBar } from '../../ui/TopBar';
import { GAME_IDS } from '../../lib/games';
import { hash } from '../../lib/seed';
import { GameBreakCard, Greeting, QuestsCard } from '../../ui/fun';
import { asMood } from '../../ui/Yay';

const WEEKDAYS = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];

function Head({ caption, right }: { caption: string; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, minHeight: 28 }}>
      <T v="caption">{caption}</T>
      {right}
    </View>
  );
}

function Today() {
  const app = useApp();
  const { c, g: grad } = useTheme();
  const { sc, width } = useLayout();
  const t = app.today();
  const g = app.game();
  const s = app.settings;
  const name = app.profile?.name ?? '';
  const now = new Date();
  const caption = now.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^(\S+) /, '$1 · ');
  const expanded = sc === 'expanded';

  // H18: selamlama (motivasyon cümlesi, gün boyu sabit), görevler, sandık, oyun molası.
  const line = app.motivation();
  const hour = now.getHours();
  const mood = hour >= 22 || hour < 3 ? 'sleepy' : asMood(line?.mood);
  const greet = line?.text ?? (name ? `İyi çalışmalar, ${name}.` : 'İyi çalışmalar.');
  const qs = app.quests();
  const day0 = studyDay(Date.now());
  const breakGame = GAME_IDS[hash(`${app.profile?.id}|${day0}|break`) % GAME_IDS.length];
  const breakRecord = app.progress().records.games[breakGame];
  const greeting = <Greeting caption={caption} text={greet} mood={mood} big={expanded} />;
  const questsCard = <QuestsCard quests={qs.quests} chest={qs.chest} onOpenChest={() => router.push('/chest')} />;
  const gameBreak = <GameBreakCard game={breakGame} record={breakRecord} />;
  const gameBreakStacked = <GameBreakCard game={breakGame} record={breakRecord} stacked />;

  useFocusEffect(
    useCallback(() => {
      if (line) app.noteMotivation(line.id).catch(() => {});
      if (app.pendingCelebration) {
        app.pendingCelebration = false;
        router.push('/celebrate');
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [app, line?.id]),
  );

  const today = studyDay(Date.now());
  const monday = addDays(today, -((parseDayKey(today).getDay() + 6) % 7));
  const week = planWeek(app.studyPlan(), s.examDate, today);
  const r = g.road; // kişisel çalışma planı (profil başlangıcından)
  const examRoad = app.progress().road; // Gelişim'deki 17 haftalık yol (sınavdan geriye)
  const newBadges = g.badges.filter((b) => b.earned && !s.seenBadges.includes(b.id));

  const gTopic = t.grammar.topic ? getTopic(t.grammar.topic) : undefined;
  // Plan görevleri (anlam sırasıyla); ilk tamamlanmamış olan "Sıradaki" kartında.
  const tasks = [
    { key: 'review', title: 'Tekrar kartları', sub: `${t.due} kart zamanı geldi · ~${Math.max(1, Math.round(t.due * 0.4))} dk`, xp: t.due * G.xp.reviewCard, done: t.due === 0, active: t.due > 0, go: () => router.push('/study') },
    { key: 'new', title: 'Yeni kartlar', sub: `${t.fresh} kelime · yaklaşık ${Math.max(1, Math.round(t.fresh * 0.4))} dk`, xp: t.fresh * G.xp.newCard, done: t.fresh === 0, active: t.fresh > 0, go: () => router.push('/study') },
    ...(t.miniQuizAvailable
      ? [{ key: 'quiz', title: 'Mini quiz', sub: `${Math.min(MINI_QUIZ_SIZE, t.learned)} soru · kombo kazan`, xp: Math.min(MINI_QUIZ_SIZE, t.learned) * G.xp.quizCorrect, done: t.miniQuizDone, active: !t.miniQuizDone, go: () => router.push('/quiz?source=mini') }]
      : []),
    ...(t.daily.type
      ? [{ key: 'daily', title: 'Günün soru seti', sub: `${t.daily.questions.length} soru · odak: ${QUESTION_TYPE_TR[t.daily.type]}`, xp: (t.daily.questions.length - t.daily.answered) * G.xp.questionCorrect, done: t.daily.done, active: !t.daily.done, go: () => router.push('/practice?mode=daily') }]
      : []),
    ...(gTopic
      ? [{ key: 'grammar', title: 'Haftanın gramer konusu', sub: `${gTopic.title_tr} · ${gTopic.exercise_ids.length} alıştırma`, xp: G.xp.grammarExerciseSet, done: t.grammar.done, active: !t.grammar.done, go: () => router.push(`/topic/${gTopic.id}`) }]
      : []),
  ];
  const next = tasks.find((x) => x.active);
  const step = `${Math.min(t.planDone + 1, t.planTotal)}/${t.planTotal}`;

  const levelChip = <Chip label={`Seviye ${g.level.level}`} icon="award" />;
  const ring = (
    <ProgressRing
      size={expanded ? 92 : width < 360 ? 64 : 78}
      value={g.todayXp / g.dailyGoal}
      center={String(g.todayXp)}
      unit={`/${g.dailyGoal} XP`}
      label={`Günlük hedef: ${g.dailyGoal} XP'nin ${g.todayXp}'si`}
    />
  );

  const countdown = (
    <Tile spot padding={space.xl - 4}>
      <Head caption="Sınava kalan" right={levelChip} />
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.md, marginTop: space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', flexGrow: 1, minWidth: 185 }}>
          <GradientText text={String(t.daysLeft)} />
          <T v="title" color={c.textMuted} style={{ marginLeft: space.sm, marginBottom: space.md }}>
            gün
          </T>
        </View>
        {ring}
      </View>
      {expanded ? (
        <View style={{ gap: space.sm, marginTop: space.md }}>
          <DashBar items={examRoad.stops.map((x) => (x.state === 'done' ? 'full' : x.state === 'current' ? 'current' : 'empty'))} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T v="label" color={c.textMuted}>
              Hafta {examRoad.current} / {examRoad.stops.length}
            </T>
            <T v="label" color={c.textMuted}>
              {formatDateTr(s.examDate)}
            </T>
          </View>
        </View>
      ) : null}
    </Tile>
  );

  const streakDays = WEEKDAYS.map((_, i) => {
    const d = addDays(monday, i);
    return g.streak.qualified.has(d) ? 'full' : g.streak.frozen.has(d) || (g.xpByDay.get(d) ?? 0) > 0 ? 'partial' : 'empty';
  }) as ('full' | 'partial' | 'empty')[];
  const streakTile = (
    <Tile style={{ flex: 1 }}>
      <Head caption="Seri" right={<Icon name="flame" size={20} color={c.streak} />} />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, marginTop: space.lg }}>
        <T v="numeralL">{g.streak.current}</T>
        <T v="label" color={c.textMuted} style={{ marginBottom: 6 }}>
          gün
        </T>
      </View>
      {g.streak.current === 0 && g.streak.longest > 0 ? (
        <T v="label" color={c.textMuted}>
          Yeni bir seri başlatalım · en uzun: {g.streak.longest} gün
        </T>
      ) : expanded ? (
        <T v="label" color={c.textMuted}>
          En uzun: {g.streak.longest} gün
        </T>
      ) : null}
      <View style={{ marginTop: space.md }}>
        <DashBar items={streakDays} color={c.streak} />
      </View>
    </Tile>
  );

  const xpTile = (
    <Tile style={{ flex: 1 }}>
      <Head caption="XP" right={<Icon name="sparkles" size={20} color={c.xp} />} />
      <T v="numeralL" style={{ marginTop: space.lg }}>
        {g.xp}
      </T>
      <View style={{ flexDirection: 'row', marginTop: space.md }}>
        <ProgressBar value={g.level.fraction} />
      </View>
    </Tile>
  );

  const nextUp = next ? (
    <NextUpCard step={step} title={next.title} sub={next.sub} onPress={next.go} />
  ) : t.complete ? (
    <Banner tone="correct">Bugünkü plan tamam. Yarın kaldığın yerden devam ederiz.</Banner>
  ) : null;

  const planRows = (filterNext: boolean) => {
    const rows = tasks.filter((x) => !filterNext || x !== next);
    return (
      <View>
        {rows.map((x, i) => (
          <PlanRow key={x.key} title={x.title} xp={x.done ? undefined : `+${x.xp} XP`} done={x.done && t.planDone > 0} onPress={x.go} last={i === rows.length - 1} />
        ))}
      </View>
    );
  };

  const wod = g.wordOfDay ? (
    <Tile
      onPress={async () => {
        await app.viewWordOfDay(g.wordOfDay!.id);
        router.push(`/word/${encodeURIComponent(g.wordOfDay!.id)}`);
      }}
      accessibilityLabel={`Günün kelimesi: ${g.wordOfDay.lemma}`}
      style={{ flex: 1 }}>
      <Head caption="Günün kelimesi" right={g.wordOfDaySeen ? <Icon name="check" size={18} color={c.correct} /> : <XpPill xp={G.xp.wordOfDay} />} />
      <T v="title" style={{ fontSize: 28, lineHeight: 34, marginTop: space.sm }}>
        {g.wordOfDay.lemma}
      </T>
      <T v="label" color={c.textMuted} numberOfLines={2}>
        {g.wordOfDay.tr.slice(0, 2).join(', ')} · {posTr(g.wordOfDay.pos)}
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md }}>
        <LevelBadge level={g.wordOfDay.cefr} />
        {g.wordOfDay.yds.count ? <Chip label={`ÖSYM'de ${g.wordOfDay.yds.count} kez`} /> : null}
      </View>
    </Tile>
  ) : null;

  const weekXp = WEEKDAYS.map((_, i) => g.xpByDay.get(addDays(monday, i)) ?? 0);
  const maxXp = Math.max(g.dailyGoal, ...weekXp);
  const thisWeek = (
    <Tile style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, flexWrap: 'wrap' }}>
        <View style={{ flex: 1, minWidth: 120 }}>
          <T v="caption">Bu hafta</T>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
            <T v="numeralL">{weekXp.reduce((a, b) => a + b, 0)}</T>
            <T v="label" color={c.textMuted} style={{ marginBottom: 6 }}>
              XP
            </T>
          </View>
        </View>
        <ProgressRing size={56} value={g.level.fraction} center={String(g.level.level)} label={`Seviye ${g.level.level}`} />
        <View>
          <T v="label" style={{ fontWeight: '600' }}>
            Seviye {g.level.level}
          </T>
          <T v="label" color={c.textMuted}>
            {g.xp} / {g.xp - g.level.into + g.level.needed}
          </T>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, minHeight: 96, marginTop: space.md }} accessibilityLabel={`Bu hafta günlük XP: ${weekXp.join(', ')}`}>
        {weekXp.map((x, i) => {
          const isToday = addDays(monday, i) === today;
          const h = Math.max(6, Math.round((x / maxXp) * 80));
          return (
            <View key={i} style={{ flex: 1, alignItems: 'center', gap: space.xs }}>
              {isToday ? (
                <LinearGradient colors={grad.hero.colors} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ width: '100%', height: h, borderRadius: 8 }} />
              ) : (
                <View style={{ width: '100%', height: h, borderRadius: 8, backgroundColor: alpha(c.text, x > 0 ? 0.16 : 0.06) }} />
              )}
              <T v="caption" style={{ textTransform: 'none', letterSpacing: 0 }}>
                {WEEKDAYS[i]}
              </T>
            </View>
          );
        })}
      </View>
    </Tile>
  );

  const road = (
    <Tile style={{ flex: 1 }}>
      <Head
        caption="Çalışma planı"
        right={
          <T v="label" color={c.textMuted}>
            Plan haftası {r.current} / {r.weeks}
          </T>
        }
      />
      <View style={{ marginVertical: space.md }}>
        <DashBar items={Array.from({ length: r.weeks }, (_, i) => (i + 1 < r.current ? 'full' : i + 1 === r.current ? 'current' : r.milestones.has(i + 1) ? 'partial' : 'empty'))} />
      </View>
      <T v="label">{r.goalText}</T>
      {week ? (
        <View style={{ gap: space.xs, marginTop: space.sm }}>
          <T v="label" color={c.textMuted}>
            Odak: {week.focus_types.map((f) => QUESTION_TYPE_TR[f]).join(', ')}
            {week.mock_exam ? ` · deneme ${week.mock_exam}` : ''}
          </T>
          <Markdown md={week.notes_tr} v="label" />
        </View>
      ) : null}
    </Tile>
  );

  const pp = app.placementProgress();
  const retestDue = pp.retestDue && s.retestDismissed !== pp.retestDay;
  const banners =
    newBadges.length || t.backupDue || retestDue ? (
      <View style={{ gap: layout.tileGap }}>
        {newBadges.length ? (
          <Banner tone="correct" action={<Button kind="secondary" title="Başarımları gör" icon="award" onPress={() => router.push('/stats')} />}>
            Yeni rozet: {newBadges.map((b) => b.title).join(', ')}
          </Banner>
        ) : null}
        {retestDue ? (
          <Banner
            tone="correct"
            action={
              <Row style={{ flexWrap: 'wrap' }}>
                <Button kind="secondary" icon="target" title="Testi tekrarla" onPress={() => router.push('/placement')} style={{ flexGrow: 1 }} />
                <Button kind="ghost" title="Kapat" onPress={() => app.updateSetting('retestDismissed', pp.retestDay)} style={{ flexGrow: 1 }} />
              </Row>
            }>
            Son seviye testinden bu yana 4 hafta geçti. Bir tur daha yapıp gelişimine bakalım mı?
          </Banner>
        ) : null}
        {t.backupDue ? (
          <Banner tone="warning" action={<Button kind="secondary" title="Şimdi yedekle" icon="share" onPress={() => shareBackup(app).catch(() => {})} />}>
            Son yedeğin bir haftadan eski. Bir dokunuşla ilerlemeni güvene alalım mı?
          </Banner>
        ) : null}
      </View>
    ) : null;

  const freezeChip = g.streak.freezesLeft > 0 ? <Chip label={`${g.streak.freezesLeft} dondurma hakkı`} icon="snow" iconColor={c.accent2} /> : null;
  const gap = layout.tileGap;

  if (expanded) {
    return (
      <Screen maxWidth={1240}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap }}>
          <View style={{ flex: 1 }}>{greeting}</View>
          <TopBar title="" right={freezeChip} />
        </View>
        <View style={{ gap }}>
          <View style={{ flexDirection: 'row', gap }}>
            <View style={{ flex: 2.75, gap }}>
              <View style={{ flexDirection: 'row', gap }}>
                <View style={{ flex: 2 }}>{countdown}</View>
                <View style={{ flex: 0.75 }}>{streakTile}</View>
              </View>
              {nextUp}
            </View>
            <View style={{ flex: 1.25 }}>
              <Tile style={{ flex: 1 }}>
                <Head
                  caption="Bugün seni bekleyenler"
                  right={
                    <T v="label" color={c.textMuted}>
                      {t.planDone} / {t.planTotal}
                    </T>
                  }
                />
                {planRows(false)}
              </Tile>
            </View>
          </View>
          {banners}
          <View style={{ flexDirection: 'row', gap }}>
            <View style={{ flex: 2.75 }}>{questsCard}</View>
            <View style={{ flex: 1.25 }}>{gameBreakStacked}</View>
          </View>
          <View style={{ flexDirection: 'row', gap }}>
            <View style={{ flex: 1.25 }}>{wod}</View>
            <View style={{ flex: 1.5 }}>{thisWeek}</View>
            <View style={{ flex: 1.25 }}>{road}</View>
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.sm }}>
        <View style={{ flex: 1 }}>{greeting}</View>
        <TopBar title="" />
      </View>
      <View style={{ gap }}>
        {countdown}
        {questsCard}
        {gameBreak}
        <View style={{ flexDirection: 'row', gap }}>
          {streakTile}
          {xpTile}
        </View>
        {nextUp}
        {planRows(true)}
        {banners}
        {wod}
        {thisWeek}
        {road}
      </View>
    </Screen>
  );
}

export default withArea('progress', Today);
