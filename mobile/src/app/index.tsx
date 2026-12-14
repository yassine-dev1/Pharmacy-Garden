import Ionicons from '@expo/vector-icons/Ionicons';
import { Link, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { MAX_NEAREST_LIMIT } from '../api/types';
import { AppHeader } from '../components/AppHeader';
import { ActionButton, Panel, Screen } from '../components/Interface';
import { DutyFilters } from '../features/duty/DutyFilters';
import { parseSearchLimit } from '../features/nearest/searchLimit';
import { useNearest } from '../features/nearest/useNearest';
import { useTheme } from '../providers/AppSettingsProvider';
import { radii, spacing, typography, type Theme } from '../theme';

const secondaryLinks = [
  { href: '/status', titleKey: 'home.links.reportsTitle', detailKey: 'home.links.reportsDetail', icon: 'add-circle-outline' },
  { href: '/coverage', titleKey: 'home.links.coverageTitle', detailKey: 'home.links.coverageDetail', icon: 'grid-outline' },
  { href: '/position-buffer', titleKey: 'home.links.bufferTitle', detailKey: 'home.links.bufferDetail', icon: 'locate-outline' },
] as const;

export default function HomeScreen() {
  const { t } = useTranslation();
  const { theme, isRTL } = useTheme();
  const styles = useMemo(() => createStyles(theme, isRTL), [theme, isRTL]);
  const router = useRouter();
  const { notice } = useLocalSearchParams<{ notice?: string }>();
  const { state, search, searchDemo, setFilter, setLimit } = useNearest();
  const [limitText, setLimitText] = useState(() => String(state.limit));
  const [limitInvalid, setLimitInvalid] = useState(false);
  const navigating = useRef(false);
  const loading = state.status === 'loading' || state.status === 'locating' || state.settingsOpening;
  const limit = parseSearchLimit(limitText);
  const decreaseDisabled = loading || limit === null || limit === 1;
  const increaseDisabled = loading || limit === null || limit === MAX_NEAREST_LIMIT;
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

  const chevron = isRTL ? 'chevron-back' : 'chevron-forward';

  return (
    <Screen>
      <AppHeader />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {notice === 'map-session-expired' ? (
          <Text accessibilityRole="alert" style={styles.errorBanner}>{t('home.mapSessionExpired')}</Text>
        ) : null}
        <Panel style={styles.searchPanel}>
          <Text accessibilityRole="header" style={styles.title}>{t('home.title')}</Text>
          <DutyFilters value={state.filter} onChange={setFilter} disabled={loading} />
          <View style={styles.limitGroup}>
            <Text style={styles.limitLabel}>{t('home.pharmacyCount')}</Text>
            <View style={styles.stepper}>
              <Pressable accessibilityRole="button" accessibilityLabel={t('home.decreaseCount')}
                accessibilityState={{ disabled: decreaseDisabled }} disabled={decreaseDisabled}
                onPress={() => stepLimit(-1)}
                style={({ pressed }) => [styles.stepButton, decreaseDisabled && styles.stepDisabled,
                  pressed && styles.stepPressed]}>
                <Ionicons name="remove" size={22}
                  color={decreaseDisabled ? theme.colors.disabledText : theme.colors.primary} />
              </Pressable>
              <TextInput accessibilityLabel={t('home.countLabel', { max: MAX_NEAREST_LIMIT })} inputMode="numeric"
                editable={!loading} accessibilityState={{ disabled: loading }} value={limitText} onChangeText={updateLimit}
                style={[styles.limitInput, loading && styles.stepperFieldDisabled,
                  loading && styles.disabledText, limitInvalid && styles.limitInvalid]} />
              <Pressable accessibilityRole="button" accessibilityLabel={t('home.increaseCount')}
                accessibilityState={{ disabled: increaseDisabled }} disabled={increaseDisabled}
                onPress={() => stepLimit(1)}
                style={({ pressed }) => [styles.stepButton, increaseDisabled && styles.stepDisabled,
                  pressed && styles.stepPressed]}>
                <Ionicons name="add" size={22}
                  color={increaseDisabled ? theme.colors.disabledText : theme.colors.primary} />
              </Pressable>
            </View>
          </View>
          {limitInvalid ? (
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.limitError}>
              {t('home.limitError', { max: MAX_NEAREST_LIMIT })}
            </Text>
          ) : null}
          <ActionButton title={loading ? t('home.searching') : t('home.searchButton')} busy={loading} spinner
            disabled={loading} onPress={() => findNearest('current')} style={styles.button} />
          <Text style={styles.positionNote}>{t('home.locationNote')}</Text>
        </Panel>
        {showDemoLink ? (
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: loading }} disabled={loading}
            onPress={() => findNearest('demo')}
            style={({ pressed }) => [styles.demoLink, pressed && styles.linkPressed,
              loading && styles.buttonDisabled]}>
            <Text style={[styles.demoLinkText, loading && styles.disabledText]}>{t('home.demoSearch')}</Text>
          </Pressable>
        ) : null}
        <View style={styles.featureLinks}>
          {secondaryLinks.map(({ href, titleKey, detailKey, icon }) => (
            <Link key={href} href={href} asChild>
              <Pressable accessibilityRole="link" accessibilityLabel={`${t(titleKey)}. ${t(detailKey)}`}>
                {({ pressed }) => (
                  // Expo Router's Slot merges style as an object. Keep the press-dependent style on the row.
                  <View style={[styles.featureLink, pressed && styles.linkPressed]}>
                    <View style={styles.featureLinkIcon} accessible={false} accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants">
                      <Ionicons name={icon} size={22} color={theme.colors.primary} />
                    </View>
                    <View style={styles.featureLinkCopy}>
                      <Text style={styles.featureLinkTitle}>{t(titleKey)}</Text>
                      <Text style={styles.featureLinkDetail}>{t(detailKey)}</Text>
                    </View>
                    <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                      <Ionicons name={chevron} size={20} color={theme.colors.textSecondary} />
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

function createStyles(theme: Theme, isRTL: boolean) {
  const c = theme.colors;
  const align = isRTL ? 'right' : 'left';
  const direction = isRTL ? 'rtl' : 'ltr';
  return StyleSheet.create({
    content: { flexGrow: 1, padding: spacing.xl, maxWidth: 560, width: '100%', alignSelf: 'center',
      gap: spacing.md + 2, paddingBottom: spacing.xxl },
    searchPanel: { gap: spacing.lg, padding: spacing.xl, borderRadius: radii.hero, ...theme.shadows.card },
    title: { ...typography.section, color: c.text, textAlign: align, writingDirection: direction },
    positionNote: { ...typography.caption, color: c.textSecondary, textAlign: 'center' },
    limitGroup: { gap: spacing.sm },
    limitLabel: { ...typography.label, color: c.text, textAlign: align, writingDirection: direction },
    stepper: { flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center',
      justifyContent: 'space-between', gap: spacing.md },
    stepButton: { width: spacing.touch, height: spacing.touch, borderRadius: radii.chip, alignItems: 'center',
      justifyContent: 'center', borderWidth: 1, borderColor: c.primary, backgroundColor: c.surface },
    stepPressed: { backgroundColor: c.primarySoft },
    stepDisabled: { borderColor: c.border, backgroundColor: c.disabledBackground },
    limitInput: { ...typography.section, textAlign: 'center', flexGrow: 1, flexShrink: 1, minHeight: spacing.touch,
      paddingVertical: spacing.xs, paddingHorizontal: spacing.sm, borderWidth: 1, borderRadius: radii.control,
      borderColor: c.border, backgroundColor: c.surface, color: c.text },
    stepperFieldDisabled: { backgroundColor: c.disabledBackground },
    limitInvalid: { borderColor: c.error, borderWidth: 2 },
    errorBanner: { ...typography.small, color: c.error, backgroundColor: c.errorSurface,
      padding: spacing.sm, borderRadius: radii.control, textAlign: align, writingDirection: direction },
    limitError: { ...typography.small, color: c.error, backgroundColor: c.errorSurface, padding: spacing.sm,
      borderRadius: radii.control, textAlign: align, writingDirection: direction },
    button: { minHeight: 56, borderRadius: radii.hero, ...theme.shadows.button },
    buttonDisabled: { backgroundColor: c.disabledBackground, borderColor: c.disabledText },
    disabledText: { color: c.disabledText },
    demoLink: { minHeight: spacing.touch, minWidth: spacing.touch, alignSelf: 'center', justifyContent: 'center',
      paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.control,
      borderWidth: 1, borderColor: 'transparent' },
    demoLinkText: { ...typography.label, color: c.primary, textAlign: 'center', textDecorationLine: 'underline' },
    featureLinks: { gap: spacing.md },
    featureLink: { minHeight: spacing.touch, minWidth: spacing.touch, flexDirection: isRTL ? 'row-reverse' : 'row',
      alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.xl, paddingVertical: spacing.xl,
      borderRadius: radii.card, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface,
      ...theme.shadows.card },
    linkPressed: { backgroundColor: c.primarySoft },
    featureLinkCopy: { flex: 1, minWidth: 0, gap: 2 },
    featureLinkTitle: { ...typography.label, fontSize: 16, color: c.text, textAlign: align, writingDirection: direction },
    featureLinkDetail: { ...typography.caption, color: c.textSecondary, textAlign: align, writingDirection: direction },
    featureLinkIcon: { backgroundColor: c.primarySoft, borderRadius: radii.chip, width: 44, height: 44,
      alignItems: 'center', justifyContent: 'center' },
  });
}
