import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AcceptedConfirmation } from '../../api/types';
import { Panel } from '../../components/Interface';
import { createConfirmationActions } from './confirmationActions';
import { colors, radii, spacing, typography } from '../../theme';

const reportColors = { open: colors.success, closed: colors.error };

export function ConfirmationPanel({ pharmacyId, onAccepted }: {
  pharmacyId: number; onAccepted?: (report: AcceptedConfirmation) => void;
}) {
  const callback = useRef(onAccepted);
  callback.current = onAccepted;
  const actions = useMemo(() => createConfirmationActions(pharmacyId, report => callback.current?.(report)), [pharmacyId]);
  const { sending, notice, error } = useSyncExternalStore(actions.subscribe, actions.getSnapshot, actions.getSnapshot);
  useEffect(() => { actions.activate(); return () => actions.dispose(); }, [actions]);

  return (
    <Panel style={styles.container}>
      <Text accessibilityRole="header" style={styles.label}>Signaler l’ouverture</Text>
      <View style={styles.buttons}>
        {(['open', 'closed'] as const).map((status) => {
          const label = status === 'open' ? 'Elle est ouverte' : 'Elle est fermée';
          return (
            <Pressable
              key={status}
              accessibilityRole="button"
              accessibilityState={{ disabled: sending !== null, busy: sending === status }}
              disabled={sending !== null}
              onPress={() => { void actions.send(status); }}
              style={({ pressed }) => [
                styles.button,
                { borderColor: reportColors[status] },
                pressed && styles.pressed,
                sending !== null && styles.disabled,
              ]}
            >
              <Text style={[styles.buttonText, { color: reportColors[status] }, sending !== null && styles.disabledText]}>
                {sending === status ? 'Envoi…' : label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {notice ? <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text> : null}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm, padding: spacing.md },
  label: { ...typography.label, color: colors.secondaryText },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  button: {
    flexGrow: 1, flexShrink: 1, flexBasis: 126, minHeight: spacing.touch, minWidth: spacing.touch, padding: spacing.sm,
    borderRadius: radii.control, borderWidth: 1, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  pressed: { backgroundColor: colors.primarySoft },
  disabled: { backgroundColor: colors.disabledBackground, borderColor: colors.disabledBackground },
  disabledText: { color: colors.disabledText },
  buttonText: { ...typography.label, textAlign: 'center', flexShrink: 1 },
  notice: { ...typography.caption, color: colors.primary },
  error: { ...typography.caption, color: colors.error },
});
