import { StyleSheet, View } from 'react-native';

import { useAppTheme } from '@/core/theme/ThemeProvider';
import { spacing } from '@/core/theme/tokens';
import { AppText, Icon } from '@/core/ui';

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.row} accessibilityLabel={`Paso ${current + 1} de ${steps.length}: ${steps[current]}`}>
      {steps.map((label, i) => {
        const done = i < current;
        const active = i === current;
        const bg = done || active ? colors.primary : colors.surfaceAlt;
        return (
          <View key={label} style={styles.step}>
            <View style={styles.dotRow}>
              {i > 0 && <View style={[styles.line, { backgroundColor: i <= current ? colors.primary : colors.border }]} />}
              <View style={[styles.dot, { backgroundColor: bg }]}>
                {done ? (
                  <Icon name="checkmark" size={14} color={colors.onPrimary} />
                ) : (
                  <AppText variant="caption" style={{ color: active ? colors.onPrimary : colors.textMuted, fontWeight: '800' }}>
                    {i + 1}
                  </AppText>
                )}
              </View>
              {i < steps.length - 1 && <View style={[styles.line, { backgroundColor: i < current ? colors.primary : colors.border }]} />}
            </View>
            <AppText variant="caption" tone={active ? 'primary' : 'subtle'} style={{ fontWeight: active ? '700' : '500' }} center>
              {label}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  step: { flex: 1, alignItems: 'center', gap: spacing.xs },
  dotRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  line: { flex: 1, height: 2 },
  dot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
