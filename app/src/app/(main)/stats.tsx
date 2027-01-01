import { router, useFocusEffect } from 'expo-router';
import { ReactNode, useCallback } from 'react';
import { View } from 'react-native';
import { getBank } from '../../content/bank';
import { QUESTION_TYPES } from '../../content/methodsSchema';
import { isBasic, isEnriched } from '../../content/types';
import { addDays, dayKey, formatDateTr, parseDayKey, studyDay } from '../../lib/dates';
import { learnedWords } from '../../lib/game';
import { mockHistory, mockTitle } from '../../lib/mock';
import { onTrack } from '../../lib/ontrack';
import { QUESTION_TYPE_TR, typeStats } from '../../lib/questions';
import { useApp } from '../../state/app';
import { alpha, layout, space, useLayout, useTheme } from '../../theme';
import { Achievements } from '../../ui/Achievements';
import { Icon } from '../../ui/Icon';
import { Button, LevelBadge, ProgressBar, Screen, SectionTitle, T, Tile } from '../../ui/kit';
import { TopBar } from '../../ui/TopBar';
import { PlacementProgressCard } from '../../ui/PlacementProgress';
import { RecordsGrid, RingsGrid, RoadCard, WeeklyCard } from '../../ui/Progress';
import { AreaProvider } from '../../theme';

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

