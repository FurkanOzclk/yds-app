/**
 * Tasarım v3 ("Obsidiyen") arayüz kiti. Stil yalnızca belirteçlerden (colors, depth, gradients,
 * typography, space, radius, layout); ekran bazında sabit görsel değer yok.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode, useId, useState } from 'react';
import {
  KeyboardAvoidingView,
  PixelRatio,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextProps,
  View,
  ViewStyle,
} from 'react-native';
import { Edge, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import {
  alpha,
  elevation,
  FamilyColor,
  layout,
  maxFontSizeMultiplier,
  radius,
  space,
  typography,
  useLayout,
  useAccent,
  useArea,
  useTabInset,
  useTheme,
} from '../theme';
import { Icon, IconName } from './Icon';

type Variant = keyof typeof typography;
const NUMERALS: Variant[] = ['numeralXL', 'numeralL'];

export function T({
  v = 'body',
  color,
  style,
  children,
  ...rest
}: TextProps & { v?: Variant; color?: string; children?: ReactNode }) {
  const { c } = useTheme();
  return (
    <Text
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[
        typography[v],
        v === 'caption' ? { textTransform: 'uppercase' } : null,
        NUMERALS.includes(v) ? { fontVariant: ['tabular-nums'] } : null,
        { color: color ?? (v === 'caption' ? c.textMuted : c.text) },
        style,
      ]}
      {...rest}>
      {children}
    </Text>
  );
}

/** Büyük rakam (numeralXL) için `hero` gradyanlı metin (SVG). Ekran okuyucuya düz metin. */
export function GradientText({ text, v = 'numeralXL', colors }: { text: string; v?: Variant; colors?: readonly [string, string] }) {
  const { g } = useTheme();
  const gc = colors ?? g.hero.colors;
  const id = useId().replace(/:/g, '');
  const t = typography[v];
  const scale = Math.min(PixelRatio.getFontScale(), maxFontSizeMultiplier);
  const fs = t.fontSize * scale;
  // Genişlik gizli bir Text ile ölçülür (tahmin rakamlarda fazla boşluk bırakıyordu); ölçüm gelene dek tahmin.
  const [measured, setMeasured] = useState(0);
  const w = measured || Math.ceil(text.length * fs * 0.6 + fs * 0.1);
  const h = Math.ceil(t.lineHeight * scale * 1.05);
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={text} style={{ width: w, height: h }}>
      <Text
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        onLayout={(e) => setMeasured(Math.ceil(e.nativeEvent.layout.width) + 2)}
        style={{ position: 'absolute', opacity: 0, fontSize: fs, fontWeight: t.fontWeight, letterSpacing: t.letterSpacing * scale }}
        allowFontScaling={false}>
        {text}
      </Text>
      <Svg width={w} height={h}>
        <Defs>
          <SvgGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={gc[0]} />
            <Stop offset="1" stopColor={gc[1]} />
          </SvgGradient>
        </Defs>
        <SvgText
          x={0}
          y={fs * 0.86}
          fontSize={fs}
          fontWeight={String(t.fontWeight)}
          letterSpacing={t.letterSpacing * scale}
          fill={`url(#${id})`}>
          {text}
        </SvgText>
      </Svg>
    </View>
  );
}

