import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { AppState, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import type { DrivingRoute, NearestPharmacy } from '../../api/types';
import { createExternalActions } from './externalActions';
import { DistanceSummary } from './DistanceSummary';
import type { RouteState } from './SearchProvider';
import { DutyBadge } from '../../components/DutyBadge';
import { ActionButton, Panel } from '../../components/Interface';
import { colors, radii, spacing, typography } from '../../theme';

export function PharmacyCard({ pharmacy, route, routeStatus, isDemo = false, rank = 1 }: {
  pharmacy: NearestPharmacy; route?: DrivingRoute | null; routeStatus?: RouteState['status']; isDemo?: boolean; rank?: number;
}) {
  // A new result gets a new action state, including when the pharmacy ID is unchanged.
  const actions = useMemo(() => createExternalActions(pharmacy), [pharmacy]);
  const state = useSyncExternalStore(actions.subscribe, actions.getSnapshot, actions.getSnapshot);
  const phone = pharmacy.phone?.trim() || null;
  const busy = state.pending !== null;
  const [detailsOpen, setDetailsOpen] = useState(false);
  const { fontScale } = useWindowDimensions();
  const actionCell = [styles.actionCell, { flexBasis: Math.ceil(92 * fontScale) }];
  useEffect(() => {
    let previous = AppState.currentState;
    const subscription = AppState.addEventListener('change', next => {
      if (next === 'active' && (previous === 'background' || previous === 'inactive')) {
        actions.releasePending();
      }
      previous = next;
    });
    return () => { subscription.remove(); actions.releasePending(); };
  }, [actions]);

  return (
    <Panel style={styles.card}>
      <Text style={styles.eyebrow}>{rank === 1 ? 'La plus proche' : `Résultat ${rank}`}</Text>
      <Text accessibilityRole="header" style={styles.name}>{pharmacy.name}</Text>
      <DutyBadge active={pharmacy.has_active_24h_duty} />
      <DistanceSummary airDistanceM={pharmacy.distance_m} route={route} status={routeStatus} />
      {isDemo && phone === '0000000000' ? (
        <Text style={styles.caption}>Numéro fictif de démonstration : ne lancez pas l’appel.</Text>
      ) : null}
      <View style={styles.actions}>
        <ActionButton title={state.pending === 'call' ? 'Ouverture…' : 'Appeler'} accessibilityLabel="Appeler la pharmacie"
          disabled={!phone || busy} busy={state.pending === 'call'} onPress={() => { void actions.run('call'); }} style={actionCell} />
        <ActionButton title={state.pending === 'navigate' ? 'Ouverture…' : 'Naviguer'} accessibilityLabel="Naviguer vers la pharmacie"
          variant="outline" disabled={busy} busy={state.pending === 'navigate'} onPress={() => { void actions.run('navigate'); }} style={actionCell} />
        <ActionButton title={state.pending === 'whatsapp' ? 'Ouverture…' : 'WhatsApp'} accessibilityLabel="Partager sur WhatsApp"
          variant="outline" disabled={busy} busy={state.pending === 'whatsapp'} onPress={() => { void actions.run('whatsapp'); }} style={actionCell} />
      </View>
      <Text style={styles.caption}>Appelez la pharmacie avant de vous déplacer.</Text>
      {state.error ? (
        <View style={styles.feedback} accessibilityLiveRegion="polite">
          <Text accessibilityRole="alert" style={[styles.value, styles.errorText]}>{state.error.message}</Text>
          {state.error.value ? <Text selectable style={[styles.value, styles.errorText]}>{state.error.value}</Text> : null}
          {state.error.offerShare ? (
            <ActionButton title="Partager autrement" variant="outline" disabled={busy} style={styles.button}
              onPress={() => { void actions.run('share'); }} />
          ) : null}
        </View>
      ) : null}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: detailsOpen }}
        style={({ pressed }) => [styles.toggle, pressed && styles.togglePressed]} onPress={() => setDetailsOpen(open => !open)}>
        <Text style={styles.toggleLabel}>Adresse et téléphone {detailsOpen ? '−' : '+'}</Text>
      </Pressable>
      {detailsOpen ? <View style={styles.details}>
        <Text style={styles.label}>Adresse</Text>
        <Text selectable style={styles.value}>{pharmacy.address.trim() || 'Adresse non disponible'}</Text>
        <Text style={styles.label}>Téléphone</Text>
        <Text selectable style={styles.value}>{phone || 'Numéro indisponible'}</Text>
      </View> : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.lg, gap: spacing.md, borderTopWidth: 4, borderTopColor: colors.primary,
    shadowColor: colors.shadow, shadowRadius: spacing.shadowRadius, shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: spacing.shadowOffset }, elevation: 2 },
  eyebrow: { ...typography.label, color: colors.primary },
  name: { ...typography.pharmacyName, color: colors.text, flexShrink: 1 },
  caption: { ...typography.small, color: colors.secondaryText },
  details: { gap: spacing.sm },
  label: { ...typography.label, color: colors.secondaryText, marginTop: spacing.xs },
  value: { ...typography.body, color: colors.text, flexShrink: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actionCell: { flexGrow: 1, flexShrink: 1, minHeight: spacing.touch, paddingHorizontal: spacing.xs },
  button: { minHeight: spacing.touch, minWidth: 132 },
  toggle: { minHeight: spacing.touch, minWidth: spacing.touch, justifyContent: 'center', paddingHorizontal: spacing.sm,
    borderRadius: radii.control, borderTopWidth: 1, borderTopColor: colors.border },
  toggleLabel: { ...typography.label, color: colors.primary, flexShrink: 1 },
  togglePressed: { backgroundColor: colors.primarySoft },
  feedback: { padding: spacing.lg, borderRadius: radii.control, backgroundColor: colors.errorSurface, gap: spacing.sm },
  errorText: { color: colors.error },
});
