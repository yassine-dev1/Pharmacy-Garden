import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { useTheme } from '../../providers/AppSettingsProvider';
import { radii, spacing, typography, type Theme } from '../../theme';
import { LanguageSelector } from './LanguageSelector';
import { ThemeToggle } from './ThemeToggle';

/** Bottom sheet with the language and appearance settings. Slide-up plus fade on open. */
export function SettingsSheet({ visible, onClose }: { visible: boolean; onClose(): void }) {
  const { t } = useTranslation();
  const { theme, isRTL } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(theme, isRTL, insets.bottom), [theme, isRTL, insets.bottom]);
  const progress = useRef(new Animated.Value(0)).current;
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [48, 0] });

  useEffect(() => {
    if (!visible) {
      progress.setValue(0);
      return;
    }
    Animated.timing(progress, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic),
      useNativeDriver: true }).start();
  }, [progress, visible]);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, { opacity: progress }]} />
        <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button"
          accessibilityLabel={t('settings.close')} onPress={onClose} />
        <Animated.View accessibilityViewIsModal style={[styles.sheet, { opacity: progress, transform: [{ translateY }] }]}>
          <View style={styles.handle} />
          <View style={styles.heading}>
            <Text accessibilityRole="header" style={styles.title}>{t('settings.title')}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t('settings.close')} onPress={onClose}
              hitSlop={spacing.sm}
              style={({ pressed }) => [styles.close, pressed && styles.closePressed]}>
              <Ionicons name="close" size={20} color={theme.colors.textSecondary} />
            </Pressable>
          </View>
          <LanguageSelector />
          <ThemeToggle />
        </Animated.View>
      </View>
    </Modal>
  );
}

function createStyles(theme: Theme, isRTL: boolean, bottomInset: number) {
  const c = theme.colors;
  return StyleSheet.create({
    overlay: { flex: 1, justifyContent: 'flex-end' },
    scrim: { backgroundColor: c.scrim },
    sheet: { backgroundColor: c.surface, borderTopLeftRadius: radii.hero, borderTopRightRadius: radii.hero,
      paddingHorizontal: spacing.xl, paddingTop: spacing.md, paddingBottom: Math.max(bottomInset, spacing.xxl),
      gap: spacing.lg, borderTopWidth: 1, borderColor: c.border, ...theme.shadows.card },
    handle: { alignSelf: 'center', width: 44, height: 4, borderRadius: radii.chip, backgroundColor: c.border },
    heading: { flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center',
      justifyContent: 'space-between', gap: spacing.md },
    title: { ...typography.section, color: c.text, flexShrink: 1, textAlign: isRTL ? 'right' : 'left',
      writingDirection: isRTL ? 'rtl' : 'ltr' },
    close: { width: 36, height: 36, borderRadius: radii.chip, alignItems: 'center', justifyContent: 'center',
      backgroundColor: c.iconCircle },
    closePressed: { opacity: 0.7 },
  });
}
