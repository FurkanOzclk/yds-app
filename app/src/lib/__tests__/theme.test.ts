import { DEFAULT_SETTINGS } from '../../db/types';
import { darkModeToggle, isDark, resolveTheme } from '../theme';

describe('tema', () => {
  it('varsayılan tercih Koyu', () => {
    expect(DEFAULT_SETTINGS.theme).toBe('dark');
  });
  it('tercih → etkin tema; Sistem seçiliyken cihazı izler', () => {
    expect(resolveTheme('dark', 'light')).toBe('dark');
    expect(resolveTheme('light', 'dark')).toBe('light');
    expect(resolveTheme('system', 'dark')).toBe('dark');
    expect(resolveTheme('system', 'light')).toBe('light');
    // cihaz bilgisi yoksa tasarımın varsayılanı (koyu)
    expect(resolveTheme('system', null)).toBe('dark');
  });
  it('"Koyu mod" kısayolu: anahtar etkin temayı gösterir, dokununca tersine sabitlenir', () => {
    expect(isDark('system', 'dark')).toBe(true);
    expect(darkModeToggle('system', 'dark')).toBe('light');
    expect(darkModeToggle('system', 'light')).toBe('dark');
    expect(darkModeToggle('dark', 'light')).toBe('light');
    expect(darkModeToggle('light', 'light')).toBe('dark');
  });
});
