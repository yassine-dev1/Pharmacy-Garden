import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import ar from './locales/ar.json';
import fr from './locales/fr.json';

/** Supported interface languages. French is the default. */
export type AppLanguage = 'fr' | 'ar';
export const DEFAULT_LANGUAGE: AppLanguage = 'fr';
export const LANGUAGE_STORAGE_KEY = 'pharmaclick.language';
export const THEME_STORAGE_KEY = 'pharmaclick.theme';

export function isRTLLanguage(language: string): boolean {
  return language === 'ar';
}

// Synchronous init so the first render already has French translations.
void i18n.use(initReactI18next).init({
  resources: { fr: { translation: fr }, ar: { translation: ar } },
  lng: DEFAULT_LANGUAGE,
  fallbackLng: DEFAULT_LANGUAGE,
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
