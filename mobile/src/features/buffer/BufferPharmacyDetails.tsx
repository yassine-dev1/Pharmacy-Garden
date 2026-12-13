import { useMemo, useSyncExternalStore } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { NearestPharmacy } from '../../api/types';
import { DutyBadge } from '../../components/DutyBadge';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { buildCallUrl, createExternalActions } from '../nearest/externalActions';
import { formatDistance } from '../nearest/routeFormatting';
import { colors, radii, spacing, typography } from '../../theme';

export function BufferPharmacyDetails({ pharmacy, onClose }: { pharmacy: NearestPharmacy; onClose(): void }) {
  const { phone, latitude, longitude } = pharmacy;
  const actions = useMemo(() => createExternalActions({ phone, latitude, longitude }), [phone, latitude, longitude]);
  const actionState = useSyncExternalStore(actions.subscribe, actions.getSnapshot, actions.getSnapshot);
  const busy = actionState.pending !== null;
  const reducedMotion = useReducedMotion();

  return (
    <Modal transparent animationType={reducedMotion ? 'none' : 'slide'} onRequestClose={onClose}>
      <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.overlay}>
        <ScrollView style={styles.sheet} contentContainerStyle={styles.content} accessibilityViewIsModal>
          <Text accessibilityRole="header" style={styles.title}>{pharmacy.name}</Text>
          <DutyBadge active={pharmacy.has_active_24h_duty} />
          <Text style={styles.body}>{pharmacy.address.trim() || 'Adresse non disponible'}</Text>
          <Text style={styles.body}>{formatDistance(pharmacy.distance_m)} à vol d’oiseau</Text>
          {actionState.error ? <Text accessibilityRole="alert" style={styles.error}>
            Ouverture impossible. Réessayez.
          </Text> : null}
          <View style={styles.actions}>
            {buildCallUrl(phone) ? (
              <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy}
                style={styles.button} onPress={() => { void actions.run('call'); }}>
                <Text style={styles.buttonText}>Appeler</Text>
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy}
              style={styles.button} onPress={() => { void actions.run('navigate'); }}>
              <Text style={styles.buttonText}>Naviguer</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.button}>
              <Text style={styles.buttonText}>Fermer</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim, padding: spacing.md },
  sheet: { flexGrow: 0, maxHeight: '85%', backgroundColor: colors.surface, borderRadius: radii.card },
  content: { padding: spacing.lg, gap: spacing.sm },
  title: { ...typography.heading, color: colors.text },
  body: { ...typography.body, color: colors.secondaryText },
  error: { ...typography.small, color: colors.error, backgroundColor: colors.errorSurface, padding: spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  button: { minHeight: 48, minWidth: 48, flexGrow: 1, flexShrink: 1, justifyContent: 'center', alignItems: 'center',
    borderRadius: radii.control, borderWidth: 1, borderColor: colors.primary, padding: spacing.sm },
  buttonText: { ...typography.action, textAlign: 'center', color: colors.primary, flexShrink: 1 },
});
