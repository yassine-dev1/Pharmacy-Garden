import { useMemo } from 'react';
import { Redirect } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PharmacyMap } from '../components/PharmacyMap';
import { positionsFromGeoJson } from '../components/mapGeometry';
import { SourcesPrivacy } from '../features/nearest/SourcesPrivacy';
import { useNearest } from '../features/nearest/useNearest';
import { colors, spacing } from '../theme';

export default function ResultMapScreen() {
  const { state } = useNearest();
  const selected = state.results.find(row => row.id === state.selectedId);
  const pharmacies = useMemo(() => state.results.map((row, index) => ({
    id: row.id, name: row.name, rank: index + 1, latitude: row.latitude, longitude: row.longitude,
  })), [state.results]);
  const coordinates = useMemo(() => state.route.data
    ? positionsFromGeoJson(state.route.data.geometry.coordinates) : undefined, [state.route.data]);

  if (state.status !== 'success' || !state.origin || !selected) {
    return <Redirect href={{ pathname: '/', params: { notice: 'map-session-expired' } }} />;
  }

  return (
    <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
      <PharmacyMap key={state.searchId} origin={state.origin} pharmacy={selected} pharmacyName={selected.name}
        source={state.source} routeCoordinates={coordinates} pharmacies={pharmacies}
        selectedPharmacyId={selected.id} compact interactive />
      <ScrollView style={styles.footer} contentContainerStyle={styles.footerContent}>
        <SourcesPrivacy />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  footer: { flexGrow: 0, maxHeight: '40%' },
  footerContent: { paddingHorizontal: spacing.md, paddingBottom: spacing.sm },
});
