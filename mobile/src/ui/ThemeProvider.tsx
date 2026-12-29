import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, Platform, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { applyTheme, colors, type ThemeMode } from '@/ui/theme';

const KEY = 'finstreak:theme';
const FADE_MS = 320;

interface ThemeContextValue {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

/** The screen colour just before a switch. It fades away over the new theme. */
interface Fade {
  color: string;
}

const ThemeContext = createContext<ThemeContextValue>({ mode: 'light', setMode: () => undefined });

/** The app's theme choice, saved on this device. The default is light. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>('light');
  const [fade, setFade] = useState<Fade | null>(null);
  const [opacity] = useState(() => new Animated.Value(0));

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

  // Run the fade once the overlay has been rendered over the new theme.
  useEffect(() => {
    if (!fade) return;
    Animated.timing(opacity, {
      toValue: 0,
      duration: FADE_MS,
      useNativeDriver: Platform.OS !== 'web',
    }).start(({ finished }) => {
      if (finished) setFade(null);
    });
  }, [fade, opacity]);

  // Apply before the children render, so their styles pick up the new colours.
  applyTheme(mode);

  const setMode = useCallback(
    (next: ThemeMode) => {
      if (next === mode) return;
      // Capture the old background first; applyTheme() replaces it on render.
      opacity.setValue(1);
      setFade({ color: colors.background });
      setModeState(next);
      AsyncStorage.setItem(KEY, next).catch(() => undefined);
    },
    [mode, opacity],
  );

  const value = useMemo(() => ({ mode, setMode }), [mode, setMode]);
  return (
    <ThemeContext.Provider value={value}>
      {/* Follows the app's own theme choice, not the phone's. */}
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      {children}
      {fade ? (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: fade.color, opacity }]}
        />
      ) : null}
    </ThemeContext.Provider>
  );
}

export function useThemeMode(): ThemeMode {
  return useContext(ThemeContext).mode;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
