import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import logoApp from '../assets/logoApp.png';
import { SettingsSheet } from '../features/settings/SettingsSheet';
import { useTheme } from '../providers/AppSettingsProvider';
import { spacing, type Theme } from '../theme';

/** Brand header: logo, app name and the settings button that opens the bottom sheet. */
export function AppHeader() {
  const { t } = useTranslation();
  const { theme, themeMode, isRTL } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(theme, isRTL, insets.top), [theme, isRTL, insets.top]);
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <>
      <View style={styles.header}>
        {/* Soft vertical tint: light green to white, no extra dependency. */}
        <View style={styles.tint} pointerEvents="none" accessible={false}>
          <View style={[styles.tintRow, styles.tintRowStrong]} />
          <View style={[styles.tintRow, styles.tintRowMedium]} />
          <View style={[styles.tintRow, styles.tintRowSoft]} />
          <View style={styles.tintRow} />
        </View>
        <View style={styles.brand}>
          <View style={[styles.logoHalo, themeMode === 'dark' && styles.logoHaloDark]}>
            <Image source={logoApp} style={styles.logo} resizeMode="contain"
              accessibilityIgnoresInvertColors accessibilityLabel={t('app.name')} />
          </View>
          <Text accessibilityRole="header" style={styles.brandName}>{t('app.name')}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('settings.open')}
          onPress={() => setSettingsOpen(true)}
          style={({ pressed }) => [styles.settingsButton, pressed && styles.settingsPressed]}>
          <Ionicons name="settings-outline" size={20} color={theme.colors.primary} />
        </Pressable>
      </View>
      <SettingsSheet visible={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  );
}

function createStyles(theme: Theme, isRTL: boolean, topInset: number) {
  const c = theme.colors;
  return StyleSheet.create({
    header: { flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center',
      justifyContent: 'space-between', gap: spacing.md, paddingHorizontal: spacing.xl,
      paddingTop: topInset + spacing.md, paddingBottom: spacing.md, backgroundColor: c.surface,
      borderBottomWidth: 1, borderBottomColor: c.border, overflow: 'hidden' },
    tint: { ...StyleSheet.absoluteFill, opacity: 0.9 },
    tintRow: { flex: 1 },
    tintRowStrong: { flex: 1, backgroundColor: c.primary, opacity: 0.1 },
    tintRowMedium: { flex: 1, backgroundColor: c.primary, opacity: 0.05 },
    tintRowSoft: { flex: 1, backgroundColor: c.primary, opacity: 0.02 },
    brand: { flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center',
      gap: spacing.md, flexShrink: 1 },
    logoHalo: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    // The logo keeps its contrast on the dark theme with a light halo behind it.
    logoHaloDark: { backgroundColor: 'rgba(255,255,255,0.92)', padding: 3 },
    logo: { width: 40, height: 40 },
    brandName: { fontSize: 21, lineHeight: 28, fontWeight: '700', color: c.primary,
      flexShrink: 1, textAlign: isRTL ? 'right' : 'left', writingDirection: isRTL ? 'rtl' : 'ltr' },
    settingsButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center',
      justifyContent: 'center', backgroundColor: c.iconCircle, borderWidth: 1, borderColor: c.border },
    settingsPressed: { opacity: 0.7, transform: [{ scale: 0.94 }] },
  });
}
