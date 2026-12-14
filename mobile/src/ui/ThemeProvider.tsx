import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { applyTheme, type ThemeMode } from '@/ui/theme';

const KEY = 'finstreak:theme';

interface ThemeContextValue {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({ mode: 'light', setMode: () => undefined });

/** The app's theme choice, saved on this device. The default is light. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>('light');

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (alive && (raw === 'dark' || raw === 'light')) setModeState(raw);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  // Apply before the children render, so their styles pick up the new colours.
  applyTheme(mode);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    AsyncStorage.setItem(KEY, next).catch(() => undefined);
  }, []);

  const value = useMemo(() => ({ mode, setMode }), [mode, setMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemeMode(): ThemeMode {
  return useContext(ThemeContext).mode;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
