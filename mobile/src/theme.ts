import type { ViewStyle } from 'react-native';

/** Semantic colours shared by every themed component. */
export type ThemeColors = {
  background: string;
  surface: string;
  surfaceElevated: string;
  primary: string;
  primaryPressed: string;
  primarySoft: string;
  onPrimary: string;
  text: string;
  textSecondary: string;
  /** Legacy alias kept for screens not yet migrated to the semantic tokens. */
  secondaryText: string;
  border: string;
  shadow: string;
  shadowOpacity: number;
  success: string;
  caution: string;
  error: string;
  errorSurface: string;
  disabledBackground: string;
  disabledText: string;
  iconCircle: string;
  headingTint: string;
  mapBackground: string;
  mapRealPosition: string;
  mapDemoPosition: string;
  mapRadiusPharmacy: string;
  mapFocusFill: string;
  mapCoveredFill: string;
  mapUncoveredFill: string;
  scrim: string;
};

export type ThemeShadows = { card: ViewStyle; button: ViewStyle; bar: ViewStyle };
export type Theme = { colors: ThemeColors; shadows: ThemeShadows };

const tokens = {
  spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, section: 32,
    touch: 48, shadowRadius: 8, shadowOffset: 2 },
  radii: { control: 12, card: 20, hero: 24, chip: 999 },
  typography: {
    eyebrow: { fontSize: 12, lineHeight: 18, fontWeight: '700', letterSpacing: 1 },
    display: { fontSize: 32, lineHeight: 40, fontWeight: '700' },
    pharmacyName: { fontSize: 26, lineHeight: 34, fontWeight: '700' },
    distance: { fontSize: 36, lineHeight: 44, fontWeight: '700' },
    heading: { fontSize: 24, lineHeight: 32, fontWeight: '700' },
    section: { fontSize: 20, lineHeight: 28, fontWeight: '700' },
    body: { fontSize: 17, lineHeight: 26, fontWeight: '400' },
    action: { fontSize: 17, lineHeight: 26, fontWeight: '600' },
    small: { fontSize: 15, lineHeight: 23, fontWeight: '400' },
    label: { fontSize: 15, lineHeight: 23, fontWeight: '600' },
    caption: { fontSize: 14, lineHeight: 22, fontWeight: '400' },
  },
} as const;

export const spacing = tokens.spacing;
export const radii = tokens.radii;
export const typography = tokens.typography;

const lightColors: ThemeColors = {
  background: '#f4f6f8',
  surface: '#ffffff',
  surfaceElevated: '#ffffff',
  primary: '#1b5e4b',
  primaryPressed: '#144a3b',
  primarySoft: '#e6f4ef',
  onPrimary: '#ffffff',
  text: '#111827',
  textSecondary: '#6b7280',
  secondaryText: '#6b7280',
  border: '#e5e7eb',
  shadow: '#111827',
  shadowOpacity: 0.06,
  success: '#1d663e',
  caution: '#795006',
  error: '#9c2f26',
  errorSurface: '#fff2f0',
  disabledBackground: '#eceff1',
  disabledText: '#9ca3af',
  iconCircle: '#f3f4f6',
  headingTint: '#e6f4ef',
  mapBackground: '#edf2f0',
  mapRealPosition: '#2563eb',
  mapDemoPosition: '#b45309',
  mapRadiusPharmacy: '#633580',
  mapFocusFill: 'rgba(27,94,75,0.30)',
  mapCoveredFill: 'rgba(29,102,62,0.22)',
  mapUncoveredFill: 'rgba(121,80,6,0.22)',
  scrim: 'rgba(17,24,39,0.45)',
};

const darkColors: ThemeColors = {
  background: '#0f1419',
  surface: '#1a2028',
  surfaceElevated: '#222a35',
  primary: '#34d399',
  primaryPressed: '#2bb885',
  primarySoft: 'rgba(52,211,153,0.12)',
  onPrimary: '#0f1419',
  text: '#f3f4f6',
  textSecondary: '#9ca3af',
  secondaryText: '#9ca3af',
  border: '#2d3748',
  shadow: '#000000',
  shadowOpacity: 0.4,
  success: '#34d399',
  caution: '#fbbf24',
  error: '#f87171',
  errorSurface: 'rgba(248,113,113,0.12)',
  disabledBackground: '#232b36',
  disabledText: '#6b7280',
  iconCircle: '#222a35',
  headingTint: 'rgba(52,211,153,0.05)',
  mapBackground: '#131a21',
  mapRealPosition: '#60a5fa',
  mapDemoPosition: '#fbbf24',
  mapRadiusPharmacy: '#c4b5fd',
  mapFocusFill: 'rgba(52,211,153,0.30)',
  mapCoveredFill: 'rgba(52,211,153,0.22)',
  mapUncoveredFill: 'rgba(251,191,36,0.22)',
  scrim: 'rgba(0,0,0,0.6)',
};

function shadowsFor(colors: ThemeColors): ThemeShadows {
  return {
    card: { shadowColor: colors.shadow, shadowOpacity: colors.shadowOpacity, shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 }, elevation: 3 },
    button: { shadowColor: colors.shadow, shadowOpacity: colors.shadowOpacity + 0.12, shadowRadius: 10,
      shadowOffset: { width: 0, height: 6 }, elevation: 4 },
    bar: { shadowColor: colors.shadow, shadowOpacity: colors.shadowOpacity, shadowRadius: 12,
      shadowOffset: { width: 0, height: -2 }, elevation: 8 },
  };
}

export const lightTheme: Theme = { colors: lightColors, shadows: shadowsFor(lightColors) };
export const darkTheme: Theme = { colors: darkColors, shadows: shadowsFor(darkColors) };

/**
 * Legacy static light palette, kept for screens that are not themed yet.
 * New code must read colours from `useTheme()`.
 */
export const colors = lightColors;
export const shadows = lightTheme.shadows;
