/**
 * Maskot Yay (design/mascot/mascot.js → react-native-svg, birebir). 5 ifade; göz kırpma, zıplama,
 * sallanma (funMotion.mascot). "Hareketi azalt"ta yalnızca statik ifade. Gradyan id'leri useId ile benzersiz.
 */
import { memo, ReactNode, useEffect, useId, useState } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polyline, Stop, Text as SvgText } from 'react-native-svg';
import { MASCOT_NAME } from '../lib/motivation';
import { enterFade } from './motion';
import { funMotion, MascotColors, useTheme } from '../theme';

export type YayMood = 'happy' | 'proud' | 'sleepy' | 'thinking' | 'cheer';
export const YAY_MOODS: YayMood[] = ['happy', 'proud', 'sleepy', 'thinking', 'cheer'];
const INK = '#0B0B0F';
const WHITE = '#FFFFFF';
const MOOD_TR: Record<YayMood, string> = { happy: 'mutlu', proud: 'gururlu', sleepy: 'uykulu', thinking: 'düşünceli', cheer: 'sevinçli' };

/** motivation.json `mood` → ifade (bilinmeyen → happy). */
export const asMood = (m: string | undefined): YayMood => ((YAY_MOODS as string[]).includes(m ?? '') ? (m as YayMood) : 'happy');

function Face({ e, blink }: { e: YayMood; blink: boolean }) {
  const ex1 = 50, ex2 = 70, ey = 72, mx = 60, my = 85;
  const line = { fill: 'none', stroke: INK, strokeWidth: 3, strokeLinecap: 'round' as const };
  const openEye = (x: number, dx = 0, dy = 0) =>
    blink ? (
      <Path key={x} d={`M${x - 5.5} ${ey} L${x + 5.5} ${ey}`} {...line} />
    ) : (
      <G key={x}>
        <Ellipse cx={x} cy={ey} rx={6.5} ry={7.5} fill={WHITE} />
        <Circle cx={x + dx} cy={ey + 1 + dy} r={3.8} fill={INK} />
        <Circle cx={x + dx + 1.4} cy={ey - 0.6 + dy} r={1.3} fill={WHITE} />
      </G>
    );
  const happyArc = (x: number) => <Path key={x} d={`M${x - 5.5} ${ey + 2} Q${x} ${ey - 5} ${x + 5.5} ${ey + 2}`} {...line} />;
  const sleepArc = (x: number) => <Path key={x} d={`M${x - 5.5} ${ey} Q${x} ${ey + 4.5} ${x + 5.5} ${ey}`} {...line} />;
  const cheeks = (blush: string) => (
    <>
      <Ellipse cx={ex1 - 3} cy={ey + 10} rx={4.5} ry={2.6} fill={blush} opacity={0.55} />
      <Ellipse cx={ex2 + 3} cy={ey + 10} rx={4.5} ry={2.6} fill={blush} opacity={0.55} />
    </>
  );
  const BL = '#F472B6';
  switch (e) {
    case 'happy':
      return <>{openEye(ex1)}{openEye(ex2)}<Path d={`M${mx - 7} ${my} Q${mx} ${my + 7} ${mx + 7} ${my}`} {...line} /></>;
    case 'proud':
      return <>{happyArc(ex1)}{happyArc(ex2)}{cheeks(BL)}<Path d={`M${mx - 9} ${my - 1} Q${mx} ${my + 9} ${mx + 9} ${my - 1}`} {...line} /></>;
    case 'sleepy':
      return <>{sleepArc(ex1)}{sleepArc(ex2)}<Ellipse cx={mx} cy={my + 2} rx={2.6} ry={3.2} fill={INK} /></>;
    case 'thinking':
      return <>{openEye(ex1, 2, -2.5)}{openEye(ex2, 2, -2.5)}<Path d={`M${mx - 5} ${my + 2} L${mx + 6} ${my - 1}`} {...line} /></>;
    case 'cheer':
      return (
        <>
          {happyArc(ex1)}{happyArc(ex2)}{cheeks(BL)}
          <Path d={`M${mx - 8} ${my - 1} Q${mx} ${my + 13} ${mx + 8} ${my - 1} Z`} fill={INK} />
          <Path d={`M${mx - 4} ${my + 6} Q${mx} ${my + 3} ${mx + 4} ${my + 6} Q${mx} ${my + 10} ${mx - 4} ${my + 6} Z`} fill={BL} />
        </>
      );
  }
}

const spark = (x: number, y: number, r: number, c: string, k: string) => (
  <Path key={k} d={`M${x} ${y - r} Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r} Z`} fill={c} />
);

const ARMS: Record<YayMood, string[]> = {
  happy: ['42,62 26,34', '78,62 94,34'],
  cheer: ['42,60 20,16', '78,60 100,16'],
  proud: ['44,70 14,74 30,96', '76,70 106,74 90,96'],
  sleepy: ['36,72 30,96', '84,72 90,96'],
  thinking: ['36,72 30,96', '86,82 96,100 76,104'],
};

