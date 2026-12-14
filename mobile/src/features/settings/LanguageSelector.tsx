import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { AppLanguage } from '../../i18n';
import { useTheme } from '../../providers/AppSettingsProvider';
import { radii, spacing, typography, type Theme } from '../../theme';

const options = [
  { value: 'fr', flag: '🇫🇷', labelKey: 'settings.french' },
  { value: 'ar', flag: '🇲🇦', labelKey: 'settings.arabic' },
] as const satisfies readonly { value: AppLanguage; flag: string; labelKey: string }[];

/** Segmented control for the interface language. */
export function LanguageSelector() {
  const { t } = useTranslation();
  const { language, setLanguage, theme, isRTL } = useTheme();
  const styles = useMemo(() => createStyles(theme, isRTL), [theme, isRTL]);

  return (
    <View style={styles.section}>
      <Text style={styles.label}>{t('settings.language')}</Text>
      <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel={t('settings.language')}>
        {options.map(({ value, flag, labelKey }) => {
          const selected = language === value;
          return (
            <Pressable key={value} accessibilityRole="radio" accessibilityLabel={t(labelKey)}
              accessibilityState={{ selected }} onPress={() => { void setLanguage(value); }}
              style={({ pressed }) => [styles.option, selected && styles.optionSelected, pressed && styles.optionPressed]}>
              {selected ? <Ionicons name="checkmark" size={16} color={theme.colors.onPrimary} /> : null}
              <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{flag} {t(labelKey)}</Text>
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
