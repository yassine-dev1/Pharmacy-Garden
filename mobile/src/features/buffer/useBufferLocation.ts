import { useFocusEffect } from 'expo-router';
import * as Location from 'expo-location';
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { createBufferSession, type BufferSource } from './bufferSession';

const source: BufferSource = {
  getPermission: Location.getForegroundPermissionsAsync,
  requestPermission: Location.requestForegroundPermissionsAsync,
  servicesEnabled: Location.hasServicesEnabledAsync,
  watch(onFix, onError) {
    return Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 2_000, distanceInterval: 0 },
      ({ coords, timestamp }) => onFix({ latitude: coords.latitude, longitude: coords.longitude,
        accuracyM: coords.accuracy, timestamp }), () => onError());
  },
};

export function useBufferLocation() {
  const session = useMemo(() => createBufferSession(source), []);
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);

  useFocusEffect(useCallback(() => {
    session.setFocused(true);
    return () => session.setFocused(false);
  }, [session]));

  useEffect(() => {
    const subscription = AppState.addEventListener('change', value => session.setForeground(value === 'active'));
    session.setForeground(AppState.currentState === 'active');
    return () => {
      subscription.remove();
      session.stop();
      session.setForeground(false);
    };
  }, [session]);

  const start = useCallback(() => {
    session.setForeground(AppState.currentState === 'active');
    session.start();
  }, [session]);

  return { session, state, start, stop: session.stop, setRadiusText: session.setRadiusText };
}
