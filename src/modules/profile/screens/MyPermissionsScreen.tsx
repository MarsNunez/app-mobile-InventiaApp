import { StyleSheet, View } from 'react-native';

import { PERMISSION_GROUPS } from '@/core/security/permissions';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { radius, spacing } from '@/core/theme/tokens';
import { AppText, Card, Icon, Screen, Section, type IconName } from '@/core/ui';
import { useAuth } from '@/modules/auth/context/AuthProvider';

/** Lo que el usuario actual puede y no puede hacer según su rol. */
export function MyPermissionsScreen() {
  const { colors } = useAppTheme();
  const { role, can } = useAuth();
  if (!role) return null;

  return (
    <Screen>
      <Card style={styles.header}>
        <View style={[styles.icon, { backgroundColor: `${role.color}22` }]}>
          <Icon name={role.icon as IconName} size={28} color={role.color} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="label" tone="subtle">
            Tu rol
          </AppText>
          <AppText variant="title">{role.name}</AppText>
          <AppText variant="small" tone="muted">
            {role.description}
          </AppText>
        </View>
      </Card>

      {PERMISSION_GROUPS.map((group) => (
        <Section key={group.id} title={group.title}>
          <Card padded={false}>
            {group.permissions.map((p, i) => {
              const ok = can(p.code);
              return (
                <View key={p.code} style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
                  <Icon name={ok ? 'checkmark-circle' : 'close-circle'} size={22} color={ok ? colors.success : colors.borderStrong} />
                  <View style={{ flex: 1 }}>
                    <AppText variant="small" style={{ fontWeight: '600' }} tone={ok ? 'default' : 'subtle'}>
                      {p.label}
                    </AppText>
                    <AppText variant="caption" tone="subtle">
                      {p.description}
                    </AppText>
                  </View>
                </View>
              );
            })}
          </Card>
        </Section>
      ))}
      <AppText variant="caption" tone="subtle" center>
        ¿Necesitas otro privilegio? Solicítalo a un administrador.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { width: 56, height: 56, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
});