/** Güvenli alanlı, kaydırılabilir ekran kökü. Sekme ekranlarında yüzen çubuğun altında dolgu bırakır. */
export function Screen({
  children,
  scroll = true,
  edges = ['top', 'left', 'right'],
  maxWidth = layout.readingMaxWidth,
  footer,
  contentStyle,
  backdrop,
}: {
  children: ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  maxWidth?: number | null;
  footer?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  /** Zeminin üstünde, içeriğin altında çizilen katman (alan ışıltısı, konfeti). */
  backdrop?: ReactNode;
}) {
  const { c } = useTheme();
  const { gutter } = useLayout();
  const tabInset = useTabInset();
  // Alt güvenli alan (Android edge-to-edge gezinme/görev çubuğu): kenarlarda yoksa burada eklenir.
  // Yüzen sekme çubuğu varsa onun dolgusu zaten güvenli alanı içerir (çift sayılmaz).
  const insets = useSafeAreaInsets();
  const bottomInset = edges.includes('bottom') ? 0 : insets.bottom;
  const contentBottom = tabInset > 0 ? tabInset : footer ? 0 : bottomInset;
  const inner: ViewStyle = {
    width: '100%',
    maxWidth: maxWidth ?? undefined,
    alignSelf: 'center',
    paddingHorizontal: gutter,
  };
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: c.bg }}>
      {backdrop}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView
            testID="screen-scroll"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingTop: space.lg, paddingBottom: space.lg + contentBottom, flexGrow: 1 }}>
            <View style={[inner, contentStyle]}>{children}</View>
          </ScrollView>
        ) : (
          <View style={[{ flex: 1, paddingBottom: contentBottom }, inner, contentStyle]}>{children}</View>
        )}
        {footer ? <View style={[inner, { paddingTop: space.md, paddingBottom: space.md + (tabInset > 0 ? 0 : bottomInset) }]}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export type ButtonKind = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger';

/**
 * Düğme (§3): 56 dp tam hap. birincil = ters renk; vurgu = `hero` gradyan (ekranda en fazla bir);
 * secondary = %5 metin rengi + hairline; hayalet = saydam + kenar.
 */
export function Button({
  title,
  onPress,
  kind: kindIn = 'primary',
  disabled,
  icon,
  style,
  accessibilityLabel,
}: {
  title: string;
  onPress: () => void;
  kind?: ButtonKind;
  disabled?: boolean;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const { c, d } = useTheme();
  const acc = useAccent();
  // §11.1: alan ekranında birincil düğme alanın gradyanını alır.
  const inArea = !!useArea();
  const kind: ButtonKind = kindIn === 'primary' && inArea ? 'accent' : kindIn;
  const fg = { primary: c.bg, accent: acc.fg, secondary: c.text, ghost: c.text, danger: c.textOnAccent }[kind];
  const bg = { primary: c.text, accent: 'transparent', secondary: alpha(c.text, 0.05), ghost: 'transparent', danger: c.wrong }[kind];
  const content = (
    <>
      {icon ? <Icon name={icon} size={20} color={fg} /> : null}
      <T v="heading" color={fg} style={{ textAlign: 'center', flexShrink: 1 }}>
        {title}
      </T>
    </>
  );
  const row: ViewStyle = {
    minHeight: 56,
    paddingHorizontal: space.xl,
    paddingVertical: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          borderRadius: radius.pill,
          overflow: 'hidden',
          backgroundColor: bg,
          borderWidth: kind === 'ghost' || kind === 'secondary' ? 1 : 0,
          borderColor: kind === 'ghost' ? c.border : d.hairline,
          opacity: disabled ? 0.4 : pressed ? 0.9 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        style,
      ]}>
      {kind === 'accent' ? (
        <LinearGradient colors={acc.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={row}>
          {content}
        </LinearGradient>
      ) : (
        <View style={row}>{content}</View>
      )}
    </Pressable>
  );
}

/** Kutucuk (§3): cardTop→cardBottom dolgu, hairline, üst highlight, yarıçap 24; `spot`'ta sol üstte glow. */
export function Tile({
  children,
  style,
  onPress,
  accessibilityLabel,
  spot,
  glow,
  padding = space.lg,
  radiusOverride,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
  spot?: boolean;
  /** Alan ışıltısı (§11.1): sol üstte bu renkte radyal ışıltı (%26); `spot`'u da açar. */
  glow?: string;
  padding?: number;
  radiusOverride?: number;
}) {
  const { d, dark } = useTheme();
  const gid = useId().replace(/[^a-zA-Z0-9]/g, '');
  if (glow) spot = true;
  const glowRgb = glow ? glow : rgbOf(d.glow);
  const glowA = glow ? (dark ? 0.26 : 0.16) : alphaOf(d.glow);
  const r = radiusOverride ?? layout.tileRadius;
  // Yerleşim stilleri dış kaba, iç düzen (gap, hizalama, yön, dolgu) içeriğe.
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>;
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(flat)) {
    if (/^(margin|flex|width|minWidth|maxWidth|height|minHeight|maxHeight|alignSelf|position|top|left|right|bottom|transform|opacity)/.test(k) && k !== 'flexDirection' && k !== 'flexWrap') outer[k] = v;
    else inner[k] = v;
  }
  if (flat.flex !== undefined) inner.flex = flat.flex;
  const [size, setSize] = useState({ w: 0, h: 0 });
  const body = (
    <LinearGradient
      colors={[d.cardTop, d.cardBottom]}
      onLayout={spot ? (e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height }) : undefined}
      style={[{ flexGrow: 1, borderRadius: r, borderWidth: 1, borderColor: d.hairline, padding, overflow: 'hidden' }, inner as ViewStyle]}>
      {spot && size.w ? (
        <Svg pointerEvents="none" width={size.w} height={size.h} style={{ position: 'absolute', left: 0, top: 0 }}>
          <Defs>
            <RadialGradient id={gid} cx="0" cy="0" rx={size.w * 0.9} ry={size.h * 0.9} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={glowRgb} stopOpacity={glowA} />
              <Stop offset="1" stopColor={glowRgb} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={size.w} height={size.h} fill={`url(#${gid})`} />
        </Svg>
      ) : null}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: r / 2, right: r / 2, height: 1, backgroundColor: d.highlight }} />
      {children}
    </LinearGradient>
  );
  const shadow = dark ? null : elevation[1];
  if (!onPress) return <View style={[{ borderRadius: r }, shadow, outer as ViewStyle]}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [{ borderRadius: r, minHeight: 64 }, shadow, outer as ViewStyle, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
      {body}
    </Pressable>
  );
}

