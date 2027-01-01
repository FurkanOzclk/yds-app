import { withArea } from '../../theme';
import { masteredTopics } from '../../lib/progress';
import { router } from 'expo-router';
import { View } from 'react-native';
import { getLexicon, getTopics } from '../../content';
import { getBank } from '../../content/bank';
import { LINKER_FUNCTIONS, type LinkerFunction } from '../../content/lexiconSchema';
import { lastResults } from '../../lib/questions';
import { useApp } from '../../state/app';
import { layout, space, useLayout, useTheme } from '../../theme';
import { Icon } from '../../ui/Icon';
import { Chip, IconBadge, NextUpCard, Row, Screen, SectionTitle, T, Tile } from '../../ui/kit';
import { TopBar } from '../../ui/TopBar';

export const FUNCTION_TR: Record<LinkerFunction, string> = {
  contrast: 'Zıtlık',
  concession: 'Taviz (-e rağmen)',
  cause: 'Neden',
  result: 'Sonuç',
  addition: 'Ekleme',
  condition: 'Koşul',
  time: 'Zaman',
  purpose: 'Amaç',
  example: 'Örnek',
  comparison: 'Karşılaştırma',
  emphasis: 'Vurgu',
};

function Grammar() {
  const app = useApp();
  const { c } = useTheme();
  const { sc } = useLayout();
  const topics = getTopics();
  const linkers = getLexicon().filter((e) => e.kind === 'linker') as (ReturnType<typeof getLexicon>[number] & { function?: LinkerFunction })[];
  const last = lastResults(app.events);
  const bank = getBank();
  void bank;
  const t = app.today();
  const weekTopic = t.grammar.topic ? topics.find((x) => x.id === t.grammar.topic) : undefined;
  const masteredSet = masteredTopics(app.events);

  return (
    <Screen maxWidth={sc === 'expanded' ? 1100 : undefined}>
      <TopBar caption={`${topics.length} konu · ${linkers.length} bağlaç`} title="Gramer" />
      <View style={{ gap: layout.tileGap }}>
        {weekTopic && !t.grammar.done ? (
          <NextUpCard step="haftanın konusu" title={weekTopic.title_tr} sub={`${weekTopic.exercise_ids.length} alıştırma · ${weekTopic.level}`} onPress={() => router.push(`/topic/${weekTopic.id}`)} />
        ) : null}
        <SectionTitle>Konular</SectionTitle>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: layout.tileGap }}>
          {topics.map((tp) => {
            const answered = tp.exercise_ids.filter((id) => last.has(id));
            const ok = answered.filter((id) => last.get(id)!.correct).length;
            return (
              <Tile
                key={tp.id}
                onPress={() => router.push(`/topic/${tp.id}`)}
                accessibilityLabel={`${tp.title_tr}, ${tp.level}`}
                style={{ flexBasis: sc === 'expanded' ? '48%' : '100%', flexGrow: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                  <IconBadge text={String(tp.order)} done={masteredSet.has(tp.id)} size={40} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <T v="heading">{tp.title_tr}</T>
                    <T v="label" color={c.textMuted}>
                      {tp.level} · {tp.exercise_ids.length} alıştırma
                      {answered.length ? ` · ${answered.length} çözüldü · %${Math.round((ok / answered.length) * 100)}` : ''}
                    </T>
                  </View>
                  {weekTopic?.id === tp.id ? <Chip label="bu hafta" /> : null}
                  <Icon name="forward" size={20} color={c.textMuted} />
                </View>
              </Tile>
            );
          })}
        </View>
        <SectionTitle>Bağlaçlar · işlevlerine göre</SectionTitle>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: layout.tileGap }}>
          {LINKER_FUNCTIONS.map((f) => {
            const group = linkers.filter((l) => l.function === f).sort((a, b) => a.priority - b.priority || b.yds.count - a.yds.count);
            if (!group.length) return null;
            return (
              <Tile key={f} style={{ flexBasis: sc === 'expanded' ? '48%' : '100%', flexGrow: 1, gap: space.sm }}>
                <T v="caption">
                  {FUNCTION_TR[f]} · {group.length}
                </T>
                <Row>
                  {group.map((l) => (
                    <Chip key={l.id} label={l.lemma} onPress={() => router.push(`/word/${encodeURIComponent(`linker:${l.id}`)}`)} accessibilityLabel={`${l.lemma}: ${l.tr[0] ?? ''}`} />
                  ))}
                </Row>
              </Tile>
            );
          })}
        </View>
      </View>
    </Screen>
  );
}

export default withArea('grammar', Grammar);
