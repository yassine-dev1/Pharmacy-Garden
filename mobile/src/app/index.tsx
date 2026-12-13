import { useCallback, useRef, useState } from 'react';
import { Link, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { ActionButton, Panel, Screen } from '../components/Interface';
import { useNearest } from '../features/nearest/useNearest';
import { colors, radii, spacing, typography } from '../theme';
import { DutyFilters } from '../features/duty/DutyFilters';
import { parseSearchLimit, SEARCH_LIMIT_ERROR } from '../features/nearest/searchLimit';

const secondaryLinks = [
  { href: '/status', label: 'Pharmacies et signalements' },
  { href: '/coverage', label: 'Carte de couverture' },
  { href: '/position-buffer', label: 'Zone autour de moi' },
] as const;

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
    <Screen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <Text accessibilityRole="header" style={styles.title}>Trouver une pharmacie ouverte</Text>
          <Text style={styles.heroNote}>Votre position sera demandée au lancement.</Text>
        </View>
        {notice === 'map-session-expired' ? (
          <Text accessibilityRole="alert" style={styles.limitError}>
            La carte est indisponible. Lancez une recherche.
          </Text>
        ) : null}
        <Panel>
          <DutyFilters value={state.filter} onChange={setFilter} disabled={loading} />
          <View style={styles.limitGroup}>
            <Text style={styles.limitLabel}>Résultats (1 à 10)</Text>
            <TextInput accessibilityLabel="Nombre de pharmacies, de 1 à 10" inputMode="numeric"
              editable={!loading} accessibilityState={{ disabled: loading }} value={limitText}
              onChangeText={value => { setLimitText(value); setLimitInvalid(false); }}
              style={[styles.limitInput, loading && styles.buttonDisabled, limitInvalid && styles.limitInvalid]} />
          </View>
          {limitInvalid ? (
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.limitError}>{SEARCH_LIMIT_ERROR}</Text>
          ) : null}
          <ActionButton title={loading ? 'Recherche en cours…' : 'Rechercher près de moi'} busy={loading} spinner
            disabled={loading} onPress={() => findNearest('current')} style={styles.button} />
        </Panel>
        <ActionButton title="Utiliser la position de démo" variant="quiet"
          disabled={loading} onPress={() => findNearest('demo')} />
        <View style={styles.featureLinks}>
          {secondaryLinks.map(({ href, label }) => (
            <Link key={href} href={href} asChild>
              <Pressable accessibilityRole="link" accessibilityLabel={label}
                style={({ pressed }) => [styles.featureLink, pressed && styles.featureLinkPressed]}>
                <Text style={styles.featureLinkText}>{label}</Text>
                <View style={styles.featureLinkIcon} accessible={false} accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants">
                  <Text style={styles.featureLinkArrow}>›</Text>
                </View>
              </Pressable>
            </Link>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, padding: spacing.lg, maxWidth: 560, width: '100%', alignSelf: 'center', gap: spacing.md },
  hero: { borderRadius: radii.card, padding: spacing.xl, backgroundColor: colors.primaryStrong, gap: spacing.sm },
  title: { ...typography.display, color: colors.surface },
  heroNote: { ...typography.caption, color: colors.primarySoft },
  limitGroup: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  limitLabel: { ...typography.label, color: colors.text, flexGrow: 1, flexShrink: 1 },
  limitInput: { ...typography.body, minHeight: spacing.touch, minWidth: spacing.touch, flexShrink: 1,
    textAlign: 'center', paddingHorizontal: spacing.md, borderWidth: 1,
    borderRadius: radii.control, borderColor: colors.primary, backgroundColor: colors.surface, color: colors.text },
  limitInvalid: { borderColor: colors.error },
  limitError: { ...typography.small, color: colors.error, backgroundColor: colors.errorSurface, padding: spacing.sm },
  button: { minHeight: 56 },
  buttonDisabled: { backgroundColor: colors.disabledBackground, borderColor: colors.disabledText, color: colors.disabledText },
  featureLinks: { gap: spacing.sm },
  featureLink: { minHeight: spacing.touch, minWidth: spacing.touch, flexDirection: 'row', alignItems: 'center',
    gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.control,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  featureLinkPressed: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  featureLinkText: { ...typography.label, color: colors.primary, flex: 1, minWidth: 0 },
  featureLinkIcon: { backgroundColor: colors.primarySoft, borderRadius: radii.chip,
    alignItems: 'center', justifyContent: 'center', minWidth: spacing.xxl, paddingHorizontal: spacing.xs },
  featureLinkArrow: { ...typography.section, color: colors.primary, textAlign: 'center' },
});