/** "rgba(r,g,b,a)" → "rgb(r,g,b)" ve a (SVG Stop saydamlığı ayrı ister). */
function rgbOf(color: string): string {
  const m = color.match(/rgba?\(([^)]+)\)/);
  if (!m) return color;
  const [r, g, b] = m[1].split(',').map((x) => x.trim());
  return `rgb(${r},${g},${b})`;
}
function alphaOf(color: string): number {
  const m = color.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/);
  return m ? Number(m[1]) : 1;
}

/** Eski ad: tüm yüzeyler artık Tile. */
export const Surface = Tile;

/** Çip (§3): 28 dp hap, %5 dolgu + hairline, 12/500; isteğe bağlı nokta ya da ikon; seçili ters renk. */
export function Chip({
  label,
  selected,
  onPress,
  dot,
  icon,
  iconColor,
  accessibilityLabel,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  dot?: string;
  icon?: IconName;
  iconColor?: string;
  accessibilityLabel?: string;
}) {
  const { c, d } = useTheme();
  const fg = selected ? c.bg : c.text;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: !!selected }}
      disabled={!onPress}
      onPress={onPress}
      hitSlop={onPress ? 10 : undefined}
      style={{
        minHeight: 28,
        paddingHorizontal: space.md,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: selected ? c.text : d.hairline,
        backgroundColor: selected ? c.text : alpha(c.text, 0.05),
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
      }}>
      {dot ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: dot }} /> : null}
      {icon ? <Icon name={icon} size={13} color={iconColor ?? fg} /> : null}
      <T v="label" color={fg} style={{ fontSize: 12, flexShrink: 0 }} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}

export function Row({ children, style, gap = space.sm }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap, alignItems: 'center' }, style]}>{children}</View>;
}

/** Küçük BÜYÜK HARF bölüm etiketi. */
export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <T v="caption" style={{ marginTop: space.xl, marginBottom: space.sm }}>
      {children}
    </T>
  );
}

/** Seviye her yerde nokta + etiket çipi (§3). */
export function LevelBadge({ level }: { level: string | null }) {
  const { c } = useTheme();
  const dot = level && level in c.level ? c.level[level as keyof typeof c.level] : c.textMuted;
  return <Chip label={level ?? '—'} dot={dot} accessibilityLabel={`Seviye ${level ?? 'bilinmiyor'}`} />;
}

