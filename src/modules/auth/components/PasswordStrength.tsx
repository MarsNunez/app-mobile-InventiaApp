import { StyleSheet, View } from 'react-native';

import { useAppTheme } from '@/core/theme/ThemeProvider';
import { spacing } from '@/core/theme/tokens';
import { AppText, Icon } from '@/core/ui';

import { evaluatePassword } from '../services/passwordPolicy';

/** Medidor de fortaleza + checklist de la política de contraseñas. */
export function PasswordStrength({ password, username }: { password: string; username?: string }) {
  const { colors } = useAppTheme();
  const evaluation = evaluatePassword(password, { username });
  const barColors = [colors.danger, colors.danger, colors.warning, colors.success, colors.success];
  const color = barColors[evaluation.score];

  return (
    <View style={styles.wrap}>
      <View style={styles.barRow}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={[styles.bar, { backgroundColor: password && i < Math.max(1, evaluation.score) ? color : colors.border }]}
          />
        ))}
        <AppText variant="caption" style={{ color: password ? color : colors.textSubtle, fontWeight: '700', minWidth: 70, textAlign: 'right' }}>
          {password ? evaluation.label : 'Seguridad'}
        </AppText>
      </View>
      <View style={styles.rules}>
        {evaluation.rules.map((rule) => (
          <View key={rule.id} style={styles.rule}>
            <Icon
              name={rule.ok ? 'checkmark-circle' : 'ellipse-outline'}
              size={15}
              color={rule.ok ? colors.success : colors.textSubtle}
            />
            <AppText variant="caption" tone={rule.ok ? 'default' : 'subtle'}>
              {rule.label}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bar: { flex: 1, height: 5, borderRadius: 3 },
  rules: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 4, columnGap: spacing.md },
  rule: { flexDirection: 'row', alignItems: 'center', gap: 4, minWidth: '45%' },
});
