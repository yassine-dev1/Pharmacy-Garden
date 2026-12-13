import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { PressableProps, StyleProp, ViewProps, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radii, spacing, typography } from '../theme';

export function Screen({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <SafeAreaView edges={['bottom', 'left', 'right']} style={[styles.screen, style]}>{children}</SafeAreaView>;
}

export function Panel({ style, ...props }: ViewProps) {
  return <View {...props} style={[styles.panel, style]} />;
}

export function StatePanel({ title, detail, tone = 'neutral', style }: {
  title: string; detail?: string; tone?: 'neutral' | 'error' | 'loading'; style?: StyleProp<ViewStyle>;
}) {
  const failed = tone === 'error';
  return (
    <Panel style={[style, failed && styles.error]} accessibilityRole={failed ? 'alert' : undefined}
      accessibilityLiveRegion={failed ? 'assertive' : 'polite'}>
      <View style={styles.statusHeading}>
        {tone === 'loading' ? <ActivityIndicator color={colors.primary} /> : null}
        <Text accessibilityRole="header" style={[styles.statusTitle, failed && styles.errorText]}>{title}</Text>
      </View>
      {detail ? <Text style={[styles.detail, failed && styles.errorText]}>{detail}</Text> : null}
    </Panel>
  );
}

type ActionProps = Omit<PressableProps, 'children' | 'style'> & {
  title: string; variant?: 'primary' | 'outline' | 'quiet'; busy?: boolean; spinner?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function ActionButton({ title, variant = 'primary', busy = false, spinner = false,
  disabled, style, accessibilityState, ...props }: ActionProps) {
  return (
    <Pressable {...props} accessibilityRole={props.accessibilityRole ?? 'button'} disabled={disabled}
      accessibilityState={{ ...accessibilityState, disabled: !!disabled, busy }}
      style={({ pressed }) => [styles.action, styles[variant], style,
        pressed && (variant === 'primary' ? styles.primaryPressed : styles.otherPressed), disabled && styles.disabled]}>
      {spinner && busy ? <ActivityIndicator color={disabled ? colors.disabledText : colors.surface} /> : null}
      <Text style={[styles.actionText, variant === 'primary' && styles.onPrimary, disabled && styles.disabledText]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  panel: { borderRadius: radii.card, backgroundColor: colors.surface, padding: spacing.lg, gap: spacing.md },
  error: { backgroundColor: colors.errorSurface, borderWidth: 1, borderColor: colors.error },
  statusHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  statusTitle: { ...typography.section, color: colors.text, flexShrink: 1 },
  detail: { ...typography.small, color: colors.secondaryText, flexShrink: 1 },
  errorText: { color: colors.error },
  action: { minHeight: spacing.touch, minWidth: spacing.touch, paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md, borderRadius: radii.control, borderWidth: 1, gap: spacing.sm,
    alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  primary: { backgroundColor: colors.primary, borderColor: colors.primary },
  outline: { backgroundColor: colors.surface, borderColor: colors.primary },
  quiet: { backgroundColor: colors.surface, borderColor: colors.border },
  primaryPressed: { backgroundColor: colors.primaryPressed, borderColor: colors.primaryPressed },
  otherPressed: { backgroundColor: colors.primarySoft },
  actionText: { ...typography.action, color: colors.primary, textAlign: 'center', flexShrink: 1, maxWidth: '100%' },
  onPrimary: { color: colors.surface },
  disabled: { backgroundColor: colors.disabledBackground, borderColor: colors.disabledText },
  disabledText: { color: colors.disabledText },
});
