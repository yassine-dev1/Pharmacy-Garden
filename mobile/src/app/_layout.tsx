import { Stack } from 'expo-router';

import { SearchProvider } from '../features/nearest/SearchProvider';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { AppSettingsProvider, useTheme } from '../providers/AppSettingsProvider';
import { typography } from '../theme';

export default function RootLayout() {
  return (
    <AppSettingsProvider>
      <AppStack />
    </AppSettingsProvider>
  );
}

function AppStack() {
  const reducedMotion = useReducedMotion();
  const { theme } = useTheme();
  return (
    <SearchProvider>
      <Stack screenOptions={{ animation: reducedMotion ? 'none' : 'default',
        headerStyle: { backgroundColor: theme.colors.surface }, headerTintColor: theme.colors.text,
        headerTitleStyle: { fontSize: typography.action.fontSize, fontWeight: typography.action.fontWeight },
        contentStyle: { backgroundColor: theme.colors.background } }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="result" options={{ title: 'Résultats' }} />
        <Stack.Screen name="result-map" options={{ title: 'Carte des résultats' }} />
        <Stack.Screen name="status" options={{ title: 'État des pharmacies' }} />
        <Stack.Screen name="coverage" options={{ title: 'Couverture de garde' }} />
        <Stack.Screen name="position-buffer" options={{ title: 'Zone autour de moi' }} />
      </Stack>
    </SearchProvider>
  );
}
