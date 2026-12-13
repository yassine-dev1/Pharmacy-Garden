import { Stack } from 'expo-router';

import { SearchProvider } from '../features/nearest/SearchProvider';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { colors, typography } from '../theme';

export default function RootLayout() {
  const reducedMotion = useReducedMotion();
  return (
    <SearchProvider>
      <Stack screenOptions={{ animation: reducedMotion ? 'none' : 'default',
        headerStyle: { backgroundColor: colors.surface }, headerTintColor: colors.text,
        headerTitleStyle: { fontSize: typography.action.fontSize, fontWeight: typography.action.fontWeight },
        contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="index" options={{ title: 'Night Pharmacy Finder' }} />
        <Stack.Screen name="result" options={{ title: 'Résultats' }} />
        <Stack.Screen name="result-map" options={{ title: 'Carte des résultats' }} />
        <Stack.Screen name="status" options={{ title: 'État des pharmacies' }} />
        <Stack.Screen name="coverage" options={{ title: 'Couverture de garde' }} />
        <Stack.Screen name="position-buffer" options={{ title: 'Zone autour de moi' }} />
      </Stack>
    </SearchProvider>
  );
}