function Card({ caption, children, right }: { caption: string; children: ReactNode; right?: ReactNode }) {
  return (
    <Tile style={{ flex: 1, gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
        <T v="caption">{caption}</T>
        {right}
      </View>
      {children}
    </Tile>
  );
}

function BarRow({ label, value, right, left }: { label: string; value: number; right: string; left?: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: space.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        {left}
        <T v="label" style={{ flex: 1 }}>
          {label}
        </T>
        <T v="label" color={c.textMuted} style={{ fontVariant: ['tabular-nums'] }}>
          {right}
        </T>
      </View>
      <View style={{ flexDirection: 'row' }}>
        <ProgressBar value={value} />
      </View>
    </View>
  );
}

export default function Stats() {
  const app = useApp();
  const { c } = useTheme();
  const { sc } = useLayout();
  const g = app.game();
  useFocusEffect(
    useCallback(() => {
      const ids = app.game().badges.filter((b) => b.earned).map((b) => b.id);
      if (ids.some((id) => !app.settings.seenBadges.includes(id))) app.updateSetting('seenBadges', ids);
    }, [app]),
  );

  const learned = learnedWords(app.events);
  const pool = app.words.filter((w) => isEnriched(w) && !isBasic(w));
  const core = pool.filter((w) => w.priority === 1);
  const track = onTrack({ events: app.events, coreIds: new Set(core.map((w) => w.id)), examDate: app.settings.examDate, now: Date.now() });
  const ts = typeStats(app.events, getBank());
  const mocks = mockHistory(app.events);
  const reviews = app.events.filter((e) => e.type === 'card_review').length;
  const quiz = app.events.filter((e) => e.type === 'quiz_answer');
  const quizOk = quiz.filter((e) => e.payload.correct).length;
  const finishDate = track.daysNeeded !== null ? formatDateTr(addDays(dayKey(Date.now()), track.daysNeeded)) : null;

  const onTrackCard = (
    <Card caption="Yolda mıyım" right={<Icon name={track.onTrack ? 'checkCircle' : 'target'} size={20} color={track.onTrack ? c.correct : c.warning} />}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
        <T v="numeralL">{track.learned}</T>
        <T v="label" color={c.textMuted} style={{ marginBottom: 6 }}>
          / {core.length} çekirdek kelime
        </T>
      </View>
      <View style={{ flexDirection: 'row' }}>
        <ProgressBar value={core.length ? track.learned / core.length : 0} />
      </View>
      <T v="label">
        {track.remaining === 0
          ? 'Çekirdek liste tamam. Şimdi tekrar ve sorulara ağırlık ver.'
          : track.daysNeeded === null
            ? `Son 14 günde öğrenme yok. Sınava ${track.daysLeft} gün var; günde ${track.needPerDay} kelime yeterli.`
            : track.onTrack
              ? `Yoldasın: günde ~${track.perDay.toFixed(1)} kelimeyle çekirdek ${finishDate} civarı biter (sınava ${track.daysLeft} gün).`
              : `Bu hızla (~${track.perDay.toFixed(1)}/gün) ${track.daysNeeded} gün gerekiyor; sınava ${track.daysLeft} gün var. Günde ${track.needPerDay} kelime hedefle.`}
      </T>
    </Card>
  );

  const best = mocks.length ? Math.max(...mocks.map((m) => m.result.score)) : null;
  const mockCard = (
    <Card caption="Deneme puan geçmişi" right={best !== null ? <T v="label" color={c.textMuted}>en iyi {best.toLocaleString('tr-TR')}</T> : undefined}>
      {mocks.length ? (
        mocks.map((m, i) => (
          <BarRow
            key={i}
            label={`${formatDateTr(dayKey(m.ts))} · ${mockTitle(m.exam)}`}
            value={m.result.score / 100}
            right={`${m.result.score.toLocaleString('tr-TR')} · ${m.result.correct}/80`}
          />
        ))
      ) : (
        <View style={{ gap: space.sm }}>
          <T v="label" color={c.textMuted}>
            Henüz deneme çözmedin. Önerilen takvim: Ocak sonu, Şubat sonu, Mart ortası.
          </T>
          <Button kind="secondary" icon="flag" title="Denemelere git" onPress={() => router.push('/questions')} />
        </View>
      )}
    </Card>
  );

  const answeredTypes = QUESTION_TYPES.filter((t) => ts[t]);
  const typeCard = (
    <Card caption="Soru tipine göre doğruluk">
      {answeredTypes.length ? (
        answeredTypes.map((t) => {
          const s = ts[t]!;
          return <BarRow key={t} label={QUESTION_TYPE_TR[t]} value={s.correct / s.answered} right={`%${Math.round((s.correct / s.answered) * 100)} · ${s.answered}`} />;
        })
      ) : (
        <T v="label" color={c.textMuted}>
          Sorular sekmesinden pratik yaptıkça burada görünür.
        </T>
      )}
    </Card>
  );

  const levelCard = (
    <Card caption="Seviyeye göre öğrenilen">
      {LEVELS.map((l) => {
        const all = pool.filter((w) => w.cefr === l);
        const n = all.filter((w) => learned.has(w.id)).length;
        return <BarRow key={l} label="" left={<LevelBadge level={l} />} value={all.length ? n / all.length : 0} right={`${n} / ${all.length}`} />;
      })}
    </Card>
  );

  const activityCard = (
    <Card caption="Çalışma">
      <T>Seri: {g.streak.current} gün · en uzun {g.streak.longest}</T>
      <T>Toplam kart tekrarı: {reviews}</T>
      <T>Quiz doğruluğu: {quiz.length ? `%${Math.round((quizOk / quiz.length) * 100)} (${quiz.length} soru)` : '—'}</T>
    </Card>
  );

  // Aylık çalışma takvimi (ısı ızgarası): renk yoğunluğu = o günün XP'si / günlük hedef.
  const todayKey = studyDay(Date.now());
  const first = `${todayKey.slice(0, 8)}01`;
  const lead = (parseDayKey(first).getDay() + 6) % 7;
  const monthLen = new Date(parseDayKey(first).getFullYear(), parseDayKey(first).getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((lead + monthLen) / 7) * 7 }, (_, i) => (i < lead || i >= lead + monthLen ? null : addDays(first, i - lead)));
  const monthName = parseDayKey(first).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });
  const activeDaysCount = cells.filter((d) => d && (g.xpByDay.get(d) ?? 0) > 0).length;
  const calendarCard = (
    <Card caption={`Çalışma takvimi · ${monthName}`} right={<T v="label" color={c.textMuted}>{activeDaysCount} gün</T>}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'].map((d) => (
          <T key={d} v="caption" style={{ flex: 1, textAlign: 'center', textTransform: 'none', letterSpacing: 0 }}>
            {d}
          </T>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 4 }} accessibilityLabel={`${monthName}: ${activeDaysCount} gün çalışıldı`}>
        {cells.map((d, i) => {
          const xp = d ? g.xpByDay.get(d) ?? 0 : 0;
          const k = Math.min(1, xp / Math.max(1, g.dailyGoal));
          return (
            <View key={i} style={{ width: `${100 / 7}%`, paddingHorizontal: 2 }}>
              <View
                accessibilityLabel={d ? `${formatDateTr(d)}: ${xp} XP` : undefined}
                style={{
                  aspectRatio: 1,
                  borderRadius: 6,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: !d ? 'transparent' : xp > 0 ? alpha(c.accent, 0.2 + 0.8 * k) : alpha(c.text, 0.06),
                  borderWidth: d === todayKey ? 1.5 : 0,
                  borderColor: c.text,
                }}>
                {d && g.streak.frozen.has(d) ? <Icon name="snow" size={12} color={c.accent2} /> : d ? (
                  <T v="caption" color={xp > 0 && k > 0.5 ? c.bg : c.textMuted} style={{ textTransform: 'none', letterSpacing: 0, fontSize: 10 }} maxFontSizeMultiplier={1.2}>
                    {Number(d.slice(8))}
                  </T>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>
    </Card>
  );

  const placementCard = <PlacementProgressCard p={app.placementProgress()} />;

  const gap = layout.tileGap;
  const p = app.progress();
  const progress =
    sc === 'expanded' ? (
      <View style={{ gap }}>
        <View style={{ flexDirection: 'row', gap }}>
          <View style={{ flex: 1.4 }}>
            <RoadCard road={p.road} />
          </View>
          <View style={{ flex: 1 }}>
            <RingsGrid rings={p.rings} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap }}>
          <View style={{ flex: 1 }}>
            <WeeklyCard w={p.weekly} />
          </View>
          <View style={{ flex: 1 }}>
            <RecordsGrid r={p.records} />
          </View>
        </View>
      </View>
    ) : (
      <View style={{ gap }}>
        <RoadCard road={p.road} />
        <RingsGrid rings={p.rings} />
        <WeeklyCard w={p.weekly} />
        <RecordsGrid r={p.records} />
      </View>
    );
  return (
    <AreaProvider area="progress">
    <Screen maxWidth={sc === 'expanded' ? 1200 : undefined}>
      <TopBar caption="İstatistik" title="Gelişim" />
      {progress}
      <SectionTitle>{`Başarımlar · ${g.badges.filter((b) => b.earned).length} / ${g.badges.length} rozet`}</SectionTitle>
      <Achievements g={g} />
      <SectionTitle>İstatistik</SectionTitle>
      {sc === 'expanded' ? (
        <View style={{ gap }}>
          <View style={{ flexDirection: 'row', gap }}>
            {onTrackCard}
            {mockCard}
            {activityCard}
          </View>
          <View style={{ flexDirection: 'row', gap }}>
            {calendarCard}
            {typeCard}
            {levelCard}
          </View>
          <View style={{ flexDirection: 'row', gap }}>{placementCard}</View>
        </View>
      ) : (
        <View style={{ gap }}>
          {onTrackCard}
          {placementCard}
          {calendarCard}
          {mockCard}
          {typeCard}
          {levelCard}
          {activityCard}
        </View>
      )}
    </Screen>
    </AreaProvider>
  );
}
