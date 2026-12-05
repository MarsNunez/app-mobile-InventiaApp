import type { PropsWithChildren, ReactNode } from 'react';
import { Children, Fragment } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAppTheme } from '../theme/ThemeProvider';
import { radius, spacing } from '../theme/tokens';
import { AppText } from './AppText';

interface SectionProps extends PropsWithChildren {
  title?: string;
  action?: ReactNode;
  /** Agrupa los hijos dentro de una tarjeta con separadores (estilo lista de ajustes). */
  grouped?: boolean;
  footer?: string;
}

export function Section({ title, action, grouped, footer, children }: SectionProps) {
  const { colors } = useAppTheme();
  const items = Children.toArray(children).filter(Boolean);

  return (
    <View style={styles.section}>
      {(title || action) && (
        <View style={styles.header}>
          {title ? (
            <AppText variant="label" tone="subtle">
              {title}
            </AppText>
          ) : (
            <View />
          )}
          {action}
        </View>
      )}
      {grouped ? (
        <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {items.map((child, i) => (
            <Fragment key={i}>
              {i > 0 && <Divider inset />}
              {child}
            </Fragment>
          ))}
        </View>
      ) : (
        children
      )}
      {footer && (
        <AppText variant="caption" tone="subtle" style={{ marginHorizontal: spacing.xs }}>
          {footer}
        </AppText>
      )}
    </View>
  );
}

export function Divider({ inset }: { inset?: boolean }) {
  const { colors } = useAppTheme();
  return <View style={[styles.divider, { backgroundColor: colors.border }, inset && { marginLeft: spacing.lg }]} />;
}

export function KeyValue({ label, value, mono }: { label: string; value: ReactNode; mono?: boolean }) {
  return (
    <View style={styles.kv}>
      <AppText variant="small" tone="muted" style={{ flexShrink: 0 }}>
        {label}
      </AppText>
      {typeof value === 'string' || typeof value === 'number' ? (
        <AppText
          variant="small"
          style={[styles.kvValue, mono && { fontFamily: 'monospace' }]}
          numberOfLines={2}
          selectable>
          {String(value)}
        </AppText>
      ) : (
        value
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: spacing.xs,
  },
  group: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  divider: { height: StyleSheet.hairlineWidth },
  kv: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.lg,
    paddingVertical: 6,
  },
  kvValue: { fontWeight: '600', flex: 1, textAlign: 'right' },
});
