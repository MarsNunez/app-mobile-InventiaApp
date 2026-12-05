import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useAppTheme } from '../theme/ThemeProvider';
import { radius, spacing } from '../theme/tokens';
import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export function EmptyState({
  icon = 'file-tray-outline',
  title,
  message,
  action,
}: {
  icon?: IconName;
  title: string;
  message?: string;
  action?: ReactNode;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.primarySoft }]}>
        <Icon name={icon} size={30} color={colors.primary} />
      </View>
      <AppText variant="title" center>
        {title}
      </AppText>
      {message && (
        <AppText tone="muted" center>
          {message}
        </AppText>
      )}
      {action}
    </View>
  );
}

type BannerTone = 'info' | 'success' | 'warning' | 'danger';

export function Banner({
  tone = 'info',
  title,
  message,
  icon,
  action,
}: {
  tone?: BannerTone;
  title?: string;
  message: string;
  icon?: IconName;
  action?: ReactNode;
}) {
  const { colors } = useAppTheme();
  const map: Record<BannerTone, { bg: string; fg: string; icon: IconName }> = {
    info: { bg: colors.infoSoft, fg: colors.info, icon: 'information-circle' },
    success: { bg: colors.successSoft, fg: colors.success, icon: 'checkmark-circle' },
    warning: { bg: colors.warningSoft, fg: colors.warning, icon: 'warning' },
    danger: { bg: colors.dangerSoft, fg: colors.danger, icon: 'close-circle' },
  };
  const t = map[tone];
  return (
    <View style={[styles.banner, { backgroundColor: t.bg }]} accessibilityRole="alert">
      <Icon name={icon ?? t.icon} size={20} color={t.fg} />
      <View style={{ flex: 1, gap: 2 }}>
        {title && <AppText variant="bodyStrong" style={{ color: t.fg }}>{title}</AppText>}
        <AppText variant="small" style={{ color: colors.text }}>
          {message}
        </AppText>
        {action}
      </View>
    </View>
  );
}

export function LoadingView({ label }: { label?: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.loading, { backgroundColor: colors.background }]}>
      <ActivityIndicator size="large" color={colors.primary} />
      {label && <AppText tone="muted">{label}</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl * 1.5, paddingHorizontal: spacing.xl },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  banner: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, alignItems: 'flex-start' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
});
