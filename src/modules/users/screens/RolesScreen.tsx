import { ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { PERMISSION_GROUPS } from '@/core/security/permissions';
import { useDbQuery } from '@/core/storage/useDb';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { radius, spacing } from '@/core/theme/tokens';
import { AppText, Badge, Card, Icon, LoadingView, Screen, Section, type IconName } from '@/core/ui';

/** Roles del sistema + matriz completa de privilegios (rol × permiso). */
export function RolesScreen() {
  const { colors } = useAppTheme();
  const data = useDbQuery((d) => ({
    roles: [...d.roles].sort((a, b) => b.level - a.level),
    counts: Object.fromEntries(d.roles.map((r) => [r.id, d.users.filter((u) => u.roleId === r.id && u.status === 'ACTIVE').length])),
  }));
  if (!data) return <LoadingView />;

  return (
    <Screen>
      <AppText tone="muted">
        Cada usuario tiene un rol. El rol define sus privilegios: qué módulos ve y qué acciones puede ejecutar. Toca un rol para
        ver o editar sus permisos.
      </AppText>

      <Section title="Roles">
        {data.roles.map((role) => (
          <Card key={role.id} onPress={() => router.push(`/roles/${role.id}`)} style={styles.roleCard}>
            <View style={[styles.roleIcon, { backgroundColor: `${role.color}22` }]}>
              <Icon name={role.icon as IconName} size={22} color={role.color} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <View style={styles.row}>
                <AppText variant="bodyStrong">{role.name}</AppText>
                {role.locked && <Badge label="Sistema" tone="neutral" icon="lock-closed" />}
              </View>
              <AppText variant="small" tone="muted" numberOfLines={2}>
                {role.description}
              </AppText>
              <View style={styles.row}>
                <Badge label={`${role.permissions.length} privilegios`} color={role.color} />
                <Badge label={`${data.counts[role.id]} usuario(s)`} tone="neutral" icon="people" />
                <Badge label={`Nivel ${role.level}`} tone="neutral" />
              </View>
            </View>
            <Icon name="chevron-forward" size={18} color={colors.textSubtle} />
          </Card>
        ))}
      </Section>

      <Section title="Matriz de privilegios" footer="✓ = el rol tiene el privilegio. Desliza horizontalmente para ver todos los roles.">
        <Card padded={false} style={{ overflow: 'hidden' }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View>
              <View style={[styles.tr, { backgroundColor: colors.surfaceAlt }]}>
                <View style={styles.thPerm}>
                  <AppText variant="label" tone="subtle">
                    Privilegio
                  </AppText>
                </View>
                {data.roles.map((r) => (
                  <View key={r.id} style={styles.th}>
                    <Icon name={r.icon as IconName} size={16} color={r.color} />
                    <AppText variant="caption" style={{ fontWeight: '700', color: r.color }} numberOfLines={1}>
                      {r.name.split(' ')[0]}
                    </AppText>
                  </View>
                ))}
              </View>
              {PERMISSION_GROUPS.map((group) => (
                <View key={group.id}>
                  <View style={[styles.groupRow, { borderTopColor: colors.border }]}>
                    <Icon name={group.icon as IconName} size={14} color={colors.primary} />
                    <AppText variant="caption" tone="primary" style={{ fontWeight: '800' }}>
                      {group.title.toUpperCase()}
                    </AppText>
                  </View>
                  {group.permissions.map((p) => (
                    <View key={p.code} style={[styles.tr, { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
                      <View style={styles.thPerm}>
                        <AppText variant="caption" numberOfLines={2}>
                          {p.label}
                        </AppText>
                      </View>
                      {data.roles.map((r) => {
                        const has = r.permissions.includes(p.code);
                        return (
                          <View key={r.id} style={styles.td}>
                            {has ? (
                              <View style={[styles.check, { backgroundColor: `${r.color}22` }]}>
                                <Icon name="checkmark" size={14} color={r.color} />
                              </View>
                            ) : (
                              <Icon name="remove" size={14} color={colors.borderStrong} />
                            )}
                          </View>
                        );
                      })}
                    </View>
                  ))}
                </View>
              ))}
            </View>
          </ScrollView>
        </Card>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  roleCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  roleIcon: { width: 46, height: 46, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, alignItems: 'center' },
  tr: { flexDirection: 'row', alignItems: 'center', minHeight: 40 },
  thPerm: { width: 170, paddingHorizontal: spacing.md, paddingVertical: 6 },
  th: { width: 78, alignItems: 'center', gap: 2, paddingVertical: spacing.sm },
  td: { width: 78, alignItems: 'center' },
  check: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  groupRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.md, paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth },
});
