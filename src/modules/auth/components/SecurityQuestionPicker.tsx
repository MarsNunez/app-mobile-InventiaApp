import { Pressable, StyleSheet, View } from 'react-native';

import { SECURITY_QUESTIONS } from '@/core/data/seed';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { radius, spacing } from '@/core/theme/tokens';
import { AppText, Icon } from '@/core/ui';

export function SecurityQuestionPicker({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (q: string) => void;
  error?: string;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={{ gap: 6 }}>
      <AppText variant="small" tone="muted" style={{ fontWeight: '600' }}>
        Pregunta de seguridad <AppText variant="small" tone="danger">*</AppText>
      </AppText>
      <View style={[styles.list, { borderColor: error ? colors.danger : colors.border }]}>
        {SECURITY_QUESTIONS.map((q, i) => {
          const selected = q === value;
          return (
            <Pressable
              key={q}
              onPress={() => onChange(q)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={[
                styles.item,
                i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                selected && { backgroundColor: colors.primarySoft },
              ]}>
              <Icon
                name={selected ? 'radio-button-on' : 'radio-button-off'}
                size={18}
                color={selected ? colors.primary : colors.textSubtle}
              />
              <AppText variant="small" style={{ flex: 1 }}>
                {q}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {error && (
        <AppText variant="caption" tone="danger">
          {error}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderWidth: 1, borderRadius: radius.md, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md },
});
