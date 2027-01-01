import type { ThemePref } from '../db/types';
import { defaultTheme, type ThemeName } from '../theme/tokens';

type System = 'light' | 'dark' | null | undefined;

/** Tercih (Koyu · Açık · Sistem) → etkin tema. Sistem seçiliyse cihaz izlenir. */
export function resolveTheme(pref: ThemePref, system: System): ThemeName {
  if (pref === 'dark' || pref === 'light') return pref;
  return system === 'dark' || system === 'light' ? system : defaultTheme;
}

export const isDark = (pref: ThemePref, system: System) => resolveTheme(pref, system) === 'dark';

/** Profil menüsündeki "Koyu mod" anahtarı: etkin temanın tersine sabitlenir. */
export function darkModeToggle(pref: ThemePref, system: System): ThemePref {
  return isDark(pref, system) ? 'light' : 'dark';
}
