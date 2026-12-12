import { useCallback, useRef, useState } from 'react';
import { Link, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useNearest } from '../features/nearest/useNearest';
import { LocationSummary } from '../features/nearest/LocationSummary';
import { colors, radii, spacing, typography } from '../theme';
import { DutyFilters } from '../features/duty/DutyFilters';
import { parseSearchLimit, SEARCH_LIMIT_ERROR } from '../features/nearest/searchLimit';

export default function HomeScreen() {
  const router = useRouter();
  const { notice } = useLocalSearchParams<{ notice?: string }>();
  const { state, search, searchDemo, setFilter, setLimit } = useNearest();
  const [limitText, setLimitText] = useState(() => String(state.limit));
  const [limitInvalid, setLimitInvalid] = useState(false);
  const navigating = useRef(false);
  const loading = state.status === 'loading' || state.status === 'locating' || state.settingsOpening;
  useFocusEffect(useCallback(() => { navigating.current = false; }, []));

  function findNearest(source: 'current' | 'demo') {
    if (navigating.current || loading) return;
    const limit = parseSearchLimit(limitText);
    if (limit === null) {
      setLimitInvalid(true);
      return;
    }
    if (!setLimit(limit)) return;
    navigating.current = true;
    if (!(source === 'demo' ? searchDemo() : search())) {
      navigating.current = false;
      return;
    }
    // navigate reuses an existing result route; never force-push duplicate pages.
    router.navigate('/result');
  }

  return (
    <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>UNE PHARMACIE OUVERTE</Text>
        <Text accessibilityRole="header" style={styles.title}>Trouvez la plus proche.</Text>
        {notice === 'map-session-expired' ? (
          <Text accessibilityRole="alert" style={styles.description}>
            La carte n’a plus de résultats en mémoire. Lancez une nouvelle recherche pour l’afficher.
          </Text>
        ) : null}
        <Text style={styles.description}>Recherchez une pharmacie ouverte autour de votre position actuelle.</Text>
        <LocationSummary location={null} />
        <DutyFilters value={state.filter} onChange={setFilter} disabled={loading} />
        <View style={styles.limitGroup}>
          <Text style={styles.limitLabel}>Nombre de pharmacies (1 à 10)</Text>
          <TextInput accessibilityLabel="Nombre de pharmacies, de 1 à 10" inputMode="numeric"
            editable={!loading} accessibilityState={{ disabled: loading }} value={limitText}
            onChangeText={value => { setLimitText(value); setLimitInvalid(false); }}
            style={[styles.limitInput, loading && styles.buttonDisabled, limitInvalid && styles.limitInvalid]} />
          {limitInvalid ? (
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.limitError}>{SEARCH_LIMIT_ERROR}</Text>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: loading, busy: loading }}
          disabled={loading}
          onPress={() => findNearest('current')}
          style={({ pressed }) => [styles.button, pressed && styles.buttonPressed, loading && styles.buttonDisabled]}
        >
          {loading ? <ActivityIndicator color={colors.disabledText} /> : null}
          <Text style={[styles.buttonText, loading && styles.disabledText]}>{loading ? 'Recherche en cours…' : 'Trouver la pharmacie la plus proche'}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: loading }}
          disabled={loading}
          onPress={() => findNearest('demo')}
          style={({ pressed }) => [styles.secondaryButton, pressed && styles.secondaryPressed, loading && styles.buttonDisabled]}
        >
          <Text style={[styles.secondaryText, loading && styles.disabledText]}>Utiliser la position de démo</Text>
        </Pressable>
        <View style={styles.featureLinks}>
          <Link href="/status" asChild>
            <Pressable accessibilityRole="button" style={({ pressed }) => [styles.featureLink, pressed && styles.secondaryPressed]}>
              <Text style={styles.featureLinkText}>Voir les pharmacies ouvertes et signaler leur état</Text>
            </Pressable>
          </Link>
          <Link href="/coverage" asChild>
            <Pressable accessibilityRole="button" style={({ pressed }) => [styles.featureLink, pressed && styles.secondaryPressed]}>
              <Text style={styles.featureLinkText}>Afficher la carte de couverture</Text>
            </Pressable>
          </Link>
          <Link href="/position-buffer" asChild>
            <Pressable accessibilityRole="button" style={({ pressed }) => [styles.featureLink, pressed && styles.secondaryPressed]}>
              <Text style={styles.featureLinkText}>Zone autour de moi</Text>
            </Pressable>
          </Link>
        </View>
        <Text style={styles.footnote}>Distances à vol d’oiseau · localisation uniquement à votre demande</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, justifyContent: 'flex-start', padding: spacing.xl, paddingTop: spacing.section,
    maxWidth: 560, width: '100%', alignSelf: 'center', gap: spacing.xl },
  eyebrow: { ...typography.eyebrow, color: colors.secondaryText },
  title: { ...typography.display, color: colors.text },
  description: { ...typography.body, color: colors.secondaryText },
  limitGroup: { gap: spacing.xs },
  limitLabel: { ...typography.label, color: colors.secondaryText },
  limitInput: { ...typography.body, minHeight: 48, minWidth: 48, padding: spacing.md, borderWidth: 1,
    borderRadius: radii.control, borderColor: colors.primary, backgroundColor: colors.surface, color: colors.text },
  limitInvalid: { borderColor: colors.error },
  limitError: { ...typography.small, color: colors.error, backgroundColor: colors.errorSurface, padding: spacing.sm },
  button: { minHeight: 56, borderRadius: radii.control, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center', padding: spacing.lg, gap: spacing.sm },
  buttonPressed: { backgroundColor: colors.primaryPressed },
  buttonDisabled: { backgroundColor: colors.disabledBackground, borderColor: colors.disabledText },
  disabledText: { color: colors.disabledText },
  buttonText: { ...typography.action, color: colors.surface, textAlign: 'center', flexShrink: 1, maxWidth: '100%' },
  secondaryButton: { minHeight: 52, padding: spacing.lg, alignItems: 'center', justifyContent: 'center',
    borderRadius: radii.control, borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.surface },
  secondaryPressed: { backgroundColor: colors.primarySoft },
  secondaryText: { ...typography.action, color: colors.primary, textAlign: 'center', flexShrink: 1, maxWidth: '100%' },
  featureLinks: { gap: spacing.sm },
  featureLink: { minHeight: 48, padding: spacing.md, borderRadius: radii.control,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, justifyContent: 'center' },
  featureLinkText: { ...typography.caption, color: colors.primary, textAlign: 'center' },
  footnote: { ...typography.caption, color: colors.secondaryText, textAlign: 'center' },
});
