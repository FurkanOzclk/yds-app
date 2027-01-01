import { withArea } from '../../theme';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { getEntryByRef, getTopic } from '../../content';
import { game as G, layout, space, useTheme } from '../../theme';
import { Button, Chip, IconButton, LevelBadge, Row, Screen, T, Tile } from '../../ui/kit';
import { Markdown } from '../../ui/Markdown';
import { withProfile } from '../../ui/withProfile';

function Section({ caption, md }: { caption: string; md: string }) {
  if (!md.trim()) return null;
  return (
    <Tile style={{ gap: space.sm }}>
      <T v="caption">{caption}</T>
      <Markdown md={md} />
    </Tile>
  );
}

/** Gramer konusu: anlatım → örnekler → YDS ipuçları → tuzaklar → alıştırma. */
function TopicScreen() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = getTopic(String(id));
  const back = () => (router.canGoBack() ? router.back() : router.replace('/grammar'));
  if (!t) {
    return (
      <Screen>
        <T>Konu bulunamadı.</T>
        <Button title="Geri" onPress={back} />
      </Screen>
    );
  }
  return (
    <Screen
      edges={['top', 'left', 'right', 'bottom']}
      footer={
        t.exercise_ids.length ? (
          <Button kind="accent" icon="play" title={`Alıştırmaya başla (${t.exercise_ids.length}) · +${G.xp.grammarExerciseSet} XP`} onPress={() => router.push(`/practice?topic=${t.id}`)} />
        ) : null
      }>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.md }}>
        <IconButton icon="back" label="Geri" onPress={back} />
        <T v="caption">Konu {t.order}</T>
      </View>
      <T v="display" accessibilityRole="header">
        {t.title_tr}
      </T>
      <Row style={{ marginVertical: space.md }}>
        <LevelBadge level={t.level} />
        <Chip label={`${t.exercise_ids.length} alıştırma`} />
        {t.osym_question_ids.length ? <Chip label={`ÖSYM'de ${t.osym_question_ids.length} soru`} onPress={() => router.push(`/practice?topic=${t.id}&real=1`)} /> : null}
      </Row>
      {t.summary_tr ? (
        <T color={c.textMuted} style={{ marginBottom: space.md }}>
          {t.summary_tr}
        </T>
      ) : null}
      <View style={{ gap: layout.tileGap }}>
        <Section caption="Anlatım" md={t.body_md} />
        {t.examples.length ? (
          <Tile style={{ gap: space.sm }}>
            <T v="caption">Örnekler</T>
            {t.examples.map((e, i) => (
              <View key={i} style={{ gap: 2 }}>
                <T>{e.en}</T>
                <T v="label" color={c.textMuted}>
                  {e.tr}
                </T>
              </View>
            ))}
          </Tile>
        ) : null}
        <Section caption="YDS'de nasıl sorulur" md={t.yds_tips_md} />
        <Section caption="Tuzaklar" md={t.traps_md} />
        {t.osym_question_ids.length ? (
          <Button kind="secondary" icon="flag" title={`Gerçek sınav soruları (${t.osym_question_ids.length})`} onPress={() => router.push(`/practice?topic=${t.id}&real=1`)} />
        ) : null}
        {t.linker_ids.length ? (
          <Tile style={{ gap: space.sm }}>
            <T v="caption">İlgili bağlaçlar</T>
            <Row>
              {t.linker_ids.map((lid) => {
                const l = getEntryByRef(`linker:${lid}`);
                return l ? <Chip key={lid} label={l.lemma} onPress={() => router.push(`/word/${encodeURIComponent(`linker:${lid}`)}`)} /> : null;
              })}
            </Row>
          </Tile>
        ) : null}
      </View>
    </Screen>
  );
}

export default withProfile(withArea('grammar', TopicScreen));
