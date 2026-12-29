import { useMemo } from 'react';
import { withAppFont } from '@/ui/fonts';
import { useThemeMode } from '@/ui/ThemeProvider';

/**
 * Colours for the light and dark themes. `colors` is one shared object whose
 * values are switched by applyTheme(); screens read it at render time, and
 * their stylesheets are rebuilt from it (see makeStyles).
 */
export type Palette = {
  primary: string;
  /** Solid fill behind white text: buttons and hero cards. Passes 4.5:1 in both modes. */
  accent: string;
  background: string;
  /** Card and sheet background. */
  surface: string;
  /** Text and icons on a primary-coloured button. Never changes. */
  white: string;
  textDark: string;
  textGray: string;
  textLight: string;
  chipBorder: string;
  chipText: string;
  searchBg: string;
  income: string;
  expense: string;
  /** Pale mint fill behind icons and chips (APK iconBgGreen / surfaceMint). */
  mintFill: string;
  /** Mint hairline around cards and under the app bar (APK surfaceBorder). */
  mintBorder: string;
  /** Deep green for headlines and big figures (APK deepGreen). */
  headline: string;
  /** Pale track behind the FinScore ring (APK ring track). */
  track: string;
  /** Secondary labels (APK #999999). */
  muted: string;
  /** Tertiary labels and idle outlines (APK #BBBBBB). */
  faint: string;
  /** Pale red fill behind debt icons (APK iconBgRed). */
  negativeSoft: string;
  /** Page behind the More hub. */
  hub: string;
};

export const LIGHT: Palette = {
  primary: '#2E7D32',
  accent: '#2E7D32',
  background: '#F7FAF4',
  surface: '#FFFFFF',
  white: '#FFFFFF',
  textDark: '#111827',
  textGray: '#6B7280',
  textLight: '#9CA3AF',
  chipBorder: '#E5E7EB',
  chipText: '#374151',
  searchBg: '#F3F4F6',
  income: '#4CAF50',
  expense: '#D32F2F',
  mintFill: '#EAF5E4',
  mintBorder: '#E4F0DE',
  headline: '#1A3A1A',
  track: '#E8F5E0',
  muted: '#999999',
  faint: '#BBBBBB',
  negativeSoft: '#FEF0EE',
  hub: '#F2F5EF',
};

export const DARK: Palette = {
  primary: '#66BB6A',
  accent: '#2E7D32',
  background: '#0A0D0B',
  surface: '#121714',
  white: '#FFFFFF',
  textDark: '#EEF3EF',
  textGray: '#98A49D',
  textLight: '#6B7280',
  chipBorder: '#242E28',
  chipText: '#D1D5DB',
  searchBg: '#1A221E',
  income: '#81C784',
  expense: '#EF5350',
  mintFill: '#1A221E',
  mintBorder: '#242E28',
  headline: '#EEF3EF',
  track: '#1A221E',
  muted: '#98A49D',
  faint: '#5E6A63',
  negativeSoft: '#2A1716',
  hub: '#0A0D0B',
};

export type ThemeMode = 'light' | 'dark';

/** The active palette. Changed only by applyTheme(). */
export const colors: Palette = { ...LIGHT };

export function applyTheme(mode: ThemeMode): void {
  Object.assign(colors, mode === 'dark' ? DARK : LIGHT);
}

/**
 * Builds a stylesheet from the active palette. The returned hook rebuilds the
 * styles when the theme changes, and sets Open Sans on text with no font. Use it in place of StyleSheet.create at module level.
 */
export function makeStyles<T>(build: () => T): () => T {
  return function useStyles(): T {
    const mode = useThemeMode();
    // `mode` is not read in the body, but a new mode must rebuild the styles.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    return useMemo(() => withAppFont(build()), [mode]);
  };
}
