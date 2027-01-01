import { withArea } from '../../theme';
import { router } from 'expo-router';
import { Icon } from '../../ui/Icon';
import { View } from 'react-native';
import { getBank, getStrategy } from '../../content/bank';
import { QUESTION_TYPES } from '../../content/methodsSchema';
import { examProgress, practicePool, QUESTION_TYPE_TR, typeStats, wrongBook } from '../../lib/questions';
import { mockState, mockTitle } from '../../lib/mock';
import { useApp } from '../../state/app';
import { game as G, layout, radius, space, useLayout, useTheme } from '../../theme';
import { XpPill } from '../../ui/game';
import { Button, IconBadge, ProgressBar, Row, Screen, SectionTitle, Surface, T, Tile } from '../../ui/kit';
import { TopBar } from '../../ui/TopBar';

function Questions() {
  const app = useApp();
  const { c, area } = useTheme();
  const { sc } = useLayout();
  const bank = getBank();
  const stats = typeStats(app.events, bank);
  const wrong = wrongBook(app.events).length;
  const daily = app.today().daily;
  const unlocked = app.unlocked();
  // Özgün deneme setleri (practice.json `mock_set`; gelince otomatik listelenir).
  const mockSets = [...new Set(bank.questions.map((q) => q.mock_set).filter((x): x is string => !!x))].sort();

  return (
    <Screen maxWidth={sc === 'expanded' ? 1100 : undefined}>
      <TopBar title="Sorular" />
      <Row style={{ marginBottom: space.md }}>
        <Button
          kind="secondary"
          icon="bookmark"
          title={`Yanlışlar defteri (${wrong})`}
          disabled={!wrong}
          onPress={() => router.push('/practice?mode=wrongbook')}
          style={{ flexGrow: 1 }}
        />
        <Button kind="ghost" icon="timer" title="Sınav taktikleri" onPress={() => router.push('/tactics')} style={{ flexGrow: 1 }} />
      </Row>
      {daily.type && !daily.done ? (
        <Surface glow={area.question.solid} onPress={() => router.push('/practice?mode=daily')} accessibilityLabel="Günün soru setini çöz">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <IconBadge icon="calendar" />
            <View style={{ flex: 1 }}>
              <T v="heading">Günün soru seti</T>
              <T v="label" color={c.textMuted}>
                {QUESTION_TYPE_TR[daily.type]} · {daily.answered}/{daily.questions.length} çözüldü
              </T>
            </View>
            <XpPill xp={(daily.questions.length - daily.answered) * G.xp.questionCorrect} />
          </View>
        </Surface>
      ) : null}
      <SectionTitle>Deneme sınavları · 80 soru, 180 dk</SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: layout.tileGap }}>
        {[...app.settings.reservedExams, ...mockSets].map((ex) => {
          const st = mockState(app.events, ex);
          return (
            <Tile key={ex} onPress={() => router.push(`/mock/${ex}`)} accessibilityLabel={`Deneme ${ex}`} style={{ flexBasis: sc === 'compact' ? '100%' : '30%', flexGrow: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <IconBadge icon={st.status === 'done' ? 'checkCircle' : 'flag'} fam={st.status === 'done' ? area.reading : undefined} />
                <View style={{ flex: 1 }}>
                  <T v="heading">{mockTitle(ex)}</T>
                  <T v="label" color={c.textMuted}>
                    {st.status === 'done' ? `Puan ${st.result!.score.toLocaleString('tr-TR')} · ${st.result!.correct} doğru` : st.status === 'in_progress' ? `Devam et · ${st.answers.size}/80 · ${Math.round(st.remainingMs / 60000)} dk kaldı` : 'Başlamadı'}
                  </T>
                </View>
                <Icon name="forward" size={20} color={c.textMuted} />
              </View>
            </Tile>
          );
        })}
      </View>
      <SectionTitle>Sınav bazında çöz</SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: layout.tileGap }}>
        {(bank.exams ?? []).filter((e) => !app.isExamLocked(e.id)).map((e) => {
          const p = examProgress(bank, e.id, app.events);
          return (
            <Tile key={e.id} onPress={() => router.push(`/practice?exam=${e.id}`)} accessibilityLabel={`${e.title}, ${p.answered} / ${p.total}`} style={{ flexBasis: sc === 'expanded' ? '30%' : '47%', flexGrow: 1, gap: space.sm }}>
              <T v="heading">{e.id}</T>
              <T v="label" color={c.textMuted} numberOfLines={1}>
                {e.title}
              </T>
              <View style={{ flexDirection: 'row' }}>
                <ProgressBar value={p.total ? p.answered / p.total : 0} />
              </View>
              <T v="label" color={c.textMuted} style={{ fontVariant: ['tabular-nums'] }}>
                {p.answered}/{p.total}
                {p.answered ? ` · %${Math.round((p.correct / p.answered) * 100)}` : ''}
              </T>
            </Tile>
          );
        })}
      </View>
      <SectionTitle>Soru tipleri · önce strateji, sonra pratik</SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
        {QUESTION_TYPES.map((t) => {
          const st = stats[t];
          const total = practicePool(bank, t, unlocked, app.settings.reservedExams).length;
          const s = getStrategy(t);
          const acc = st && st.answered ? Math.round((st.correct / st.answered) * 100) : null;
          return (
            <Surface
              key={t}
              onPress={() => router.push(`/strategy/${t}`)}
              accessibilityLabel={`${QUESTION_TYPE_TR[t]} stratejisi ve pratiği`}
              style={{ flexBasis: sc === 'expanded' ? '48%' : '100%', flexGrow: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <IconBadge text={QUESTION_TYPE_TR[t].charAt(0)} size={44} />
                <View style={{ flex: 1 }}>
                  <T v="heading">{QUESTION_TYPE_TR[t]}</T>
                  <T v="label" color={c.textMuted}>
                    {total} soru
                    {st ? ` · ${st.answered} çözüldü · %${acc}` : ''}
                    {s ? ` · ~${s.time_budget_sec} sn/soru` : ''}
                  </T>
                </View>
                <Icon name="forward" size={20} color={c.textMuted} />
              </View>
            </Surface>
          );
        })}
      </View>
    </Screen>
  );
}

export default withArea('question', Questions);
