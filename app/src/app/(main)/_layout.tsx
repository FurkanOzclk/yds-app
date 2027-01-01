import { Redirect, Tabs } from 'expo-router';
import { useEffect } from 'react';
import { ensureVoice } from '../../audio/player';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../state/app';
import { layout, TabInsetContext, useLayout, useTheme } from '../../theme';
import { FloatingRail, FloatingTabBar, TAB_ICONS } from '../../ui/TabBar';

/** compact ve medium dikey: yüzen hap sekme çubuğu; medium yatay ve expanded: yüzen ray (§3). */
export default function MainLayout() {
  const app = useApp();
  const { c } = useTheme();
  const { nav } = useLayout();
  const insets = useSafeAreaInsets();
  const pid = app.profile?.id;
  // H17: ilk açılışta en iyi internetsiz en-US TTS sesi (profil başına bir kez).
  useEffect(() => {
    if (pid) ensureVoice(app.settings, (id) => app.updateSetting('ttsVoice', id)).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pid]);
  if (!app.profile) return <Redirect href="/" />;
  const rail = nav === 'rail';
  // Yüzen çubuğun altında içerik dolgusu: tabBarHeight + 32 (+ alt güvenli alan).
  const inset = rail ? 0 : layout.tabBarHeight + 32 + layout.tabBarFloatingBottom + insets.bottom;
  return (
    <TabInsetContext.Provider value={inset}>
      <Tabs
        tabBar={(p) => (rail ? <FloatingRail {...p} /> : <FloatingTabBar {...p} />)}
        screenOptions={{
          headerShown: false,
          tabBarPosition: rail ? 'left' : 'bottom',
          sceneStyle: { backgroundColor: c.bg },
        }}>
        {Object.entries(TAB_ICONS).map(([name, t]) => (
          <Tabs.Screen key={name} name={name} options={{ title: t.title }} />
        ))}
      </Tabs>
    </TabInsetContext.Provider>
  );
}
