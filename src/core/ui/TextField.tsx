import { useState, type Ref } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { useAppTheme } from '../theme/ThemeProvider';
import { radius, spacing } from '../theme/tokens';
import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  icon?: IconName;
  error?: string | null;
  hint?: string;
  /** Muestra el botón para ver/ocultar la contraseña. */
  password?: boolean;
  required?: boolean;
  ref?: Ref<TextInput>;
}

export function TextField({ label, icon, error, hint, password, required, ref, editable = true, ...inputProps }: TextFieldProps) {
  const { colors } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);

  const borderColor = error ? colors.danger : focused ? colors.primary : colors.border;

  return (
    <View style={styles.wrapper}>
      {label && (
        <AppText variant="small" tone="muted" style={styles.label}>
          {label}
          {required && <AppText variant="small" tone="danger"> *</AppText>}
        </AppText>
      )}
      <View
        style={[
          styles.inputRow,
          {
            borderColor,
            backgroundColor: editable ? colors.inputBackground : colors.surfaceAlt,
            borderWidth: focused || error ? 1.5 : 1,
          },
        ]}>
        {icon && <Icon name={icon} size={18} color={focused ? colors.primary : colors.textSubtle} />}
        <TextInput
          ref={ref}
          editable={editable}
          placeholderTextColor={colors.textSubtle}
          secureTextEntry={password ? hidden : inputProps.secureTextEntry}
          autoCapitalize={password ? 'none' : inputProps.autoCapitalize}
          autoCorrect={password ? false : inputProps.autoCorrect}
          {...inputProps}
          onFocus={(e) => {
            setFocused(true);
            inputProps.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            inputProps.onBlur?.(e);
          }}
          style={[styles.input, { color: colors.text }, inputProps.multiline && styles.multiline]}
        />
        {password && (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Mostrar contraseña' : 'Ocultar contraseña'}>
            <Icon name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.textSubtle} />
          </Pressable>
        )}
      </View>
      {error ? (
        <View style={styles.helpRow}>
          <Icon name="alert-circle" size={14} color={colors.danger} />
          <AppText variant="caption" tone="danger" style={{ flex: 1 }}>
            {error}
          </AppText>
        </View>
      ) : hint ? (
        <AppText variant="caption" tone="subtle" style={styles.hint}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 6 },
  label: { fontWeight: '600' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 50,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 12,
    outlineStyle: 'none',
  } as object,
  multiline: { minHeight: 84, textAlignVertical: 'top' },
  helpRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  hint: { marginLeft: 2 },
});
