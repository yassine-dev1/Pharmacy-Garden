import { useMemo, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radii, spacing, typography } from '../../theme';
import { DutyFilters } from '../duty/DutyFilters';
import { BufferMap } from './BufferMap';
import { BufferPharmacyDetails } from './BufferPharmacyDetails';
import { RADIUS_ERROR } from './bufferGeometry';
import type { BufferError } from './bufferSession';
import { useBufferLocation } from './useBufferLocation';
import { BUFFER_MARKER_LIMIT, visibleRadiusPharmacies } from './radiusSearch';
import { useRadiusSearch } from './useRadiusSearch';

const errors: Record<BufferError, string> = {
  permission: 'Localisation refusée. Autorisez-la dans les réglages.',
  blocked: 'Accès bloqué. Autorisez la localisation dans les réglages.',
  services: 'Localisation désactivée. Activez-la sur votre téléphone.',
  unavailable: 'Position introuvable. Réessayez.',
  timeout: 'La position tarde à s’afficher. Réessayez.',
};

const kmLabel = (meters: number) => String(meters / 1_000).replace('.', ',');

export function BufferScreen() {
  const { session, state, start, stop, setRadiusText } = useBufferLocation();
  const search = useRadiusSearch(session);
  const opening = useRef(false);
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [settingsFailed, setSettingsFailed] = useState(false);
  const active = state.status !== 'idle' && state.status !== 'error';
  const settingsAvailable = state.error === 'permission' || state.error === 'blocked' || state.error === 'services';
  const accuracy = state.fix?.accuracyM ?? null;
  const approximate = accuracy === null || accuracy > 100;
  const radiusKm = kmLabel(state.radiusM);
  const result = search.state.result;
  const loadingResults = search.state.status === 'pending';
  const visible = useMemo(() => visibleRadiusPharmacies(result,
    state.fix ? { center: state.fix, radiusM: state.radiusM } : null, search.state.filter),
  [result, state.fix, state.radiusM, search.state.filter]);
  const selected = visible.find(pharmacy => pharmacy.id === search.state.selectedId);
  const previousArea = result && (result.center.latitude !== state.fix?.latitude
    || result.center.longitude !== state.fix?.longitude || result.filter !== search.state.filter || result.radiusM !== state.radiusM);

  async function openSettings() {
    if (opening.current) return;
    opening.current = true;
    setSettingsBusy(true);
    setSettingsFailed(false);
    try { await Linking.openSettings(); }
    catch { setSettingsFailed(true); }
    finally { opening.current = false; setSettingsBusy(false); }
  }

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.screen}>
      <ScrollView style={active ? styles.activeControls : undefined} contentContainerStyle={styles.controls}
        keyboardShouldPersistTaps="handled">
        <Text style={styles.body}>Le cercle suit votre position tant que l’écran est ouvert.</Text>
        <Text style={styles.body}>Votre position est envoyée au serveur de recherche, sans être enregistrée.</Text>
        <View style={styles.field}>
          <Text style={styles.label}>Rayon (km)</Text>
          <TextInput accessibilityLabel="Rayon en kilomètres" accessibilityHint="De 0,1 à 200 kilomètres"
            inputMode="decimal" value={state.radiusText} onChangeText={setRadiusText}
            style={[styles.input, state.radiusInvalid && styles.invalid]} />
          {state.radiusInvalid ? <Text accessibilityRole="alert" style={styles.error}>{RADIUS_ERROR} Le dernier rayon valide reste appliqué.</Text> : null}
          <Text style={styles.label}>Rayon appliqué · {radiusKm} km</Text>
        </View>
        <DutyFilters value={search.state.filter} onChange={search.setFilter} />
        {state.error ? <Text accessibilityRole="alert" style={styles.error}>{errors[state.error]}</Text> : null}
        {state.status === 'permission' ? <Text style={styles.body}>Vérification de l’autorisation…</Text> : null}
        {state.status === 'locating' ? <Text style={styles.body}>Localisation en cours…</Text> : null}
        {state.status === 'paused' ? <Text style={styles.body}>Suivi en pause.</Text> : null}
        {state.fix ? <View style={styles.field}>
          <Text style={styles.body}>Précision · {accuracy === null ? 'inconnue' : `± ${Math.ceil(accuracy)} m`}</Text>
          {approximate ? <Text style={styles.error}>
            {accuracy === null ? 'Position à confirmer.' : 'Position approximative.'}
          </Text> : null}
          <Text style={styles.body}>Position mesurée à {new Date(state.fix.timestamp).toLocaleTimeString('fr-FR')}</Text>
        </View> : null}
        {state.fix ? <View style={styles.field}>
          {loadingResults ? <Text accessibilityLiveRegion="polite" style={styles.body}>
            {result ? 'Actualisation…' : 'Recherche des pharmacies…'}
          </Text> : null}
          {result ? <>
            <Text accessibilityRole="header" style={styles.label}>{result.total === 0
              ? `Aucune pharmacie de garde dans ${kmLabel(result.radiusM)} km`
              : `${result.total} ${result.total === 1 ? 'pharmacie' : 'pharmacies'} de garde dans ${kmLabel(result.radiusM)} km`}</Text>
            {result.total === 0 && search.state.status === 'ready' && !previousArea ? (
              <Text style={styles.body}>Augmentez le rayon.</Text>
            ) : null}
            {result.truncated ? <Text style={styles.body}>
              La carte affiche les {BUFFER_MARKER_LIMIT} pharmacies les plus proches.
            </Text> : null}
            {previousArea || search.state.status === 'error' ? <Text style={styles.body}>
              Le nombre affiché date de la dernière recherche.
            </Text> : null}
            <Text style={styles.body}>Résultats mis à jour à {new Date(result.updatedAt).toLocaleTimeString('fr-FR')}</Text>
            {visible.length ? <Text style={styles.legend}>Repères + · pharmacies de garde</Text> : null}
          </> : null}
          {search.state.error ? <Text accessibilityRole="alert" style={styles.error}>{search.state.error}</Text> : null}
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: loadingResults }} disabled={loadingResults}
            style={[styles.button, loadingResults && styles.disabledButton]} onPress={search.refresh}>
            <Text style={[styles.buttonText, loadingResults && styles.disabledText]}>
              {search.state.status === 'error' ? 'Réessayer la recherche' : 'Actualiser'}
            </Text>
          </Pressable>
        </View> : null}
        <Pressable accessibilityRole="button" style={styles.button} onPress={active ? stop : () => {
          setSettingsFailed(false);
          start();
        }}>
          <Text style={styles.buttonText}>{active ? 'Arrêter' : state.error ? 'Réessayer' : 'Démarrer'}</Text>
        </Pressable>
        {settingsAvailable ? (
          <Pressable accessibilityRole="button" disabled={settingsBusy} accessibilityState={{ disabled: settingsBusy }}
            style={styles.button} onPress={() => { void openSettings(); }}>
            <Text style={styles.buttonText}>{settingsBusy ? 'Ouverture…' : 'Ouvrir les réglages'}</Text>
          </Pressable>
        ) : null}
        {settingsFailed ? <Text accessibilityRole="alert" style={styles.error}>Ouverture impossible. Passez par les réglages du téléphone.</Text> : null}
      </ScrollView>
      {active ? <View style={styles.map}><BufferMap fix={state.fix} radiusM={state.radiusM}
        pharmacies={visible} onSelect={search.select} /></View> : null}
      {selected ? <BufferPharmacyDetails key={selected.id} pharmacy={selected} onClose={() => search.select(null)} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  activeControls: { flexGrow: 0, maxHeight: '55%' },
  controls: { padding: spacing.md, gap: spacing.md },
  field: { gap: spacing.xs, backgroundColor: colors.surface, borderRadius: radii.control, padding: spacing.md },
  body: { ...typography.small, color: colors.secondaryText },
  label: { ...typography.label, color: colors.text },
  input: { ...typography.body, minHeight: 48, minWidth: 48, padding: spacing.md, borderWidth: 1,
    borderRadius: radii.control, borderColor: colors.primary, backgroundColor: colors.surface, color: colors.text },
  invalid: { borderColor: colors.error },
  error: { ...typography.small, color: colors.error, backgroundColor: colors.errorSurface, padding: spacing.sm },
  legend: { ...typography.label, color: colors.mapRadiusPharmacy },
  button: { minHeight: 48, minWidth: 48, padding: spacing.sm, justifyContent: 'center', alignItems: 'center',
    borderRadius: radii.control, backgroundColor: colors.primary },
  buttonText: { ...typography.action, color: colors.surface, textAlign: 'center' },
  disabledButton: { backgroundColor: colors.disabledBackground },
  disabledText: { color: colors.disabledText },
  map: { flex: 1, paddingHorizontal: spacing.md, paddingBottom: spacing.sm },
});
