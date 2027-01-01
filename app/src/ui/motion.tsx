/**
 * Ortak animasyon yardımcıları (H18 canlı tasarım): yaylanan düğme, sayarak artan sayı, sırayla
 * beliren kartlar, ekran girişi, ödül "pop". Tümü cihazın "hareketi azalt" ayarına uyar:
 * azaltılmışsa animasyon yok, son durum anında gösterilir.
 */
import { ReactNode, useEffect, useRef, useState } from 'react';
import { Pressable, PressableProps, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { countUpAt, PRESS_SCALE, SPRINGS, staggerDelay } from '../lib/anim';
import { funMotion, motion } from '../theme/tokens';

export { useReducedMotion };

/** Sayarak artan sayı; hedef değişince önceki değerden devam eder. */
export function useCountUp(target: number, ms = 600): number {
  const reduced = useReducedMotion();
  const [v, setV] = useState(reduced ? target : 0);
  const from = useRef(reduced ? target : 0);
  useEffect(() => {
    if (reduced) {
      from.current = target;
      return setV(target);
    }
    const start = Date.now();
    const base = from.current;
    const id = setInterval(() => {
      const k = (Date.now() - start) / ms;
      const cur = countUpAt(base, target, k);
      setV(cur);
      from.current = cur;
      if (k >= 1) clearInterval(id);
    }, 30);
    return () => clearInterval(id);
  }, [target, ms, reduced]);
  return v;
}

/** Basınca hafifçe küçülen, bırakınca yaylanan dokunulabilir alan. */
const OUTER_KEYS = ['flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'width', 'minWidth', 'maxWidth', 'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical', 'position', 'top', 'left', 'right', 'bottom', 'zIndex'] as const;
function splitLayout(st: ViewStyle): { outer: ViewStyle; inner: ViewStyle } {
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = { ...st };
  for (const k of OUTER_KEYS) {
    if (k in inner) {
      outer[k] = inner[k];
      delete inner[k];
    }
  }
  // Dış kutu genişlik aldıysa içteki görünüm de onu doldursun.
  if ('flex' in outer || 'flexGrow' in outer || 'width' in outer || 'flexBasis' in outer || outer.alignSelf === 'stretch') inner.flexGrow = 1;
  return { outer: outer as ViewStyle, inner: inner as ViewStyle };
}

export function PressableScale({ style, children, onPressIn, onPressOut, ...rest }: PressableProps & { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const reduced = useReducedMotion();
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  // Yerleşim anahtarları dıştaki Pressable'a gider (satır içinde flex:1 vb. çalışsın), görünüm içteki katmana.
  const { outer, inner } = splitLayout(StyleSheet.flatten(style) ?? {});
  return (
    <Pressable
      {...rest}
      style={outer}
      onPressIn={(e) => {
        if (!reduced) s.value = withSpring(PRESS_SCALE, SPRINGS.press);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (!reduced) s.value = withSpring(1, SPRINGS.press);
        onPressOut?.(e);
      }}
    >
      <Animated.View style={[inner, a]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Liste/kart girişi: i. öğe sırayla aşağıdan belirir. `entering` propuna verilir. (Test ortamında yok.) */
export const enterStagger = (i: number) => FadeInDown?.delay(staggerDelay(i)).duration(motion.slow).reduceMotion(ReduceMotion.System);

/** Kısa solma girişi (ifade/ekran değişimi). */
export const enterFade = (ms: number = motion.base) => FadeIn?.duration(ms).reduceMotion(ReduceMotion.System);

/** Sırayla beliren sarmalayıcı: <Stagger i={2}>…</Stagger>. */
export function Stagger({ i, style, children }: { i: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <Animated.View entering={enterStagger(i)} style={style}>
      {children}
    </Animated.View>
  );
}

/** `trigger` her değiştiğinde kısa bir "pop" (ödül, kombo, rozet). */
export function usePop(trigger: unknown) {
  const reduced = useReducedMotion();
  const s = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduced) return;
    s.value = withSequence(withSpring(1.15, SPRINGS.pop), withSpring(1, SPRINGS.settle));
  }, [trigger, reduced, s]);
  return useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
}

/** Yanlışta sarsıntı (funMotion.shake: ±6 dp, 3 döngü, 240 ms). `shake()` çağır, `style`'ı ver. */
export function useShake() {
  const reduced = useReducedMotion();
  const x = useSharedValue(0);
  const { translateX: dx, cycles, duration } = funMotion.shake;
  const step = duration / (cycles * 2);
  const shake = () => {
    if (reduced) return;
    const seq = [];
    for (let i = 0; i < cycles; i++) seq.push(withTiming(dx, { duration: step }), withTiming(-dx, { duration: step }));
    x.value = withSequence(...seq, withTiming(0, { duration: step }));
  };
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return { shake, style };
}
