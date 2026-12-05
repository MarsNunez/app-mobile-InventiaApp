import { Text, type TextProps, type TextStyle } from 'react-native';

import { useAppTheme } from '../theme/ThemeProvider';
import { font } from '../theme/tokens';

type Variant = 'h1' | 'h2' | 'title' | 'body' | 'bodyStrong' | 'small' | 'caption' | 'label';
type Tone = 'default' | 'muted' | 'subtle' | 'primary' | 'danger' | 'success' | 'warning' | 'inverse';

const VARIANTS: Record<Variant, TextStyle> = {
  h1: { fontSize: font.h1, fontWeight: '800', letterSpacing: -0.5 },
  h2: { fontSize: font.h2, fontWeight: '700', letterSpacing: -0.3 },
  title: { fontSize: font.title, fontWeight: '700' },
  body: { fontSize: font.body, lineHeight: 21 },
  bodyStrong: { fontSize: font.body, fontWeight: '600', lineHeight: 21 },
  small: { fontSize: font.small, lineHeight: 18 },
  caption: { fontSize: font.caption, lineHeight: 16 },
  label: { fontSize: font.caption, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
};

export interface AppTextProps extends TextProps {
  variant?: Variant;
  tone?: Tone;
  center?: boolean;
}

export function AppText({ variant = 'body', tone = 'default', center, style, ...rest }: AppTextProps) {
  const { colors } = useAppTheme();
  const toneColor: Record<Tone, string> = {
    default: colors.text,
    muted: colors.textMuted,
    subtle: colors.textSubtle,
    primary: colors.primary,
    danger: colors.danger,
    success: colors.success,
    warning: colors.warning,
    inverse: colors.onPrimary,
  };
  return (
    <Text
      style={[VARIANTS[variant], { color: toneColor[tone] }, center && { textAlign: 'center' }, style]}
      {...rest}
    />
  );
}
