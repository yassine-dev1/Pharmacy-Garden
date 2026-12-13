import { Component, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type MapView from 'react-native-maps';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import type { NearestPharmacy } from '../../api/types';
import { createMapLoadController } from '../../components/mapGeometry';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { colors, radii, spacing, typography } from '../../theme';
import { getBufferRegion } from './bufferGeometry';
import type { BufferFix } from './bufferSession';

type Maps = typeof import('react-native-maps');

class MapBoundary extends Component<{ children: ReactNode; onFailure(): void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFailure(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function RadiusMarker({ Marker, pharmacy, onSelect }: {
  Marker: Maps['Marker']; pharmacy: NearestPharmacy; onSelect(id: number): void;
}) {
  const ref = useRef<InstanceType<Maps['Marker']>>(null);
  return (
    <Marker ref={ref} coordinate={{ latitude: pharmacy.latitude, longitude: pharmacy.longitude }}
      anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false} title={pharmacy.name}
      accessibilityLabel={`Pharmacie de garde : ${pharmacy.name}`} onPress={() => onSelect(pharmacy.id)}>
      <View collapsable={false} style={styles.markerTarget} onLayout={() => ref.current?.redraw()}>
        <View style={styles.markerDot}>
          <View style={styles.markerHorizontal} />
          <View style={styles.markerVertical} />
        </View>
      </View>
    </Marker>
  );
}

export function BufferMap({ fix, radiusM, pharmacies, onSelect }: {
  fix: BufferFix | null; radiusM: number; pharmacies: readonly NearestPharmacy[]; onSelect(id: number): void;
}) {
  const controller = useMemo(() => createMapLoadController(), []);
  const cameraDuration = useReducedMotion() ? 0 : 300;
  const status = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  const [native, setNative] = useState<{ maps: Maps; attempt: number } | null>(null);
  const [receivedFix, setReceivedFix] = useState(false);
  const [following, setFollowing] = useState(true);
  const manual = useRef(false);
  const map = useRef<MapView>(null);
  const latitude = fix?.latitude, longitude = fix?.longitude;
  const center = useMemo(() => latitude === undefined || longitude === undefined ? null : { latitude, longitude }, [latitude, longitude]);
  const region = useMemo(() => center ? getBufferRegion(center, radiusM) : null, [center, radiusM]);
  const canLoad = receivedFix || region !== null;

  useEffect(() => {
    if (!canLoad) return;
    setReceivedFix(true);
    controller.retry();
    return () => controller.stop();
  }, [canLoad, controller]);

  useEffect(() => {
    if (!status.attempt) return;
    let active = true;
    const attempt = status.attempt;
    void import('react-native-maps').then(maps => {
      if (active && controller.accepts(attempt)) setNative({ maps, attempt });
    }).catch(() => { if (active) controller.fail(attempt); });
    return () => { active = false; };
  }, [controller, status.attempt]);

  useEffect(() => {
    if (region && following && !manual.current && status.status === 'ready') map.current?.animateToRegion(region, cameraDuration);
  }, [cameraDuration, following, region, status.status]);

  function pauseCamera() {
    manual.current = true;
    setFollowing(false);
  }

  function recenter() {
    if (!region) return;
    const wasFollowing = !manual.current;
    manual.current = false;
    setFollowing(true);
    if (wasFollowing) map.current?.animateToRegion(region, cameraDuration);
  }

  const maps = native?.attempt === status.attempt ? native.maps : null;
  const retry = status.status === 'error' || status.status === 'timed_out';

  return (
    <View style={styles.panel}>
      <View style={styles.frame}>
        {maps && canLoad && status.status !== 'error' ? (
          <MapBoundary key={status.attempt} onFailure={() => controller.fail(status.attempt)}>
            <maps.default ref={map} style={StyleSheet.absoluteFill} initialRegion={region ?? undefined}
              liteMode={false} scrollEnabled zoomEnabled rotateEnabled={false} pitchEnabled={false}
              showsUserLocation={false} showsMyLocationButton={false} toolbarEnabled={false} moveOnMarkerPress={false}
              onRegionChangeStart={(_, details) => { if (details.isGesture) pauseCamera(); }}
              onPanDrag={pauseCamera} onTouchMove={pauseCamera} onDoublePress={pauseCamera}
              onMapLoaded={() => controller.loaded(status.attempt)}
              onMapReady={() => { if (Platform.OS === 'ios') controller.loaded(status.attempt); }}>
              {center ? <>
                <maps.Circle center={center} radius={radiusM} strokeColor={colors.surface} strokeWidth={7}
                  fillColor={colors.mapFocusFill} />
                <maps.Circle center={center} radius={radiusM} strokeColor={colors.primary} strokeWidth={3} fillColor="transparent" />
                {pharmacies.map(pharmacy => <RadiusMarker key={pharmacy.id} Marker={maps.Marker}
                  pharmacy={pharmacy} onSelect={onSelect} />)}
              </> : null}
            </maps.default>
          </MapBoundary>
        ) : null}
        {!fix || status.status === 'loading' ? (
          <View style={styles.overlay} pointerEvents="auto" accessibilityLiveRegion="polite">
            {fix ? <ActivityIndicator color={colors.primary} /> : null}
            <Text style={styles.body}>{fix ? 'Chargement de la carte…' : 'En attente de votre position'}</Text>
          </View>
        ) : null}
      </View>
      {fix && retry ? (
        <>
          <Text accessibilityRole="alert" style={styles.error}>
            {status.status === 'timed_out' ? 'La carte tarde à se charger.' : 'La carte ne se charge pas.'}
          </Text>
          <Pressable accessibilityRole="button" onPress={controller.retry} style={styles.button}>
            <Text style={styles.buttonText}>Réessayer la carte</Text>
          </Pressable>
        </>
      ) : null}
      {fix && status.status === 'ready' ? (
        <Pressable accessibilityRole="button" onPress={recenter}
          accessibilityHint="Cadre le cercle et reprend le suivi de la caméra" style={styles.button}>
          <Text style={styles.buttonText}>Recentrer</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flex: 1, gap: spacing.sm },
  frame: { flex: 1, borderRadius: radii.card, overflow: 'hidden', backgroundColor: colors.mapBackground },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, padding: spacing.sm, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.mapBackground, gap: spacing.xs },
  body: { ...typography.small, color: colors.secondaryText, textAlign: 'center', flexShrink: 1 },
  error: { ...typography.small, color: colors.error, backgroundColor: colors.errorSurface, padding: spacing.sm },
  button: { minHeight: 48, minWidth: 48, padding: spacing.sm, justifyContent: 'center', alignItems: 'center',
    borderRadius: radii.control, borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.surface },
  buttonText: { ...typography.action, color: colors.primary, textAlign: 'center' },
  markerTarget: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  markerDot: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.surface,
    backgroundColor: colors.mapRadiusPharmacy, alignItems: 'center', justifyContent: 'center' },
  markerHorizontal: { width: 11, height: 2, backgroundColor: colors.surface },
  markerVertical: { position: 'absolute', width: 2, height: 11, backgroundColor: colors.surface },
});
