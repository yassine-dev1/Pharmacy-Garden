import { useEffect, useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polygon } from 'react-native-maps';

import { getCoverage } from '../../api/client';
import { colors, radii, spacing, typography } from '../../theme';
import { usePolling } from '../../hooks/usePolling';
import { ErrorBanner } from '../confirmations/ErrorBanner';
import { geometryToPolygons } from './geojson';

const REFRESH_MS = 5000;
const COVERAGE_RADIUS_KM = 3;
const CASABLANCA = { latitude: 33.57, longitude: -7.6, latitudeDelta: 0.3, longitudeDelta: 0.3 };
const coveredColor = colors.success;
const uncoveredColor = colors.caution;
const loadCoverage = () => getCoverage(COVERAGE_RADIUS_KM);

export function CoverageScreen() {
  const { data: coverage, error } = usePolling(loadCoverage, REFRESH_MS);
  const mapRef = useRef<MapView>(null);
  const fitted = useRef(false);

  const covered = useMemo(() => geometryToPolygons(coverage?.covered ?? null), [coverage]);
  const uncovered = useMemo(() => geometryToPolygons(coverage?.uncovered ?? null), [coverage]);

  useEffect(() => {
    if (fitted.current || (covered.length === 0 && uncovered.length === 0)) return;
    const points = [...covered, ...uncovered].flatMap((shape) => shape.coordinates);
    mapRef.current?.fitToCoordinates(points, {
      edgePadding: { top: 40, right: 40, bottom: 200, left: 40 },
      animated: false,
    });
    fitted.current = true;
  }, [covered, uncovered]);

  return (
    <View style={styles.screen}>
      {error ? <ErrorBanner message={error} /> : null}
      <MapView ref={mapRef} style={styles.map} initialRegion={CASABLANCA}>
        {uncovered.map((shape, index) => (
          <Polygon key={`uncovered-${index}`} coordinates={shape.coordinates} holes={shape.holes}
            fillColor={colors.mapUncoveredFill} strokeColor={uncoveredColor} strokeWidth={1} />
        ))}
        {covered.map((shape, index) => (
          <Polygon key={`covered-${index}`} coordinates={shape.coordinates} holes={shape.holes}
            fillColor={colors.mapCoveredFill} strokeColor={coveredColor} strokeWidth={1} />
        ))}
        {coverage?.open_pharmacies.map((pharmacy) => (
          <Marker key={pharmacy.id} coordinate={{ latitude: pharmacy.lat, longitude: pharmacy.lon }}
            title={pharmacy.name} pinColor={coveredColor} />
        ))}
      </MapView>

      <ScrollView style={styles.card} contentContainerStyle={styles.legendContent}>
        {coverage ? (
          <>
            <Text style={styles.sentence}>
              {coverage.uncovered_pct} % de la zone à plus de {COVERAGE_RADIUS_KM} km d’une pharmacie ouverte
            </Text>
            <Text style={styles.count}>
              {coverage.open_count} pharmacie{coverage.open_count === 1 ? '' : 's'} ouverte{coverage.open_count === 1 ? '' : 's'}
            </Text>
          </>
        ) : <Text style={styles.count}>Chargement de la couverture…</Text>}
        <View style={styles.legendRow}>
          <View style={[styles.swatch, { backgroundColor: coveredColor }]} />
          <Text style={styles.legend}>À {COVERAGE_RADIUS_KM} km ou moins</Text>
        </View>
        <View style={styles.legendRow}>
          <View style={[styles.swatch, { backgroundColor: uncoveredColor }]} />
          <Text style={styles.legend}>À plus de {COVERAGE_RADIUS_KM} km</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  map: { flex: 1 },
  card: { position: 'absolute', left: spacing.md, right: spacing.md, bottom: spacing.md, maxHeight: '48%',
    backgroundColor: colors.surface, borderRadius: radii.card, borderWidth: 1, borderColor: colors.border },
  legendContent: { padding: spacing.lg, gap: spacing.xs },
  sentence: { ...typography.action, color: colors.text },
  count: { ...typography.caption, color: colors.secondaryText, marginBottom: spacing.xs },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  legend: { ...typography.small, color: colors.text, flex: 1 },
});
