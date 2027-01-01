import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { alpha, celebration, GradientName, space, useTheme } from '../theme';
import { playSfx } from '../audio/sfx';
import { Icon } from './Icon';
import { T } from './kit';

export function Gradient({
  name,
  style,
  children,
}: {
  name: GradientName;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const { g: all } = useTheme();
  const g = all[name];
  return (
    <LinearGradient colors={g.colors} start={g.start} end={g.end} style={style}>
      {children}
    </LinearGradient>
  );
}

/** XP çipi (§3): ikon `xp`, metin `xpText`; 28 dp hap, %5 dolgu + hairline. */
export function XpPill({ xp, label }: { xp?: number; label?: string }) {
  const { c, d } = useTheme();
  return (
    <View
      style={{
        minHeight: 28,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: alpha(c.text, 0.05),
        borderWidth: 1,
        borderColor: d.hairline,
        borderRadius: 999,
        paddingHorizontal: space.md,
      }}>
      <Icon name="sparkles" size={13} color={c.xp} />
      <T v="label" color={c.xpText} style={{ fontSize: 12, fontVariant: ['tabular-nums'] }}>
        {label ?? `+${xp}`}
      </T>
    </View>
  );
}

/** Seviye ilerleme çubuğu: 4 dp, `hero` gradyan, dolum 600 ms. */
export function XpBar({ fraction }: { fraction: number; onGradientBg?: boolean }) {
  const { c } = useTheme();
  const reduced = useReducedMotion();
  const w = useSharedValue(reduced ? fraction : 0);
  useEffect(() => {
    w.value = reduced
      ? fraction
      : withTiming(fraction, { duration: celebration.ringFill.durationMs, easing: Easing.out(Easing.cubic) });
  }, [fraction, reduced, w]);
  const style = useAnimatedStyle(() => ({ width: `${Math.max(0, Math.min(1, w.value)) * 100}%` }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ now: Math.round(fraction * 100), min: 0, max: 100 }}
      style={{ height: 4, borderRadius: 2, backgroundColor: alpha(c.text, 0.09), overflow: 'hidden' }}>
      <Animated.View style={[{ height: 4, borderRadius: 2, overflow: 'hidden' }, style]}>
        <Gradient name="hero" style={{ flex: 1 }} />
      </Animated.View>
    </View>
  );
}

/** Rozet/seviye/kombo hapı: ölçek 0.6→1 yay. "Hareketi azalt"ta anında. */
export function Pop({ children, trigger }: { children: ReactNode; trigger?: unknown }) {
  const reduced = useReducedMotion();
  const s = useSharedValue(reduced ? 1 : 0.6);
  useEffect(() => {
    if (reduced) {
      s.value = 1;
      return;
    }
    s.value = 0.6;
    s.value = withSpring(1, celebration.popSpring);
  }, [trigger, reduced, s]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** "+4 XP" hapı 28 dp yükselip solar (700 ms). `id` değişince yeniden oynar. */
export function XpFloat({ xp, id }: { xp: number; id: number }) {
  const { c } = useTheme();
  const reduced = useReducedMotion();
  const y = useSharedValue(0);
  const o = useSharedValue(0);
  useEffect(() => {
    if (!xp || reduced) return;
    const cfg = { duration: celebration.xpFloat.durationMs, easing: Easing.out(Easing.cubic) };
    y.value = 0;
    o.value = 1;
    y.value = withTiming(-celebration.xpFloat.riseDp, cfg);
    o.value = withDelay(250, withTiming(0, { duration: celebration.xpFloat.durationMs - 250 }));
  }, [id, xp, reduced, y, o]);
  const style = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateY: y.value }] }));
  if (!xp || reduced) return null;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', alignSelf: 'center', top: -8 }, style]}>
      <XpPill xp={xp} />
    </Animated.View>
  );
}

