import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import i18n, {
  DEFAULT_LANGUAGE, isRTLLanguage, LANGUAGE_STORAGE_KEY, THEME_STORAGE_KEY, type AppLanguage,
} from '../i18n';
import { darkTheme, lightTheme, type Theme } from '../theme';

export type ThemeMode = 'light' | 'dark';

type AppSettingsValue = {
  theme: Theme;
  themeMode: ThemeMode;
  language: AppLanguage;
  /** True for Arabic. Components flip row direction, text alignment and chevrons with it. */
  isRTL: boolean;
  ready: boolean;
  setThemeMode(mode: ThemeMode): Promise<void>;
  setLanguage(language: AppLanguage): Promise<void>;
};

export const ThemeContext = createContext<AppSettingsValue | null>(null);

export function useTheme(): AppSettingsValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside AppSettingsProvider');
  return value;
}

export const useAppSettings = useTheme;

const isLanguage = (value: string | null): value is AppLanguage => value === 'fr' || value === 'ar';
const isThemeMode = (value: string | null): value is ThemeMode => value === 'light' || value === 'dark';

/** Loads the saved language and theme once, then keeps them in sync with the UI. */
export function AppSettingsProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>(DEFAULT_LANGUAGE);
  const [themeMode, setThemeModeState] = useState<ThemeMode>('light');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [[, storedLanguage], [, storedMode]] = await AsyncStorage.multiGet([LANGUAGE_STORAGE_KEY, THEME_STORAGE_KEY]);
        if (cancelled) return;
        if (isLanguage(storedLanguage)) {
          await i18n.changeLanguage(storedLanguage);
          setLanguageState(storedLanguage);
        }
        if (isThemeMode(storedMode)) setThemeModeState(storedMode);
      } catch {
        // Storage is optional: keep French and the light theme.
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const setLanguage = useCallback(async (next: AppLanguage) => {
    if (next === language) return;
    setLanguageState(next);
    // Language switches immediately. RTL uses conditional styles, so no app reload is needed.
    await i18n.changeLanguage(next);
    try { await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, next); } catch { /* keep the session choice */ }
  }, [language]);

  const setThemeMode = useCallback(async (next: ThemeMode) => {
    if (next === themeMode) return;
    setThemeModeState(next);
    try { await AsyncStorage.setItem(THEME_STORAGE_KEY, next); } catch { /* keep the session choice */ }
  }, [themeMode]);

  const value = useMemo<AppSettingsValue>(() => ({
    theme: themeMode === 'dark' ? darkTheme : lightTheme,
    themeMode,
    language,
    isRTL: isRTLLanguage(language),
    ready,
    setThemeMode,
    setLanguage,
  }), [language, ready, setLanguage, setThemeMode, themeMode]);

  // Do not flash the default theme before the saved settings are read.
  if (!ready) return null;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
