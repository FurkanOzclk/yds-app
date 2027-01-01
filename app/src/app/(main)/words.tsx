import { withArea } from '../../theme';
import { router } from 'expo-router';
import { Icon } from '../../ui/Icon';
import { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { DEFAULT_FILTERS, searchWords, WordFilters } from '../../content';
import type { SlimWord } from '../../content/types';
import { cardKey, entryRef } from '../../lib/queue';
import { isLearned } from '../../lib/srs';
import { useStopAudioOnBlur } from '../../ui/Pronunciation';
import { useApp } from '../../state/app';
import { layout, radius, space, typography, useLayout, useTabInset, useTheme } from '../../theme';
import { Button, Chip, LevelBadge, Row, T } from '../../ui/kit';
import { TopBar } from '../../ui/TopBar';
import { WordDetail } from '../../ui/WordDetail';

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const KINDS: ['word' | 'phrase' | 'linker', string][] = [
  ['word', 'Kelime'],
  ['phrase', 'Kalıp'],
  ['linker', 'Bağlaç'],
];

function toggle<T>(arr: T[], v: T) {
  return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
}

function Words() {
  useStopAudioOnBlur();
  const app = useApp();
  const { c } = useTheme();
  const { sc, gutter } = useLayout();
  const tabInset = useTabInset();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<WordFilters>({ ...DEFAULT_FILTERS, showBasic: !app.settings.hideBasic });
  const [showFilters, setShowFilters] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const q = useDeferredValue(query);
  const results = useMemo(() => searchWords(app.entries, q, filters), [app.entries, q, filters]);
  const twoPane = sc === 'expanded';
  const current = selected ?? (twoPane && results[0] ? entryRef(results[0]) : null);

  const open = (id: string) => // id: entryRef (kelimede id, kalıp/bağlaçta tür:id)
    (twoPane ? setSelected(id) : router.push(`/word/${encodeURIComponent(id)}`));

  const renderItem = ({ item }: { item: SlimWord }) => {
    const learned =
      isLearned(app.state.cards.get(cardKey(item.id, 'en_tr', item.kind ?? 'word'))) || isLearned(app.state.cards.get(cardKey(item.id, 'tr_en', item.kind ?? 'word')));
    const active = twoPane && current === entryRef(item);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.lemma}: ${item.tr[0] ?? 'anlam yok'}`}
        onPress={() => open(entryRef(item))}
        style={({ pressed }) => ({
          minHeight: 56,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          paddingHorizontal: space.md,
          paddingVertical: space.sm,
          borderRadius: radius.md,
          backgroundColor: active ? c.accentSoft : pressed ? c.surfaceAlt : 'transparent',
        })}>
        <View style={{ flex: 1 }}>
          <T v="heading">{item.lemma}</T>
          <T v="label" color={c.textMuted} numberOfLines={1}>
            {item.tr.length ? item.tr.join(', ') : 'Türkçe anlam yakında'}
          </T>
        </View>
        {learned ? <Icon name="checkCircle" size={20} color={c.correct} /> : null}
        {item.kind && item.kind !== 'word' ? <Chip label={item.kind === 'phrase' ? 'kalıp' : 'bağlaç'} /> : <LevelBadge level={item.cefr} />}
      </Pressable>
    );
  };

  const header = (
    <View style={{ gap: space.md, paddingBottom: space.sm }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          borderWidth: 1,
          borderColor: c.border,
          borderRadius: radius.md,
          backgroundColor: c.surface,
          paddingHorizontal: space.md,
          minHeight: 48,
        }}>
        <Icon name="search" size={20} color={c.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="İngilizce ya da Türkçe ara"
          placeholderTextColor={c.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          maxFontSizeMultiplier={1.6}
          accessibilityLabel="Kelime ara"
          style={[typography.body, { flex: 1, color: c.text, paddingHorizontal: space.sm, minHeight: 46 }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Filtreler"
          onPress={() => setShowFilters((v) => !v)}
          hitSlop={8}
          style={{ minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="sliders" size={22} color={showFilters ? c.accent : c.textMuted} />
        </Pressable>
      </View>
      {showFilters ? (
        <View style={{ gap: space.sm }}>
          <Row>
            {KINDS.map(([k, l]) => (
              <Chip key={k} label={l} selected={filters.kinds.includes(k)} onPress={() => setFilters({ ...filters, kinds: toggle(filters.kinds, k) })} />
            ))}
          </Row>
          <Row>
            {LEVELS.map((l) => (
              <Chip key={l} label={l} selected={filters.levels.includes(l)} onPress={() => setFilters({ ...filters, levels: toggle(filters.levels, l) })} />
            ))}
          </Row>
          <Row>
            {[1, 2, 3].map((p) => (
              <Chip
                key={p}
                label={`Öncelik ${p}`}
                selected={filters.priorities.includes(p)}
                onPress={() => setFilters({ ...filters, priorities: toggle(filters.priorities, p) })}
              />
            ))}
          </Row>
          <Row>
            <Chip label="Temel kelimeleri göster" selected={filters.showBasic} onPress={() => setFilters({ ...filters, showBasic: !filters.showBasic })} />
            <Chip label="Yalnızca Türkçesi olanlar" selected={filters.onlyEnriched} onPress={() => setFilters({ ...filters, onlyEnriched: !filters.onlyEnriched })} />
          </Row>
        </View>
      ) : null}
      <T v="caption" color={c.textMuted}>
        {results.length} sonuç
      </T>
    </View>
  );

  const list = (
    <FlatList
      data={results}
      keyExtractor={(w) => entryRef(w)}
      renderItem={renderItem}
      keyboardShouldPersistTaps="handled"
      initialNumToRender={20}
      windowSize={10}
      contentContainerStyle={{ paddingBottom: space.xl + (tabInset > 0 ? tabInset : insets.bottom) }}
    />
  );

  const actions = (
    <Row style={{ marginBottom: space.md }}>
      <Button title="Kart çalış" icon="layers" onPress={() => router.push('/study')} style={{ flexGrow: 1 }} />
      <Button kind="secondary" title="Quiz EN→TR" onPress={() => router.push('/quiz?mode=en_tr')} style={{ flexGrow: 1 }} />
      <Button kind="secondary" title="Quiz TR→EN" onPress={() => router.push('/quiz?mode=tr_en')} style={{ flexGrow: 1 }} />
      <Button kind="secondary" title="Bağlaç quizi" onPress={() => router.push('/quiz?mode=linker')} style={{ flexGrow: 1 }} />
      <Button kind="secondary" title="Sınav cümlesi" onPress={() => router.push('/quiz?mode=context')} style={{ flexGrow: 1 }} />
      <Button kind="secondary" title="Eş anlamlı" onPress={() => router.push('/quiz?mode=synonym')} style={{ flexGrow: 1 }} />
    </Row>
  );

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flex: 1, paddingHorizontal: gutter, paddingTop: space.lg }}>
        <TopBar title="Kelimeler" />
        {twoPane ? (
          <View style={{ flex: 1, flexDirection: 'row', gap: space.xl }}>
            <View style={{ width: layout.listPaneWidth }}>
              {header}
              {list}
            </View>
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: space.xxl + insets.bottom, maxWidth: layout.readingMaxWidth }}>
              {actions}
              {current ? <WordDetail id={current} onOpenWord={setSelected} /> : null}
            </ScrollView>
          </View>
        ) : (
          <View style={{ flex: 1, width: '100%', maxWidth: layout.readingMaxWidth, alignSelf: 'center' }}>
            {actions}
            {header}
            {list}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

export default withArea('word', Words);
