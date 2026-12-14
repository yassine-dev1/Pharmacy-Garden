import { useMemo } from 'react';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { PharmacyCard } from '../features/nearest/PharmacyCard';
import { useNearest } from '../features/nearest/useNearest';
import { LocationSummary } from '../features/nearest/LocationSummary';
import { LocationError } from '../hooks/useLocation';
import { PharmacyMap } from '../components/PharmacyMap';
import { ActionButton, Screen, StatePanel } from '../components/Interface';
import { RouteDetails } from '../features/nearest/RouteDetails';
import { positionsFromGeoJson } from '../components/mapGeometry';
import { colors, spacing, typography } from '../theme';
import { ConfirmationPanel } from '../features/confirmations/ConfirmationPanel';
import { SourceCredits, SourcesPrivacy } from '../features/nearest/SourcesPrivacy';
import { NearestList } from '../features/nearest/NearestList';

export default function ResultScreen() {
  const router = useRouter();
  const { state, search, searchDemo, retry, retryRoute, openSettings, selectPharmacy, acceptedConfirmation } = useNearest();
  const loading = state.status === 'loading' || state.status === 'locating' || state.settingsOpening;
  const first = state.status === 'success' ? state.results.find(row => row.id === state.selectedId) : undefined;
  const mapPharmacies = useMemo(() => state.results.map((row, index) => ({ id: row.id, name: row.name,
    latitude: row.latitude, longitude: row.longitude, rank: index + 1 })), [state.results]);
  const routeCoordinates = useMemo(() => state.route.data
    ? positionsFromGeoJson(state.route.data.geometry.coordinates) : undefined, [state.route.data]);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        {!first ? <LocationSummary location={state.location} /> : null}
        {state.reportNotice ? <Text accessibilityLiveRegion="polite" style={styles.body}>{state.reportNotice}</Text> : null}

        {state.status === 'loading' || state.status === 'locating' ? (
          <StatePanel tone="loading" style={styles.panel} title={state.status === 'locating'
              ? state.phase === 'permission' ? 'Autorisation de localisation…' : 'Localisation en cours…'
              : 'Recherche en cours…'} detail={state.status === 'locating' && state.phase === 'permission'
              ? 'Répondez à la demande du téléphone.' : undefined} />
        ) : state.status === 'idle' ? (
          <StatePanel style={styles.panel} title="Aucun résultat à afficher" detail="Lancez une recherche depuis l’accueil." />
        ) : state.status === 'error' ? (
          <StatePanel tone="error" style={styles.panel} title={state.error instanceof LocationError
            ? 'Localisation indisponible' : 'Recherche interrompue'} detail={state.error.message} />
        ) : first ? (
          <>
            <PharmacyCard pharmacy={first} route={state.route.data} routeStatus={state.route.status}
              isDemo={state.source === 'demo'} rank={state.results.findIndex(row => row.id === first.id) + 1} />
            <LocationSummary location={state.location} />
            <RouteDetails route={state.route} onRetry={retryRoute} compact />
            <PharmacyMap origin={state.origin} pharmacy={first} pharmacyName={first.name} source={state.source}
              routeCoordinates={routeCoordinates} pharmacies={mapPharmacies} selectedPharmacyId={state.selectedId} compact />
            <ActionButton title="Agrandir la carte" variant="outline" onPress={() => router.navigate('/result-map')} />
            <SourceCredits />
            <NearestList pharmacies={state.results} selectedId={state.selectedId} onSelect={selectPharmacy}
              busy={state.route.status === 'loading' || state.refreshing}
              lockedUntil={Math.max(state.selectionReadyAt, state.route.retryAt ?? 0)} />
            <ConfirmationPanel key={`${state.searchId}:${first.id}`} pharmacyId={first.id} onAccepted={acceptedConfirmation} />
          </>
        ) : (
          <StatePanel style={styles.panel} title={state.filter === '24h' ? 'Aucune garde de 24 h trouvée' : 'Aucune pharmacie de garde trouvée'}
            detail="Réessayez dans un instant." />
        )}

        {state.status === 'idle' ? (
          <ActionButton title="Retour à l’accueil" onPress={() => router.replace('/')} style={styles.button} />
        ) : (
          <ActionButton title={loading ? 'Recherche en cours…' : first ? 'Rechercher à nouveau' : 'Réessayer'}
            disabled={loading} busy={loading} onPress={() => { retry(); }} style={styles.button} />
        )}
        {state.status === 'error' && state.error.code === 'permission_blocked' ? (
          <ActionButton title={state.settingsOpening ? 'Ouverture…' : 'Ouvrir les réglages'} variant="outline"
            disabled={loading} busy={state.settingsOpening} onPress={() => { void openSettings(); }} />
        ) : null}
        {state.settingsError ? <Text accessibilityRole="alert" style={[styles.body, styles.errorText]}>{state.settingsError}</Text> : null}
        <ActionButton title={state.source === 'demo' ? 'Utiliser ma position' : 'Utiliser la position de démo'} variant="quiet"
          disabled={loading} onPress={() => { if (state.source === 'demo') search(); else searchDemo(); }} />
        {first ? <SourcesPrivacy showCredits={false} /> : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'flex-start', padding: spacing.lg, gap: spacing.md,
    maxWidth: 560, width: '100%', alignSelf: 'center' },
  panel: { minHeight: 112, justifyContent: 'center' },
  errorText: { color: colors.error },
  body: { ...typography.body, color: colors.secondaryText },
  button: { minHeight: 52 },
});
