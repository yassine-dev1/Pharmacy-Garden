import { useCallback, useRef, useState } from 'react';
import { Link, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { MAX_NEAREST_LIMIT } from '../api/types';
import { ActionButton, Panel, Screen } from '../components/Interface';
import { DutyFilters } from '../features/duty/DutyFilters';
import { parseSearchLimit, SEARCH_LIMIT_ERROR } from '../features/nearest/searchLimit';
import { useNearest } from '../features/nearest/useNearest';
import { colors, radii, spacing, typography } from '../theme';

const secondaryLinks = [
  { href: '/status', title: 'Pharmacies et signalements', detail: 'Consulter les signalements récents', icon: '+' },
  { href: '/coverage', title: 'Carte de couverture', detail: 'Voir les zones proches d’une garde', icon: '▦' },
  { href: '/position-buffer', title: 'Zone autour de moi', detail: 'Voir les pharmacies dans un rayon', icon: '◎' },
] as const;

export default function HomeScreen() {
  const router = useRouter();
  const { notice } = useLocalSearchParams<{ notice?: string }>();
  const { state, search, searchDemo, setFilter, setLimit } = useNearest();
  const [limitText, setLimitText] = useState(() => String(state.limit));
  const [limitInvalid, setLimitInvalid] = useState(false);
  const navigating = useRef(false);
  const loading = state.status === 'loading' || state.status === 'locating' || state.settingsOpening;
  const limit = parseSearchLimit(limitText);
  const permissionRefused = state.status === 'error' &&
    (state.error.code === 'permission_denied' || state.error.code === 'permission_blocked');
  const showDemoLink = process.env.EXPO_PUBLIC_DEMO_MODE === 'true' || permissionRefused;
  useFocusEffect(useCallback(() => { navigating.current = false; }, []));

  function updateLimit(value: string) {
    setLimitText(value);
    setLimitInvalid(false);
  }

  function stepLimit(step: -1 | 1) {
    if (loading || limit === null) return;
    const next = limit + step;
    if (next >= 1 && next <= MAX_NEAREST_LIMIT) updateLimit(String(next));
  }

  function findNearest(source: 'current' | 'demo') {
    if (navigating.current || loading) return;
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
        {notice === 'map-session-expired' ? (
          <Text accessibilityRole="alert" style={styles.limitError}>
            La carte est indisponible. Lancez une recherche.
          </Text>
        ) : null}
        <Panel style={styles.searchPanel}>
          <Text accessibilityRole="header" style={styles.title}>Trouver une pharmacie de garde</Text>
          <DutyFilters value={state.filter} onChange={setFilter} disabled={loading} />
          <View style={styles.limitGroup}>
            <Text style={styles.limitLabel}>Nombre de pharmacies</Text>
            <View style={styles.stepper}>
              <ActionButton title="−" variant="outline" accessibilityLabel="Diminuer le nombre de pharmacies"
                disabled={loading || limit === null || limit === 1} onPress={() => stepLimit(-1)} style={styles.stepButton} />
              <TextInput accessibilityLabel={`Nombre de pharmacies, de 1 à ${MAX_NEAREST_LIMIT}`} inputMode="numeric"
                editable={!loading} accessibilityState={{ disabled: loading }} value={limitText} onChangeText={updateLimit}
                style={[styles.limitInput, loading && styles.buttonDisabled, loading && styles.disabledText,
                  limitInvalid && styles.limitInvalid]} />
              <ActionButton title="+" variant="outline" accessibilityLabel="Augmenter le nombre de pharmacies"
                disabled={loading || limit === null || limit === MAX_NEAREST_LIMIT}
                onPress={() => stepLimit(1)} style={styles.stepButton} />
            </View>
          </View>
          {limitInvalid ? (
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.limitError}>{SEARCH_LIMIT_ERROR}</Text>
          ) : null}
          <ActionButton title={loading ? 'Recherche en cours…' : 'Rechercher près de moi'} busy={loading} spinner
            disabled={loading} onPress={() => findNearest('current')} style={styles.button} />
          <Text style={styles.positionNote}>Votre position sera demandée au lancement.</Text>
        </Panel>
        {showDemoLink ? (
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: loading }} disabled={loading}
            onPress={() => findNearest('demo')}
            style={({ pressed }) => [styles.demoLink, pressed && styles.linkPressed, loading && styles.buttonDisabled]}>
            <Text style={[styles.demoLinkText, loading && styles.disabledText]}>Utiliser la position de démo</Text>
          </Pressable>
        ) : null}
        <View style={styles.featureLinks}>
          {secondaryLinks.map(({ href, title, detail, icon }) => (
            <Link key={href} href={href} asChild>
              <Pressable accessibilityRole="link" accessibilityLabel={`${title}. ${detail}`}>
                {({ pressed }) => (
                  // Expo Router's Slot merges style as an object. Keep the press-dependent style on the row.
                  <View style={[styles.featureLink, pressed && styles.linkPressed]}>
                    <View style={styles.featureLinkIcon} accessible={false} accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants">
                      <Text style={styles.featureLinkSymbol}>{icon}</Text>
                    </View>
                    <View style={styles.featureLinkCopy}>
                      <Text style={styles.featureLinkTitle}>{title}</Text>
                      <Text style={styles.featureLinkDetail}>{detail}</Text>
                    </View>
                    <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                      <Text style={styles.featureLinkSymbol}>›</Text>
                    </View>
                  </View>
                )}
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
  searchPanel: { gap: spacing.sm },
  title: { ...typography.section, color: colors.text },
  positionNote: { ...typography.caption, color: colors.secondaryText },
  limitGroup: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  limitLabel: { ...typography.label, color: colors.text, flexGrow: 1, flexShrink: 1, flexBasis: 120 },
  stepper: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.xs, flexGrow: 1 },
  stepButton: { paddingHorizontal: spacing.sm },
  limitInput: { ...typography.body, minHeight: spacing.touch, minWidth: spacing.touch + spacing.lg, flex: 1,
    textAlign: 'center', paddingHorizontal: spacing.xs, paddingVertical: spacing.xs, borderWidth: 1,
    borderRadius: radii.control, borderColor: colors.primary, backgroundColor: colors.surface, color: colors.text },
  limitInvalid: { borderColor: colors.error },
  limitError: { ...typography.small, color: colors.error, backgroundColor: colors.errorSurface, padding: spacing.sm },
  button: { minHeight: 56 },
  buttonDisabled: { backgroundColor: colors.disabledBackground, borderColor: colors.disabledText },
  disabledText: { color: colors.disabledText },
  demoLink: { minHeight: spacing.touch, minWidth: spacing.touch, alignSelf: 'center', justifyContent: 'center',
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.control,
    borderWidth: 1, borderColor: 'transparent' },
  demoLinkText: { ...typography.label, color: colors.primary, textAlign: 'center', textDecorationLine: 'underline' },
  featureLinks: { gap: spacing.sm },
  featureLink: { minHeight: spacing.touch, minWidth: spacing.touch, flexDirection: 'row', alignItems: 'center',
    gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.control,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  linkPressed: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  featureLinkCopy: { flex: 1, minWidth: 0 },
  featureLinkTitle: { ...typography.label, color: colors.text },
  featureLinkDetail: { ...typography.caption, color: colors.secondaryText },
  featureLinkIcon: { backgroundColor: colors.primarySoft, borderRadius: radii.control, alignItems: 'center',
    justifyContent: 'center', minWidth: spacing.section, minHeight: spacing.section, paddingHorizontal: spacing.xs },
  featureLinkSymbol: { ...typography.section, color: colors.primary, textAlign: 'center' },
});
