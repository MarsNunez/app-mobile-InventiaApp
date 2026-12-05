import { StyleSheet, View } from 'react-native';

import { useAppTheme } from '../theme/ThemeProvider';
import { radius, spacing } from '../theme/tokens';
import { AppText } from './AppText';
import { Card } from './Card';
import { Icon, type IconName } from './Icon';

interface StatCardProps {
  label: string;
  value: string;
  icon: IconName;
  color?: string;
  hint?: string;
  onPress?: () => void;
}

export function StatCard({ label, value, icon, color, hint, onPress }: StatCardProps) {
  const { colors } = useAppTheme();
  const tint = color ?? colors.primary;
  return (
    <Card style={styles.card} onPress={onPress}>
      <View style={[styles.icon, { backgroundColor: `${tint}1F` }]}>
        <Icon name={icon} size={18} color={tint} />
      </View>
      <AppText variant="h2" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </AppText>
      <AppText variant="small" tone="muted" numberOfLines={1}>
        {label}
      </AppText>
      {hint && (
        <AppText variant="caption" style={{ color: tint, fontWeight: '600' }} numberOfLines={1}>
          {hint}
        </AppText>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, minWidth: 140, gap: 4, padding: spacing.md },
  icon: { width: 34, height: 34, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
});
