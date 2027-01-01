import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { alpha, AreaName, layout, radius, space, useTheme } from '../theme';
import { Icon, IconName } from './Icon';
import { IconButton, T } from './kit';

/** Sekmeler; etkin sekmenin ikonu ve noktası alan `text` renginde (§11.1). */
export const TAB_ICONS: Record<string, { icon: IconName; title: string; area: AreaName }> = {
  today: { icon: 'home', title: 'Bugün', area: 'quest' },
  words: { icon: 'words', title: 'Kelimeler', area: 'word' },
  questions: { icon: 'questions', title: 'Sorular', area: 'question' },
  grammar: { icon: 'grammar', title: 'Gramer', area: 'grammar' },
  stats: { icon: 'stats', title: 'İstatistik', area: 'progress' },
};

/** Yüzen zemin: iOS'ta `scrim` + blur 24; Android'de opak `surface` (§2 Derinlik). */
function Scrim({ r }: { r: number }) {
  const { c, d, dark } = useTheme();
  if (Platform.OS === 'ios') {
    return (
      <>
        <BlurView intensity={24} tint={dark ? 'dark' : 'light'} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: r }} />
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: r, backgroundColor: d.scrim }} />
      </>
    );
  }
  return <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: r, backgroundColor: c.surface }} />;
}

function useTabs({ state, emitter, navigateToTab }: BottomTabBarProps) {
  return state.routes.map((route, i) => ({
    key: route.key,
    name: route.name,
    meta: TAB_ICONS[route.name] ?? { icon: 'home' as IconName, title: route.name, area: 'quest' as AreaName },
    focused: state.index === i,
    onPress: () => {
      const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (state.index !== i && !e.defaultPrevented) navigateToTab(route.key);
    },
  }));
}

/** Telefon: 62 dp yüzen hap, etiketsiz ikonlar; seçilide `text` rengi + 4 dp `accent` nokta. */
export function FloatingTabBar(props: BottomTabBarProps) {
  const { c, d, area } = useTheme();
  const insets = useSafeAreaInsets();
  const [tip, setTip] = useState<string | null>(null);
  const tabs = useTabs(props);
  return (
    <View
      style={{
        position: 'absolute',
        left: layout.tabBarFloatingInset,
        right: layout.tabBarFloatingInset,
        bottom: layout.tabBarFloatingBottom + insets.bottom,
        height: layout.tabBarHeight,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: d.hairline,
        shadowColor: d.shadow,
        shadowOpacity: 0.5,
        shadowRadius: 24,
        shadowOffset: { width: 0, height: 10 },
        elevation: 12,
      }}>
      <Scrim r={radius.pill} />
      {tip ? (
        <View pointerEvents="none" style={{ position: 'absolute', bottom: layout.tabBarHeight + space.sm, alignSelf: 'center', backgroundColor: c.text, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs }}>
          <T v="label" color={c.bg}>
            {tip}
          </T>
        </View>
      ) : null}
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: space.sm }}>
        {tabs.map((t) => (
          <Pressable
            key={t.key}
            accessibilityRole="tab"
            accessibilityLabel={t.meta.title}
            accessibilityState={{ selected: t.focused }}
            onPress={t.onPress}
            onLongPress={() => {
              setTip(t.meta.title);
              setTimeout(() => setTip(null), 1500);
            }}
            style={{ minWidth: layout.touchTargetMin, minHeight: layout.touchTargetMin, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={t.meta.icon} size={23} color={t.focused ? area[t.meta.area].text : c.textMuted} strokeWidth={t.focused ? 2 : 1.75} />
            <View style={{ width: 4, height: 4, borderRadius: 2, marginTop: 4, backgroundColor: t.focused ? area[t.meta.area].text : 'transparent' }} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Tablet/yatay: 76 dp yüzen ray; üstte uygulama işareti, öğeler 60×60 ikon + etiket, altta ayarlar. */
export function FloatingRail(props: BottomTabBarProps) {
  const { c, d, g, area } = useTheme();
  const insets = useSafeAreaInsets();
  const tabs = useTabs(props);
  return (
    <View style={{ width: layout.navRailWidth + space.lg * 2, paddingLeft: space.lg + insets.left, paddingRight: space.lg, paddingTop: space.lg + insets.top, paddingBottom: space.lg + insets.bottom }}>
      <View style={{ flex: 1, width: layout.navRailWidth, borderRadius: radius.xl, borderWidth: 1, borderColor: d.hairline, alignItems: 'center', paddingVertical: space.md, gap: space.sm }}>
        <Scrim r={radius.xl} />
        <LinearGradient colors={g.hero.colors} start={g.hero.start} end={g.hero.end} style={{ width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', marginBottom: space.md }}>
          <T v="heading" color={g.hero.text} accessibilityLabel="YDS">
            Y
          </T>
        </LinearGradient>
        {tabs.map((t) => (
          <Pressable
            key={t.key}
            accessibilityRole="tab"
            accessibilityLabel={t.meta.title}
            accessibilityState={{ selected: t.focused }}
            onPress={t.onPress}
            style={{
              width: 60,
              minHeight: 60,
              borderRadius: radius.md,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              backgroundColor: t.focused ? alpha(c.text, 0.07) : 'transparent',
              borderWidth: t.focused ? 1 : 0,
              borderColor: d.hairline,
            }}>
            <Icon name={t.meta.icon} size={22} color={t.focused ? area[t.meta.area].text : c.textMuted} strokeWidth={t.focused ? 2 : 1.75} />
            <T v="caption" color={t.focused ? area[t.meta.area].text : c.textMuted} style={{ fontSize: 10.5, textTransform: 'none', letterSpacing: 0 }} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>
              {t.meta.title}
            </T>
          </Pressable>
        ))}
        <View style={{ flex: 1 }} />
        <IconButton icon="sliders" label="Ayarlar" onPress={() => router.push('/settings')} />
      </View>
    </View>
  );
}
