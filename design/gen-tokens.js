// tokens.json -> tokens.ts (veri blokları). Çalıştır: node gen-tokens.js
const fs=require('fs');const T=JSON.parse(fs.readFileSync(__dirname+'/tokens.json','utf8'));
const j=(o)=>JSON.stringify(o,null,2);
const gr=(m,th)=>Object.fromEntries(Object.entries(m).filter(([k])=>k[0]!=='$').map(([k,v])=>[k,{colors:v,start:{x:0,y:0},end:{x:1,y:1},text:T.gradients.text[th]}]));
const out=`// YDS Hazırlık — tasarım belirteçleri. Kararlı adlar; değişirse design/README.md'de not düşülür.
// Tüm sayılar dp. DİKKAT: bu dosyanın veri blokları design/gen-tokens.js ile tokens.json'dan üretilir.
import { Platform, PixelRatio, type TextStyle, type ViewStyle } from 'react-native';

export type ThemeName = 'light' | 'dark';
export type SizeClass = 'compact' | 'medium' | 'expanded';
export type Level = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export interface ColorTokens {
  bg: string; surface: string; surfaceAlt: string; border: string;
  text: string; textMuted: string; textOnAccent: string;
  accent: string; accentSoft: string;
  /** ikinci vurgu (turkuaz): dolgu/simge; üzerine koyu metin */
  accent2: string; accent2Soft: string;
  correct: string; correctSoft: string; wrong: string; wrongSoft: string;
  warning: string; warningSoft: string; streak: string;
  /** XP altını: dolgu/simge; metin için xpText */
  xp: string; xpSoft: string; xpText: string;
  /** canlı seviye rengi: dolgu, çubuk, simge */
  level: Record<Level, string>;
  /** AA kontrastlı seviye metin rengi (açık zeminde çip metni) */
  levelText: Record<Level, string>;
}

export const colors: Record<ThemeName, ColorTokens> = ${j(T.color)};

export interface Gradient { colors: [string, string]; start: { x: number; y: number }; end: { x: number; y: number }; /** gradyan üstündeki metin rengi */ text: string }
export type GradientName = 'hero' | 'warm' | 'success' | 'xp' | 'celebration';
/** expo-linear-gradient'e ver. Yalnızca halka/ilerleme çizgisi, birincil düğme, küçük vurgular; büyük yüzeyler gradyanla doldurulmaz. Metin: gradients[theme][name].text */
export const gradients: Record<ThemeName, Record<GradientName, Gradient>> = ${j({light:gr(T.gradients.light,'light'),dark:gr(T.gradients.dark,'dark')})};
/** @deprecated v3: gradients[theme][name].text kullan. Geriye uyum için açık tema değerleri. */
export const onGradient = { text: '#FFFFFF', textOnXp: '#FFFFFF', textMuted: 'rgba(255,255,255,0.85)', track: 'rgba(255,255,255,0.25)' } as const;

/** Varsayılan tema (Ayarlar > Tema "sistem" seçilmediyse). */
export const defaultTheme: ThemeName = ${j(T.defaultTheme)};

export interface DepthTokens { cardTop: string; cardBottom: string; highlight: string; hairline: string; glow: string; shadow: string; scrim: string }
/** Katmanlı derinlik: kart = cardTop→cardBottom dikey dolgu + 1 dp hairline kenar + üstte 1 dp highlight + yumuşak gölge. scrim: yüzen sekme çubuğu/ray zemini (blur ile). */
export const depth: Record<ThemeName, DepthTokens> = ${j({light:Object.fromEntries(Object.entries(T.depth.light)),dark:T.depth.dark})};

export const game = ${j(T.game)} as const;
export const celebration = ${j(T.celebration)} as const;

/** Toplam XP'den seviye: cumulativeXpForLevel(L) = 50*L*(L-1). */
export const cumulativeXpForLevel = (level: number) => 50 * level * (level - 1);
export function levelForXp(xp: number) {
  let l = 1;
  while (l < game.level.max && xp >= cumulativeXpForLevel(l + 1)) l++;
  const from = cumulativeXpForLevel(l), to = cumulativeXpForLevel(l + 1);
  return { level: l, into: xp - from, needed: to - from, fraction: l >= game.level.max ? 1 : (xp - from) / (to - from) };
}
/** Kombo bonusu: art arda doğru sayısı -> o cevap için ekstra XP. */
export function comboBonus(streakCount: number) {
  const b = game.xp.comboBonus;
  return streakCount >= 10 ? b[10] : streakCount >= 5 ? b[5] : streakCount >= 3 ? b[3] : 0;
}

export const fontFamily = Platform.select({ ios: 'System', android: 'Roboto', default: 'System' }) as string;

type TypeStep = { fontSize: number; lineHeight: number; fontWeight: TextStyle['fontWeight']; letterSpacing: number };
/** numeralXL/numeralL: büyük rakamlar (geri sayım, seri, XP) — fontVariant: ['tabular-nums'] ile. caption: BÜYÜK HARF etiket. */
export const typography: Record<'display' | 'title' | 'heading' | 'body' | 'reading' | 'label' | 'caption' | 'word' | 'numeralXL' | 'numeralL', TypeStep> = ${j(Object.fromEntries(Object.entries(T.typography.scale).map(([k,v])=>[k,{fontSize:v.size,lineHeight:v.lineHeight,fontWeight:v.weight,letterSpacing:v.letterSpacing}])))};
/** Text bileşenine verilir: sistem ölçeği 1,6'ya kadar büyür, ötesi sınırlanır. */
export const maxFontSizeMultiplier = 1.6;

export const space = ${j(T.space)} as const;
export const gutter: Record<SizeClass, number> = ${j(T.gutter)};
export const radius = ${j(T.radius)} as const;

const sh=(o:number,r:number,y:number,e:number):ViewStyle=>({ shadowColor:'#000', shadowOpacity:o, shadowRadius:r, shadowOffset:{width:0,height:y}, elevation:e });
/** Açık temada gölge; koyu temada gölge zayıf görünür, derinliği depth.dark (hairline + highlight) verir. */
export const elevation: Record<0 | 1 | 2 | 3, ViewStyle> = { 0: {}, 1: sh(0.05,2,1,1), 2: sh(0.10,16,8,4), 3: sh(0.18,28,16,10) };

export const motion = ${j({instant:T.motion.instant,fast:T.motion.fast,base:T.motion.base,slow:T.motion.slow,flip:T.motion.flip})} as const;

export const breakpoints = ${j(T.layout.breakpoints)} as const;
export const layout = ${j({readingMaxWidth:T.layout.readingMaxWidth,touchTargetMin:T.layout.touchTargetMin,navRailWidth:T.layout.navRailWidth,tabBarHeight:T.layout.tabBarHeight,listPaneWidth:T.layout.listPaneWidth,tabBarFloatingInset:T.layout.tabBarFloatingInset,tabBarFloatingBottom:T.layout.tabBarFloatingBottom,tileGap:T.layout.tileGap,tileRadius:T.layout.tileRadius})} as const;

/** Pencere genişliğinden (dp) boyut sınıfı. useWindowDimensions().width ile çağır. */
export function sizeClassFor(width: number): SizeClass {
  if (width >= breakpoints.expanded) return 'expanded';
  if (width >= breakpoints.medium) return 'medium';
  return 'compact';
}

/** Gezinme: compact → alt sekme çubuğu; medium dikey → alt çubuk, medium yatay ve expanded → yan ray. */
export function navModeFor(width: number, height: number): 'tabBar' | 'rail' {
  const sc = sizeClassFor(width);
  if (sc === 'expanded') return 'rail';
  if (sc === 'medium' && width > height) return 'rail';
  return 'tabBar';
}

export type AreaName = 'word' | 'grammar' | 'reading' | 'question' | 'game' | 'quest' | 'progress';
export type GameModeName = 'match' | 'speed' | 'hunt' | 'listen';
/** solid/gradient: ikon rozeti, halka, ilerleme, alan düğmesi. text: AA metin. soft: rozet/çip zemini. onSolid: gradyan üstü metin/ikon (AA). */
export interface FamilyColor { solid: string; gradient: [string, string]; text: string; soft: string; onSolid: string }
/** H18 canlı yön: her alanın kendi rengi. areaColors[theme].word.gradient → LinearGradient colors. */
export const areaColors: Record<ThemeName, Record<AreaName, FamilyColor>> = ${j({dark:T.area.dark,light:T.area.light})};
/** Her mini oyunun rengi; areaColors ile aynı yapı. */
export const gameModeColors: Record<ThemeName, Record<GameModeName, FamilyColor>> = ${j({dark:T.gameMode.dark,light:T.gameMode.light})};
/** Sınava giden yol ve çok renkli halkalar için sıra. */
export const roadAreas: AreaName[] = ['word', 'grammar', 'reading', 'question', 'quest', 'progress'];
/** H18 hareket ön ayarları (Reanimated). reduceMotion açıkken yalnızca opaklık (120 ms). */
export const funMotion = ${j(Object.fromEntries(Object.entries(T.funMotion).filter(([k])=>k[0]!=='$')))} as const;

/** Maskot "Yay": gövde, kol/ayak gradyanları ve kutlama yıldızları. SVG kaynakları design/mascot/svg/. */
export const mascot = ${j({name:T.mascot.name,dark:T.mascot.dark,light:T.mascot.light})} as const;

export const fontScale = () => PixelRatio.getFontScale();
`;
fs.writeFileSync(__dirname+'/tokens.ts',out);
