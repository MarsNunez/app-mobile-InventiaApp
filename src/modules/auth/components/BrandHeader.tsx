import { StyleSheet, View } from 'react-native';

import { COMPANY } from '@/core/data/seed';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { radius, spacing } from '@/core/theme/tokens';
import { AppText, Icon } from '@/core/ui';

export function BrandLogo({ size = 64 }: { size?: number }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.logo, { width: size, height: size, borderRadius: size * 0.3, backgroundColor: colors.primary }]}>
      <Icon name="cube" size={size * 0.5} color={colors.onPrimary} />
      <View style={[styles.logoDot, { backgroundColor: colors.success, borderColor: colors.primary }]} />
    </View>
  );
}

export function BrandHeader({ title, subtitle }: { title?: string; subtitle?: string }) {
  return (
    <View style={styles.header}>
      <BrandLogo />
      <View style={{ alignItems: 'center', gap: 4 }}>
        <AppText variant="h1" center>
          {title ?? COMPANY.appName}
        </AppText>
        <AppText tone="muted" center>
          {subtitle ?? `${COMPANY.tagline} · ${COMPANY.name}`}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', gap: spacing.lg, marginTop: spacing.xl, marginBottom: spacing.sm },
  logo: { alignItems: 'center', justifyContent: 'center' },
  logoDot: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 18,
    height: 18,
    borderRadius: radius.pill,
    borderWidth: 3,
  },
});
