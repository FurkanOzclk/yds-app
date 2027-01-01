import { createContext, ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useColorScheme, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import type { ThemePref } from '../db/types';
import { navMode, NavMode, sizeClass, SizeClass } from '../lib/layout';
import { resolveTheme } from '../lib/theme';
import { AreaName, areaColors, colors, ColorTokens, depth, DepthTokens, FamilyColor, GameModeName, gameModeColors, Gradient, GradientName, gradients, gutter, mascot, motion, ThemeName } from './tokens';

export * from './tokens';

export interface MascotColors {
  body: readonly [string, string];
  limb: readonly [string, string];
  blush: string;
  spark: readonly [string, string, string];
}

interface ThemeValue {
  name: ThemeName;
  dark: boolean;
  c: ColorTokens;
  d: DepthTokens;
  g: Record<GradientName, Gradient>;
  /** H18: alan ve oyun renk aileleri, maskot renkleri. */
  area: Record<AreaName, FamilyColor>;
  mode: Record<GameModeName, FamilyColor>;
  m: MascotColors;
}

const make = (name: ThemeName): ThemeValue => ({
  name,
  dark: name === 'dark',
  c: colors[name],
  d: depth[name],
  g: gradients[name],
  area: areaColors[name],
  mode: gameModeColors[name],
  m: mascot[name],
});

const ThemeCtx = createContext<ThemeValue>(make('dark'));

/**
 * Tema: profil tercihi (Koyu · Açık · Sistem). Değişim anında uygulanır; eski zemin rengi
 * `motion.base` (240 ms) içinde solarak çapraz geçiş verir. "Hareketi azalt"ta anında.
 */
export function ThemeProvider({ pref, children }: { pref: ThemePref; children: ReactNode }) {
  const system = useColorScheme();
  const name = resolveTheme(pref, system);
  const value = useMemo(() => make(name), [name]);
  const reduced = useReducedMotion();
  const prev = useRef(name);
  const [fadeColor, setFadeColor] = useState<string | null>(null);
  const o = useSharedValue(0);

  useEffect(() => {
    if (prev.current === name) return;
    const old = colors[prev.current].bg;
    prev.current = name;
    if (reduced) return;
    setFadeColor(old);
    o.value = 1;
    o.value = withTiming(0, { duration: motion.base, easing: Easing.out(Easing.quad) });
    const t = setTimeout(() => setFadeColor(null), motion.base + 40);
    return () => clearTimeout(t);
  }, [name, reduced, o]);

  const fade = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <ThemeCtx.Provider value={value}>
      <View style={{ flex: 1, backgroundColor: value.c.bg }}>
        {children}
        {fadeColor ? (
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: fadeColor }, fade]} />
        ) : null}
      </View>
    </ThemeCtx.Provider>
  );
}

export const useTheme = () => useContext(ThemeCtx);

/**
 * Alan bağlamı (§11.1): bir alanın ekranında birincil düğme, ilerleme, halka ve seçili kontur
 * `gradients.hero` yerine o alanın gradyanını kullanır. Oyun ekranları `mode` verir.
 */
type AreaKey = { area?: AreaName; mode?: GameModeName };
const AreaCtx = createContext<AreaKey>({});
export function AreaProvider({ area, mode, children }: AreaKey & { children: ReactNode }) {
  const v = useMemo(() => ({ area, mode }), [area, mode]);
  const base = useContext(ThemeCtx);
  // Alan ekranında vurgu (accent, accentSoft) ve hero gradyanı o alanın ailesinden gelir;
  // böylece mevcut bileşenlerdeki vurgular da alan rengini alır (AA: metinde `text`, zeminde `soft`).
  const themed = useMemo(() => {
    const f = mode ? base.mode[mode] : area ? base.area[area] : null;
    if (!f) return base;
    return {
      ...base,
      c: { ...base.c, accent: f.text, accentSoft: f.soft },
      g: { ...base.g, hero: { ...base.g.hero, colors: f.gradient, text: f.onSolid } },
    };
  }, [base, area, mode]);
  return (
    <ThemeCtx.Provider value={themed}>
      <AreaCtx.Provider value={v}>{children}</AreaCtx.Provider>
    </ThemeCtx.Provider>
  );
}
/** Geçerli alanın renk ailesi (yoksa null → hero). */
export function useArea(): FamilyColor | null {
  const { area, mode } = useContext(AreaCtx);
  const t = useTheme();
  return mode ? t.mode[mode] : area ? t.area[area] : null;
}
/** Vurgu gradyanı: alan gradyanı ya da hero; `fg` gradyan üstü metin/ikon rengi. */
export function useAccent(): { colors: [string, string]; fg: string; text: string; soft: string; solid: string } {
  const a = useArea();
  const { g, c } = useTheme();
  return a
    ? { colors: a.gradient, fg: a.onSolid, text: a.text, soft: a.soft, solid: a.solid }
    : { colors: g.hero.colors, fg: g.hero.text, text: c.accent, soft: c.accentSoft, solid: c.accent };
}

/** Hex rengi saydamlıkla (tasarımdaki "%5 metin rengi" gibi türetilmiş tonlar için). */
export function alpha(hex: string, a: number): string {
  const h = hex.replace('#', '');
  if (h.length !== 6) return hex;
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export interface LayoutInfo {
  width: number;
  height: number;
  sc: SizeClass;
  nav: NavMode;
  gutter: number;
  landscape: boolean;
  fontScale: number;
}

export function useLayout(): LayoutInfo {
  const { width, height, fontScale } = useWindowDimensions();
  const sc = sizeClass(width);
  return {
    width,
    height,
    sc,
    nav: navMode(width, height),
    gutter: gutter[sc],
    landscape: width > height,
    fontScale,
  };
}

/** Yüzen sekme çubuğunun altında bırakılacak içerik dolgusu (sekme ekranlarında > 0). */
export const TabInsetContext = createContext(0);
export const useTabInset = () => useContext(TabInsetContext);

/** Ekranı bir alana bağlar (§11.1): `export default withArea('word', Screen)`. */
export function withArea<P extends object>(area: AreaName, C: (p: P) => ReactNode) {
  const W = (p: P) => (
    <AreaProvider area={area}>
      <C {...p} />
    </AreaProvider>
  );
  W.displayName = `withArea(${area})`;
  return W;
}
