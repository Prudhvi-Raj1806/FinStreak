import { useMemo } from 'react';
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
};

export const DARK: Palette = {
  primary: '#66BB6A',
  accent: '#2E7D32',
  background: '#0F1412',
  surface: '#1A211E',
  white: '#FFFFFF',
  textDark: '#F3F4F6',
  textGray: '#9CA3AF',
  textLight: '#6B7280',
  chipBorder: '#2A332F',
  chipText: '#D1D5DB',
  searchBg: '#1F2723',
  income: '#81C784',
  expense: '#EF5350',
};

export type ThemeMode = 'light' | 'dark';

/** The active palette. Changed only by applyTheme(). */
export const colors: Palette = { ...LIGHT };

export function applyTheme(mode: ThemeMode): void {
  Object.assign(colors, mode === 'dark' ? DARK : LIGHT);
}

/**
 * Builds a stylesheet from the active palette. The returned hook rebuilds the
 * styles when the theme changes. Use it in place of StyleSheet.create at module level.
 */
export function makeStyles<T>(build: () => T): () => T {
  return function useStyles(): T {
    const mode = useThemeMode();
    // `mode` is not read in the body, but a new mode must rebuild the styles.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    return useMemo(() => build(), [mode]);
  };
}
