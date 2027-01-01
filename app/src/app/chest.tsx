import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useApp } from '../state/app';
import { AreaProvider, layout, space, useTheme } from '../theme';
import { ChestArt } from '../ui/fun';
import { Confetti, feedback } from '../ui/game';
import { Icon } from '../ui/Icon';
import { Button, GradientText, Screen, T, Tile } from '../ui/kit';
import { Stagger, useCountUp } from '../ui/motion';
import { withProfile } from '../ui/withProfile';
import { Yay } from '../ui/Yay';

/** Günün sandığı (§11): kapak 300 ms yaylı açılır, ardından konfeti + Yay cheer + XP sayacı. */
function Chest() {
  const app = useApp();
  const { c, d, area } = useTheme();
  const q = area.quest;
  const reduced = useReducedMotion();
  const [xp, setXp] = useState<number | null>(null);
  const [opened, setOpened] = useState(false);
  const quests = app.quests();
  const lift = useSharedValue(0);
  const shown = useCountUp(xp ?? 0, 900);

  useEffect(() => {
    (async () => {
      const got = await app.openChest();
      // Zaten açıldıysa (geri gelindi) kaydedilen XP'yi göster.
      const v = got ?? (quests.chest.opened ? quests.chest.xp : null);
      if (v === null) return router.back();
      setXp(v);
      if (reduced) return setOpened(true);
      lift.value = withSequence(withTiming(-6, { duration: 120 }), withSpring(-18, { damping: 9, stiffness: 200, reduceMotion: ReduceMotion.System }));
      setTimeout(() => {
        setOpened(true);
        if (got !== null) feedback('chest', app.settings);
      }, 300);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const chestStyle = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }] }));

  return (
    <AreaProvider area="quest">
      <Screen maxWidth={layout.readingMaxWidth} backdrop={opened ? <Confetti /> : null}>
        <View style={{ alignItems: 'center', gap: space.sm, marginTop: space.xxl }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.md }}>
            <Animated.View style={chestStyle}>
              <ChestArt size={150} state={opened ? 'open' : 'ready'} />
            </Animated.View>
            {opened ? <Yay mood="cheer" size={104} bounce={xp} /> : <View style={{ width: 104 }} />}
          </View>
          <T v="caption" style={{ marginTop: space.lg }}>
            Günün sandığı
          </T>
          <T v="display" accessibilityRole="header">
            {opened ? 'Sandık senin' : 'Açılıyor…'}
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, opacity: opened ? 1 : 0 }}>
            <GradientText text={`+${shown}`} colors={q.gradient} />
            <T v="title" color={c.textMuted} style={{ marginBottom: space.md }}>
              XP
            </T>
          </View>
        </View>
        <Tile style={{ marginTop: space.lg, paddingVertical: space.sm }}>
          {quests.quests.map((x, i) => (
            <Stagger key={x.kind} i={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderBottomWidth: i === quests.quests.length - 1 ? 0 : 1, borderBottomColor: d.hairline }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: q.solid, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="check" size={16} color={q.onSolid} strokeWidth={2.5} />
              </View>
              <T v="body" style={{ flex: 1 }}>
                {x.title}
              </T>
              <T v="label" color={c.textMuted}>
                +10
              </T>
            </Stagger>
          ))}
        </Tile>
        <T v="body" color={c.textMuted} style={{ textAlign: 'center', marginVertical: space.lg }}>
          Üç görevin hepsi tamam. Yarın yeni görevler seni bekliyor.
        </T>
        <Button kind="accent" title="Harika, devam" onPress={() => (router.canGoBack() ? router.back() : router.replace('/today'))} />
      </Screen>
    </AreaProvider>
  );
}

export default withProfile(Chest);
