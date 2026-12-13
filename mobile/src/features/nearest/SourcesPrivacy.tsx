import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { openAttribution, ROUTE_ATTRIBUTION } from './externalActions';
import { colors, radii, spacing, typography } from '../../theme';

/** Kept beside the map, outside any collapsed panel. */
export function SourceCredits() {
  const [error, setError] = useState<string | null>(null);
  return (
    <View>
      <View style={styles.links}>
        {([['osm', '© OpenStreetMap'], ['osrm', 'OSRM'], ['fix', 'Corriger la carte']] as const).map(([kind, title]) => (
          <Pressable key={kind} accessibilityRole="link" accessibilityLabel={title} style={styles.link}
            onPress={() => { setError(null); void openAttribution(kind).then(ok => { if (!ok) setError(ROUTE_ATTRIBUTION[kind]); }); }}>
            <Text style={styles.linkText}>{title}{kind === 'fix' ? '' : ' ·'}</Text>
          </Pressable>
        ))}
      </View>
      {error ? <Text selectable accessibilityRole="alert" style={styles.error}>Impossible d’ouvrir le lien : {error}</Text> : null}
    </View>
  );
}

/** Only the longer explanation is collapsed; credits can be placed by the map. */
export function SourcesPrivacy({ showCredits = true }: { showCredits?: boolean } = {}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <View style={styles.section}>
      {showCredits ? <SourceCredits /> : null}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
        onPress={() => setExpanded(value => !value)} style={styles.toggle}>
        <Text style={styles.toggleText}>Sources et confidentialité {expanded ? '−' : '+'}</Text>
      </Pressable>
      {expanded ? <View style={styles.details}>
        <Text style={styles.body}>Données © contributeurs OpenStreetMap, sous licence ODbL. Calcul d’itinéraire OSRM.</Text>
        <Text style={styles.body}>Le calcul transmet votre position et celle de la pharmacie à un serveur public tiers OSRM, qui conserve des logs.</Text>
      </View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm, gap: spacing.xs },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, alignItems: 'center' },
  link: { minHeight: spacing.touch, minWidth: spacing.touch, maxWidth: '100%', flexShrink: 1,
    justifyContent: 'center', paddingHorizontal: spacing.xs, paddingVertical: spacing.sm },
  linkText: { ...typography.caption, color: colors.primary, textDecorationLine: 'underline', flexShrink: 1 },
  toggle: { minHeight: spacing.touch, minWidth: spacing.touch, padding: spacing.sm, justifyContent: 'center', borderRadius: radii.control },
  toggleText: { ...typography.small, color: colors.primary, flexShrink: 1 },
  details: { gap: spacing.sm, padding: spacing.sm },
  body: { ...typography.small, color: colors.secondaryText, flexShrink: 1 },
  error: { ...typography.small, color: colors.error, flexShrink: 1 },
});
