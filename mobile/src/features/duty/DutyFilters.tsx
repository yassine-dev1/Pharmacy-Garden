import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NearestFilter } from '../../api/types';
import { useTheme } from '../../providers/AppSettingsProvider';
import { radii, spacing, typography, type Theme } from '../../theme';

const options = [
  { value: 'open', labelKey: 'duty.openNow' },
  { value: '24h', labelKey: 'duty.open24h' },
] as const satisfies readonly { value: NearestFilter; labelKey: string }[];

/** Controlled duty filter chips: primary when selected, outlined otherwise. */
export function DutyFilters({ value, onChange, disabled = false }: {
  value: NearestFilter; onChange(value: NearestFilter): void; disabled?: boolean;
}) {
  const { t } = useTranslation();
  const { theme, isRTL } = useTheme();
  const styles = useMemo(() => createStyles(theme, isRTL), [theme, isRTL]);
  return <View style={styles.filters} accessibilityRole="radiogroup" accessibilityLabel={t('duty.groupLabel')}>
    {options.map(({ value: filter, labelKey }) => {
      const selected = value === filter;
      return (
        <Pressable key={filter} accessibilityRole="radio" accessibilityLabel={t(labelKey)}
          accessibilityState={{ checked: selected, disabled }} disabled={disabled}
          onPress={() => onChange(filter)}
          style={[styles.button, selected && styles.selected, disabled && styles.disabled]}>
          {selected ? <Ionicons name="checkmark" size={17} color={theme.colors.onPrimary} /> : null}
          <Text style={[styles.text, selected && styles.selectedText, disabled && styles.disabledText]}>
            {t(labelKey)}
          </Text>
        </Pressable>
      );
    })}
  </View>;
}

function createStyles(theme: Theme, isRTL: boolean) {
  const c = theme.colors;
  return StyleSheet.create({
    filters: { flexDirection: isRTL ? 'row-reverse' : 'row', flexWrap: 'wrap', gap: spacing.sm },
    button: { minHeight: spacing.touch, minWidth: spacing.touch, maxWidth: '100%', flexGrow: 1, flexShrink: 1,
      flexDirection: isRTL ? 'row-reverse' : 'row', paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
      gap: spacing.xs, justifyContent: 'center', alignItems: 'center', borderRadius: radii.chip,
      borderWidth: 1, borderColor: c.primary, backgroundColor: c.surface },
    selected: { backgroundColor: c.primary },
    text: { ...typography.label, color: c.primary, textAlign: 'center', flexShrink: 1,
      writingDirection: isRTL ? 'rtl' : 'ltr' },
    selectedText: { color: c.onPrimary },
    disabled: { backgroundColor: c.disabledBackground, borderColor: c.disabledBackground },
    disabledText: { color: c.disabledText },
  });
}
