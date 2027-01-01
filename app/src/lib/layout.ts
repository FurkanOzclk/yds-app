// Boyut sınıfı ve gezinme kuralları tasarım sisteminden gelir (design/tokens.ts → src/theme/tokens.ts).
import { layout, navModeFor, sizeClassFor, type SizeClass } from '../theme/tokens';

export type { SizeClass };
export type NavMode = 'tabs' | 'rail';

export const READING_MAX_WIDTH = layout.readingMaxWidth;
export const MIN_TOUCH = layout.touchTargetMin;

export const sizeClass = (width: number): SizeClass => sizeClassFor(width);

/** compact ve medium dikey → alt sekme çubuğu; medium yatay ve expanded → 88 dp yan ray. */
export const navMode = (width: number, height: number): NavMode =>
  navModeFor(width, height) === 'rail' ? 'rail' : 'tabs';
