import { router } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, Linking, Pressable, View } from 'react-native';
import { useApp } from '../state/app';
import { space, useLayout, useTheme } from '../theme';
import { IconButton, T } from '../ui/kit';
import { SafeAreaView } from 'react-native-safe-area-context';
import { withProfile } from '../ui/withProfile';

/** Kelime kayıtlarının atıfları (Wikimedia Commons; kelime · kaydeden · lisans). */
function Credits() {
  const app = useApp();
  const { c, d } = useTheme();
  const { gutter } = useLayout();
  const rows = useMemo(() => app.words.filter((w) => w.audio_src).map((w) => ({ id: w.id, lemma: w.lemma, ...w.audio_src! })).sort((a, b) => a.lemma.localeCompare(b.lemma, "en")), [app]);
  return (
    <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: gutter, paddingBottom: space.sm }}>
        <IconButton icon="back" label="Geri" onPress={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} />
        <View style={{ flex: 1 }}>
          <T v="title" accessibilityRole="header">
            Kayıt kaynakları
          </T>
          <T v="label" color={c.textMuted}>
            {rows.length} insan kaydı · Wikimedia Commons, açık lisanslar. Diğer sesler Kokoro-82M (Apache-2.0).
          </T>
        </View>
      </View>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.id}
        initialNumToRender={30}
        contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: space.xl }}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole={item.url ? 'link' : undefined}
            disabled={!item.url}
            onPress={() => item.url && Linking.openURL(item.url)}
            style={{ paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: d.hairline }}>
            <T v="body" style={{ fontWeight: '600' }}>
              {item.lemma}
            </T>
            <T v="label" color={c.textMuted}>
              {item.author ?? 'bilinmiyor'} · {item.license ?? 'lisans belirtilmemiş'}
            </T>
          </Pressable>
        )}
        ListEmptyComponent={
          <T v="body" color={c.textMuted}>
            Bu sürümde kelime kaydı yok; telaffuzu cihazın İngilizce sesi okuyor.
          </T>
        }
      />
    </SafeAreaView>
  );
}

export default withProfile(Credits);
