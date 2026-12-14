import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { PressableProps, StyleProp, ViewProps, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../providers/AppSettingsProvider';
import { radii, spacing, typography } from '../theme';

export function Screen({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { theme } = useTheme();
  return (
    <SafeAreaView edges={['bottom', 'left', 'right']}
      style={[styles.screen, { backgroundColor: theme.colors.background }, style]}>
      {children}
    </SafeAreaView>
  );
}

export function Panel({ style, ...props }: ViewProps) {
  const { theme } = useTheme();
  return <View {...props} style={[styles.panel,
    { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }, style]} />;
}

export function StatePanel({ title, detail, tone = 'neutral', style }: {
  title: string; detail?: string; tone?: 'neutral' | 'error' | 'loading'; style?: StyleProp<ViewStyle>;
}) {
  const { theme } = useTheme();
  const failed = tone === 'error';
  return (
    <Panel style={[style, failed && { backgroundColor: theme.colors.errorSurface,
      borderColor: theme.colors.error }]} accessibilityRole={failed ? 'alert' : undefined}
      accessibilityLiveRegion={failed ? 'assertive' : 'polite'}>
      <View style={styles.statusHeading}>
        {tone === 'loading' ? <ActivityIndicator color={theme.colors.primary} /> : null}
        <Text accessibilityRole="header"
          style={[styles.statusTitle, { color: failed ? theme.colors.error : theme.colors.text }]}>{title}</Text>
      </View>
      {detail ? <Text style={[styles.detail,
        { color: failed ? theme.colors.error : theme.colors.textSecondary }]}>{detail}</Text> : null}
    </Panel>
  );
}

type ActionProps = Omit<PressableProps, 'children' | 'style'> & {
  title: string; variant?: 'primary' | 'outline' | 'quiet'; busy?: boolean; spinner?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function ActionButton({ title, variant = 'primary', busy = false, spinner = false,
  disabled, style, accessibilityState, ...props }: ActionProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const tone = variant === 'primary'
    ? { backgroundColor: c.primary, borderColor: c.primary }
    : { backgroundColor: c.surface, borderColor: variant === 'outline' ? c.primary : c.border };
  const textColor = disabled ? c.disabledText : variant === 'primary' ? c.onPrimary : c.primary;
  return (
    <Pressable {...props} accessibilityRole={props.accessibilityRole ?? 'button'} disabled={disabled}
      accessibilityState={{ ...accessibilityState, disabled: !!disabled, busy }}
      style={({ pressed }) => [styles.action, tone, style,
        pressed && (variant === 'primary' ? { backgroundColor: c.primaryPressed, borderColor: c.primaryPressed }
          : { backgroundColor: c.primarySoft }), disabled && { backgroundColor: c.disabledBackground,
          borderColor: c.disabledText }]}>
      {spinner && busy ? <ActivityIndicator color={textColor} /> : null}
      <Text style={[styles.actionText, { color: textColor }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  panel: { borderRadius: radii.card, borderWidth: 1, padding: spacing.xl, gap: spacing.md },
  statusHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  statusTitle: { ...typography.section, flexShrink: 1 },
  detail: { ...typography.small, flexShrink: 1 },
  action: { minHeight: spacing.touch, minWidth: spacing.touch, paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md, borderRadius: radii.control, borderWidth: 1, gap: spacing.sm,
    alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  actionText: { ...typography.action, textAlign: 'center', flexShrink: 1, maxWidth: '100%' },
});