/** Halka (§3): SVG, gradyan `hero` çizgi, iz %8 metin rengi, saat 12'den saat yönünde. */
export function ProgressRing({
  value,
  size = 78,
  label,
  center,
  unit,
  children,
  colors: override,
  stroke: strokeOverride,
}: {
  value: number;
  size?: number;
  label: string;
  center?: string;
  unit?: string;
  children?: ReactNode;
  /** Halka gradyanı (varsayılan: alan vurgusu ya da hero). */
  colors?: readonly [string, string];
  stroke?: number;
}) {
  const { c } = useTheme();
  const acc = useAccent();
  const gc = override ?? acc.colors;
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const stroke = strokeOverride ?? (size >= 78 ? 6 : 5);
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <View accessible accessibilityLabel={label} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Defs>
          <SvgGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={gc[0]} />
            <Stop offset="1" stopColor={gc[1]} />
          </SvgGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={alpha(c.text, 0.08)} strokeWidth={stroke} fill="none" />
        {v > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={`url(#${id})`}
            strokeWidth={stroke}
            fill="none"
            strokeDasharray={`${circ} ${circ}`}
            strokeDashoffset={circ * (1 - v)}
            strokeLinecap="round"
          />
        ) : null}
      </Svg>
      {children ?? (
        <View style={{ alignItems: 'center' }}>
          <T v={size >= 78 ? 'title' : 'label'} style={{ fontWeight: '600', fontVariant: ['tabular-nums'] }} maxFontSizeMultiplier={1.2}>
            {center ?? `${Math.round(v * 100)}%`}
          </T>
          {unit ? (
            <T v="caption" style={{ textTransform: 'none', letterSpacing: 0 }} maxFontSizeMultiplier={1.2}>
              {unit}
            </T>
          ) : null}
        </View>
      )}
    </View>
  );
}