/** Saf çizim (animasyonsuz); testlerde ve statik kullanımda. */
export const YayArt = memo(function YayArt({ mood, size, m, bg, ink, muted, blink = false }: { mood: YayMood; size: number; m: MascotColors; bg: string; ink: string; muted: string; blink?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const G1 = `url(#yb${id})`;
  const L = `url(#yl${id})`;
  const front = mood === 'sleepy' || mood === 'thinking';
  const arms = ARMS[mood].map((pts, i) => (
    <G key={i}>
      <Polyline points={pts} fill="none" stroke={bg} strokeWidth={17} strokeLinecap="round" strokeLinejoin="round" />
      <Polyline points={pts} fill="none" stroke={L} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
    </G>
  ));
  const hands = mood === 'cheer' ? [[20, 16], [100, 16]] : mood === 'happy' ? [[26, 34], [94, 34]] : [];
  const tilt = mood === 'sleepy' ? 'rotate(-4 60 76)' : mood === 'thinking' ? 'rotate(3 60 76)' : undefined;
  let extra: ReactNode = null;
  if (mood === 'cheer') extra = [spark(14, 34, 6, m.spark[0], 'a'), spark(106, 36, 5, m.spark[1], 'b'), spark(60, 10, 4, m.spark[2], 'c')];
  if (mood === 'proud') extra = [spark(98, 22, 7, m.spark[0], 'a'), spark(20, 26, 4, m.spark[1], 'b')];
  if (mood === 'sleepy')
    extra = (
      <>
        <SvgText x={88} y={30} fontWeight="700" fontSize={11} fill={muted}>z</SvgText>
        <SvgText x={96} y={21} fontWeight="700" fontSize={8} fill={muted} opacity={0.7}>z</SvgText>
      </>
    );
  if (mood === 'thinking')
    extra = (
      <>
        <Circle cx={84} cy={26} r={2} fill={muted} />
        <Circle cx={91} cy={22} r={2.6} fill={muted} />
        <Circle cx={99} cy={17} r={3.2} fill={muted} />
      </>
    );
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <Defs>
        <LinearGradient id={`yb${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={m.body[0]} />
          <Stop offset="1" stopColor={m.body[1]} />
        </LinearGradient>
        <LinearGradient id={`yl${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={m.limb[0]} />
          <Stop offset="1" stopColor={m.limb[1]} />
        </LinearGradient>
      </Defs>
      <Ellipse cx={60} cy={110} rx={26} ry={3.5} fill={ink} opacity={0.18} />
      {front ? null : arms}
      {hands.map(([x, y]) => (
        <Circle key={x} cx={x} cy={y} r={7} fill={L} />
      ))}
      <G transform={tilt}>
        <Ellipse cx={60} cy={76} rx={28} ry={29} fill={G1} />
        <Ellipse cx={52} cy={104} rx={8} ry={4.5} fill={L} />
        <Ellipse cx={68} cy={104} rx={8} ry={4.5} fill={L} />
        <Ellipse cx={51} cy={60} rx={10} ry={5} fill={WHITE} opacity={0.18} />
        <Face e={mood} blink={blink} />
      </G>
      {front ? arms : null}
      {extra}
    </Svg>
  );
});

/**
 * Animasyonlu Yay. `bounce` değiştiğinde bir kez zıplar (kutlama); ifade değişince 150 ms solma + zıplama.
 * Sallanma yalnızca happy/cheer'da, 10 sn sonra durur. Göz kırpma 3–6 sn arası (sleepy hariç, açık gözlerde).
 */
export function Yay({ mood = 'happy', size = 56, bounce }: { mood?: YayMood; size?: number; bounce?: unknown }) {
  const { m, c } = useTheme();
  const reduced = useReducedMotion();
  const [blink, setBlink] = useState(false);
  const y = useSharedValue(0);
  const rot = useSharedValue(0);
  const mm = funMotion.mascot;

  useEffect(() => {
    if (reduced) return;
    y.value = withSequence(withSpring(mm.bounce.translateY, mm.bounce.spring), withSpring(0, mm.bounce.spring));
  }, [mood, bounce, reduced, y, mm]);

  useEffect(() => {
    if (reduced || (mood !== 'happy' && mood !== 'cheer')) {
      cancelAnimation(rot);
      rot.value = withTiming(0, { duration: 200 });
      return;
    }
    const half = mm.sway.period / 4;
    rot.value = withSequence(
      withTiming(mm.sway.degrees, { duration: half }),
      withRepeat(withSequence(withTiming(-mm.sway.degrees, { duration: half * 2 }), withTiming(mm.sway.degrees, { duration: half * 2 })), -1, false),
    );
    const t = setTimeout(() => {
      cancelAnimation(rot);
      rot.value = withTiming(0, { duration: 300 });
    }, mm.sway.stopAfter);
    return () => {
      clearTimeout(t);
      cancelAnimation(rot);
    };
  }, [mood, reduced, rot, mm]);

  useEffect(() => {
    if (reduced || mood === 'sleepy' || mood === 'proud' || mood === 'cheer') return;
    let alive = true;
    let t: ReturnType<typeof setTimeout>;
    const loop = () => {
      t = setTimeout(() => {
        if (!alive) return;
        setBlink(true);
        t = setTimeout(() => {
          setBlink(false);
          loop();
        }, mm.blink.duration);
      }, mm.blink.intervalMin + Math.random() * (mm.blink.intervalMax - mm.blink.intervalMin));
    };
    loop();
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [mood, reduced, mm]);

  const a = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { rotate: `${rot.value}deg` }] }));
  const art = <YayArt mood={mood} size={size} m={m} bg={c.bg} ink={c.text} muted={c.textMuted} blink={blink} />;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${MASCOT_NAME}, ${MOOD_TR[mood]}`} style={{ width: size, height: size }}>
      <Animated.View style={a}>
        <Animated.View key={mood} entering={enterFade(150)}>
          {art}
        </Animated.View>
      </Animated.View>
    </View>
  );
}
