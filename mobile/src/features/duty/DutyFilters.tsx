import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NearestFilter } from '../../api/types';
import { colors, radii, spacing, typography } from '../../theme';

/** Slice A: controlled filter, independent of the nearest session and the API. */
export function DutyFilters({ value, onChange, disabled = false }: {
  value: NearestFilter; onChange(value: NearestFilter): void; disabled?: boolean;
}) {
  return <View style={styles.filters} accessibilityRole="radiogroup" accessibilityLabel="Filtrer les pharmacies">
    {([['open', 'De garde maintenant'], ['24h', 'Garde 24 h']] as const).map(([filter, label]) => (
      <Pressable key={filter} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: value === filter, disabled }}
        disabled={disabled} onPress={() => onChange(filter)}
        style={[styles.button, value === filter && styles.selected, disabled && styles.disabled]}>
        <Text style={[styles.text, value === filter && styles.selectedText, disabled && styles.disabledText]}>
          {value === filter ? '✓ ' : ''}{label}
        </Text>
      </Pressable>
    ))}
  </View>;
}
const styles = StyleSheet.create({
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  button: { minHeight: spacing.touch, minWidth: spacing.touch, maxWidth: '100%', flexGrow: 1, flexShrink: 1,
    paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, justifyContent: 'center', alignItems: 'center', borderRadius: radii.chip,
    borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.surface },
  selected: { backgroundColor: colors.primary },
  text: { ...typography.small, color: colors.primary, textAlign: 'center', flexShrink: 1 },
  selectedText: { color: colors.surface },
  disabled: { backgroundColor: colors.disabledBackground, borderColor: colors.disabledBackground },
  disabledText: { color: colors.disabledText },
});
