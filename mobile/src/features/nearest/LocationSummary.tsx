import { StyleSheet, Text, View } from 'react-native';

import type { SearchLocation } from './SearchProvider';
import { colors, radii, spacing, typography } from '../../theme';

export function LocationSummary({ location }: { location: SearchLocation | null }) {
  return (
    <View style={styles.card} accessibilityLiveRegion="polite">
      <Text style={styles.title}>
        {location?.source === 'demo' ? 'Position de démo'
          : location ? location.approximate ? 'Position approximative' : 'Position actuelle'
            : 'Position à confirmer'}
      </Text>
      {location && location.source !== 'demo' ? (
        <Text style={styles.body}>
          {location.accuracy_m === null ? 'Précision inconnue'
            : `Précision estimée à ± ${Math.max(1, Math.round(location.accuracy_m))} m`}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { alignSelf: 'flex-start', maxWidth: '100%', paddingVertical: spacing.sm, paddingHorizontal: spacing.md,
    backgroundColor: colors.primarySoft, borderRadius: radii.control, gap: spacing.xs },
  title: { ...typography.label, color: colors.text },
  body: { ...typography.caption, color: colors.secondaryText },
});