/** İlerleme çubuğu (§3): 4 dp hap, iz %9 metin rengi, dolgu `hero` gradyan. */
export function ProgressBar({ value, colors: override, height = 4 }: { value: number; colors?: readonly [string, string]; height?: number }) {
  const { c } = useTheme();
  const acc = useAccent();
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: pct }}
      style={{ flex: 1, height, borderRadius: height / 2, backgroundColor: alpha(c.text, 0.09), overflow: 'hidden' }}>
      <LinearGradient colors={override ?? acc.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${pct}%`, height, borderRadius: height / 2 }} />
    </View>
  );
}

/** Parçalı çubuk (§3 `dash`): eşit 4 dp parçalar, aralık 4. */
export function DashBar({ items, color }: { items: ('full' | 'partial' | 'empty' | 'current')[]; color?: string }) {
  const { c } = useTheme();
  const on = color ?? c.accent;
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {items.map((s, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: 4,
            borderRadius: 2,
            backgroundColor: s === 'full' || s === 'current' ? on : s === 'partial' ? alpha(on.startsWith('#') ? on : c.accent, 0.35) : alpha(c.text, 0.09),
          }}
        />
      ))}
    </View>
  );
}

export function IconButton({
  icon,
  onPress,
  label,
  color,
  plain,
}: {
  icon: IconName;
  onPress: () => void;
  label: string;
  color?: string;
  /** Dolgusuz (yalnızca ikon). */
  plain?: boolean;
}) {
  const { c, d } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.pill,
        backgroundColor: plain ? 'transparent' : alpha(c.text, 0.05),
        borderWidth: plain ? 0 : 1,
        borderColor: d.hairline,
        opacity: pressed ? 0.7 : 1,
      })}>
      <Icon name={icon} size={20} color={color ?? c.text} />
    </Pressable>
  );
}

export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  const { c, d } = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: alpha(c.text, 0.05),
        borderWidth: 1,
        borderColor: d.hairline,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <T v="heading" maxFontSizeMultiplier={1.2}>
        {name.trim().charAt(0).toLocaleUpperCase('tr') || '?'}
      </T>
    </View>
  );
}

export function Banner({ tone = 'warning', children, action }: { tone?: 'warning' | 'wrong' | 'correct'; children: ReactNode; action?: ReactNode }) {
  const { c } = useTheme();
  const fg = { warning: c.warning, wrong: c.wrong, correct: c.correct }[tone];
  const icon: IconName = tone === 'correct' ? 'checkCircle' : tone === 'wrong' ? 'close' : 'help';
  return (
    <Tile padding={space.md}>
      <View style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' }}>
          <Icon name={icon} size={18} color={fg} />
          <T v="label" style={{ flex: 1 }}>
            {children}
          </T>
        </View>
        {action}
      </View>
    </Tile>
  );
}

/** Ters renkli "Sıradaki" kartı (§3): ekrandaki tek birincil eylem. */
export function NextUpCard({ step, title, sub, onPress }: { step: string; title: string; sub: string; onPress: () => void }) {
  const { c, g } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Sıradaki: ${title}. ${sub}`}
      onPress={onPress}
      style={({ pressed }) => ({
        borderRadius: layout.tileRadius,
        backgroundColor: c.text,
        padding: space.lg + 4,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        shadowColor: g.hero.colors[0],
        shadowOpacity: 0.45,
        shadowRadius: 24,
        shadowOffset: { width: 0, height: 10 },
        elevation: 10,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="caption" color={alpha(c.bg, 0.6)}>
          Sıradaki · {step}
        </T>
        <T v="heading" color={c.bg} style={{ fontSize: 19, lineHeight: 24 }}>
          {title}
        </T>
        <T v="label" color={alpha(c.bg, 0.65)} numberOfLines={1}>
          {sub}
        </T>
      </View>
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="arrow" size={20} color={c.text} />
      </View>
    </Pressable>
  );
}

/** Plan satırı (§3): 50 dp; 22 dp onay dairesi (tamamlanınca `hero` gradyan + ✓); sağda soluk XP. */
export function PlanRow({
  title,
  xp,
  done,
  disabled,
  onPress,
  last,
}: {
  title: string;
  xp?: string;
  done?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  last?: boolean;
}) {
  const { c, d, g } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}${done ? ', tamamlandı' : ''}${xp ? `, ${xp}` : ''}`}
      accessibilityState={{ disabled: !!disabled || !onPress, checked: !!done }}
      disabled={disabled || !onPress}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 50,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: d.hairline,
        opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
      })}>
      {done ? (
        <LinearGradient colors={g.hero.colors} start={g.hero.start} end={g.hero.end} style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="check" size={14} color={g.hero.text} strokeWidth={2.5} />
        </LinearGradient>
      ) : (
        <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: alpha(c.text, 0.25) }} />
      )}
      <T style={{ flex: 1, fontSize: 15, fontWeight: '500' }} color={done ? c.textMuted : c.text}>
        {title}
      </T>
      {xp ? (
        <T v="label" color={c.textMuted} style={{ fontVariant: ['tabular-nums'] }}>
          {xp}
        </T>
      ) : null}
    </Pressable>
  );
}

/** Segment kontrolü (§3 tema seçici): 44 dp hap; seçili parça `cardTop` + gölge. */
export function Segmented<V extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: V; label: string; icon?: IconName }[];
  value: V;
  onChange: (v: V) => void;
}) {
  const { c, d } = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      style={{ flexDirection: 'row', minHeight: 44, borderRadius: radius.pill, backgroundColor: alpha(c.text, 0.05), borderWidth: 1, borderColor: d.hairline, padding: 3, gap: 3 }}>
      {options.map((o) => {
        const sel = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: sel, checked: sel }}
            accessibilityLabel={o.label}
            onPress={() => onChange(o.value)}
            style={[
              { flex: 1, minHeight: 38, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: space.sm },
              sel ? { backgroundColor: d.cardTop, borderWidth: 1, borderColor: d.hairline, ...elevation[1] } : null,
            ]}>
            {o.icon ? <Icon name={o.icon} size={16} color={sel ? c.text : c.textMuted} /> : null}
            <T v="label" color={sel ? c.text : c.textMuted} style={{ fontWeight: sel ? '600' : '500' }}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * İkon rozeti (§11.1): alan gradyanı dolgu, `onSolid` ikon (2 dp çizgi), köşe 14, altında alan
 * renginde yumuşak gölge. Boyut: küçük 32, normal 40, büyük 52.
 */
export function IconBadge({ icon, fam, size = 40, done, text }: { icon?: IconName; fam?: FamilyColor; size?: number; done?: boolean; /** İkon yerine kısa metin (ör. soru tipinin baş harfi). */ text?: string }) {
  const acc = useAccent();
  const colors = fam?.gradient ?? acc.colors;
  const fg = fam?.onSolid ?? acc.fg;
  const solid = fam?.solid ?? acc.solid;
  const r = size >= 52 ? 18 : size <= 32 ? 10 : 14;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: r,
        shadowColor: solid,
        shadowOpacity: 0.45,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
        elevation: 4,
      }}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, borderRadius: r, alignItems: 'center', justifyContent: 'center' }}>
        {text && !done ? (
          <T v="heading" color={fg} maxFontSizeMultiplier={1.2}>
            {text}
          </T>
        ) : (
          <Icon name={done ? 'check' : (icon ?? 'star')} size={Math.round(size * 0.5)} color={fg} strokeWidth={2} />
        )}
      </LinearGradient>
    </View>
  );
}