/** Doğru cevapta hafif ölçek 1→1.02→1 (400 ms). */
export function useCorrectPulse() {
  const reduced = useReducedMotion();
  const s = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  const play = () => {
    if (reduced) return;
    const half = celebration.correctGlow.durationMs / 2;
    s.value = withSequence(
      withTiming(1.02, { duration: half, easing: Easing.out(Easing.quad) }),
      withTiming(1, { duration: half, easing: Easing.out(Easing.quad) }),
    );
  };
  return { style, play };
}

function Particle({ i, width, height, colors }: { i: number; width: number; height: number; colors: string[] }) {
  const conf = celebration.confetti;
  const p = useMemo(() => {
    const r = (k: number) => {
      const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    const angle = (r(1) * 120 - 60) * (Math.PI / 180);
    return {
      x0: width / 2 + (r(2) - 0.5) * width * 0.3,
      dx: Math.sin(angle) * width * 0.6,
      delay: r(3) * 300,
      rot: r(4) * 720 - 360,
      color: colors[i % colors.length],
      w: 6 + r(5) * 6,
    };
  }, [i, width, colors]);
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(p.delay, withTiming(1, { duration: conf.durationMs, easing: Easing.out(Easing.cubic) }));
  }, [p.delay, conf.durationMs, t]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - t.value * 0.3,
    transform: [
      { translateX: p.x0 + p.dx * t.value },
      { translateY: -20 + (height + 40) * t.value },
      { rotate: `${p.rot * t.value}deg` },
    ],
  }));
  return (
    <Animated.View
      style={[{ position: 'absolute', left: 0, top: 0, width: p.w, height: p.w * 0.5, borderRadius: 2, backgroundColor: p.color }, style]}
    />
  );
}

/** Gün tamamlandı konfetisi (40 parçacık, 1800 ms). "Hareketi azalt"ta hiç çizilmez. */
export function Confetti() {
  const reduced = useReducedMotion();
  const { area } = useTheme();
  // H18: konfeti tüm alan renklerinden (§11.1 çok renkli).
  const colors = useMemo(() => Object.values(area).map((f) => f.solid), [area]);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  if (reduced) return null;
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {size
        ? Array.from({ length: celebration.confetti.particles }, (_, i) => <Particle key={i} i={i} width={size.w} height={size.h} colors={colors} />)
        : null}
    </View>
  );
}

/** Titreşim (§7.6). Ayarlardan kapatılabilir; yanlış cevapta yok. */
export function haptic(kind: 'correct' | 'success', enabled: boolean) {
  if (!enabled) return;
  if (kind === 'correct') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

/** Kombo çipi (§3): alev ikonu + "N doğru" (`streak` rengi); 3'ten az doğruda görünmez. */
export function ComboChip({ combo, min }: { combo: number; min: number }) {
  const { c, d } = useTheme();
  if (combo < min) return null;
  return (
    <Pop trigger={combo}>
      <View
        accessible
        accessibilityLabel={`${combo} doğru art arda`}
        style={{ minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space.md, borderRadius: 999, borderWidth: 1, borderColor: d.hairline, backgroundColor: alpha(c.streak, 0.12) }}>
        <Icon name="flame" size={13} color={c.streak} />
        <T v="label" color={c.streak} style={{ fontSize: 12, fontVariant: ['tabular-nums'] }}>
          {combo} doğru
        </T>
      </View>
    </Pop>
  );
}

/** Kutlama/geri bildirim: titreşim + efekt sesi (ikisi de Ayarlar'dan kapatılabilir). */
export function feedback(kind: 'correct' | 'wrong' | 'success' | 'chest' | 'tap', s: { haptics: boolean; sfx: boolean }) {
  if (kind === 'correct') {
    haptic('correct', s.haptics);
    playSfx('correct', s.sfx);
  } else if (kind === 'wrong') {
    playSfx('wrong', s.sfx);
  } else if (kind === 'tap') {
    playSfx('tap', s.sfx);
  } else {
    haptic('success', s.haptics);
    playSfx(kind === 'chest' ? 'chest' : 'win', s.sfx);
  }
}
