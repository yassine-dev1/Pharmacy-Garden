import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme, type ThemeMode } from '../../providers/AppSettingsProvider';
import { radii, spacing, typography, type Theme } from '../../theme';

const options = [
  { value: 'light', icon: 'sunny-outline', labelKey: 'settings.light' },
  { value: 'dark', icon: 'moon-outline', labelKey: 'settings.dark' },
] as const satisfies readonly { value: ThemeMode; icon: 'sunny-outline' | 'moon-outline'; labelKey: string }[];

/** Segmented control for the light and dark appearance. */
export function ThemeToggle() {
  const { t } = useTranslation();
  const { themeMode, setThemeMode, theme, isRTL } = useTheme();
  const styles = useMemo(() => createStyles(theme, isRTL), [theme, isRTL]);

  return (
    <View style={styles.section}>
      <Text style={styles.label}>{t('settings.appearance')}</Text>
      <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel={t('settings.appearance')}>
        {options.map(({ value, icon, labelKey }) => {
          const selected = themeMode === value;
          return (
            <Pressable key={value} accessibilityRole="radio" accessibilityLabel={t(labelKey)}
              accessibilityState={{ selected }} onPress={() => { void setThemeMode(value); }}
              style={({ pressed }) => [styles.option, selected && styles.optionSelected, pressed && styles.optionPressed]}>
              <Ionicons name={icon} size={17} color={selected ? theme.colors.onPrimary : theme.colors.textSecondary} />
              <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{t(labelKey)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function createStyles(theme: Theme, isRTL: boolean) {
  const c = theme.colors;
  return StyleSheet.create({
    section: { gap: spacing.sm },
    label: { ...typography.label, color: c.text, textAlign: isRTL ? 'right' : 'left',
      writingDirection: isRTL ? 'rtl' : 'ltr' },
    group: { flexDirection: isRTL ? 'row-reverse' : 'row', gap: spacing.sm },
    option: { flex: 1, minHeight: spacing.touch, flexDirection: isRTL ? 'row-reverse' : 'row',
      alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm,
      borderRadius: radii.control, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface },
    optionSelected: { backgroundColor: c.primary, borderColor: c.primary },
    optionPressed: { opacity: 0.85 },
    optionText: { ...typography.label, color: c.text, flexShrink: 1 },
    optionTextSelected: { color: c.onPrimary },
  });
}
