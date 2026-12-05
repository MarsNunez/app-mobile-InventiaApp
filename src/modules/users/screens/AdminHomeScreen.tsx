import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { isLocked, toSafeUser } from '@/core/data/helpers';
import { PERMISSIONS } from '@/core/security/permissions';
import { useDbQuery } from '@/core/storage/useDb';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { spacing } from '@/core/theme/tokens';
import { AppText, Badge, Banner, Button, Card, ListItem, LoadingView, Screen, Section, StatCard, type IconName } from '@/core/ui';
import { timeAgo } from '@/core/utils/format';
import { Can } from '@/modules/auth/components/Guards';
import { useAuth } from '@/modules/auth/context/AuthProvider';

import { UserCard } from '../components/UserBadges';

export function AdminHomeScreen() {
  const { colors } = useAppTheme();
  const { can, user: me } = useAuth();

  const data = useDbQuery((d) => {
    const users = d.users.map(toSafeUser);
    const now = Date.now();
    return {
      users,
      roles: d.roles,
      total: users.length,
      active: users.filter((u) => u.status === 'ACTIVE').length,
      pending: users.filter((u) => u.status === 'PENDING'),
      locked: users.filter((u) => isLocked(u)).length,
      sessions: d.sessions.filter((s) => !s.revokedAt && new Date(s.expiresAt).getTime() > now).length,
      lastAudit: d.audit.slice(0, 4),
    };
  });

  if (!data) return <LoadingView />;

  return (
    <Screen>
      <View style={styles.grid}>
        <StatCard label="Usuarios" value={String(data.total)} icon="people" onPress={() => router.push('/users')} />
        <StatCard label="Activos" value={String(data.active)} icon="checkmark-circle" color={colors.success} onPress={() => router.push({ pathname: '/users', params: { filter: 'ACTIVE' } })} />
      </View>
      <View style={styles.grid}>
        <StatCard
          label="Pendientes"
          value={String(data.pending.length)}
          icon="time"
          color={colors.warning}
          hint={data.pending.length ? 'Requieren aprobación' : undefined}
          onPress={() => router.push({ pathname: '/users', params: { filter: 'PENDING' } })}
        />
        <StatCard label="Bloqueados" value={String(data.locked)} icon="lock-closed" color={colors.danger} onPress={() => router.push({ pathname: '/users', params: { filter: 'LOCKED' } })} />
      </View>

      {data.pending.length > 0 && can(PERMISSIONS.USERS_STATUS) && (
        <Section title={`Solicitudes de acceso (${data.pending.length})`}>
          <Banner tone="warning" message="Estas personas se registraron desde la app y esperan que apruebes su cuenta y rol." />
          {data.pending.slice(0, 3).map((u) => (
            <UserCard key={u.id} user={u} role={data.roles.find((r) => r.id === u.roleId)} onPress={() => router.push(`/users/${u.id}`)} />
          ))}
        </Section>
      )}

      <Section title="Gestión" grouped>
        {can(PERMISSIONS.USERS_VIEW) && (
          <ListItem icon="people-outline" title="Usuarios" subtitle="Buscar, editar, aprobar y bloquear cuentas" onPress={() => router.push('/users')} />
        )}
        {can(PERMISSIONS.USERS_CREATE) && (
          <ListItem icon="person-add-outline" title="Registrar usuario" subtitle="Crear credenciales para cualquier rol" onPress={() => router.push('/users/form')} />
        )}
        {can(PERMISSIONS.ROLES_VIEW) && (
          <ListItem icon="shield-checkmark-outline" iconColor="#7C3AED" title="Roles y privilegios" subtitle={`${data.roles.length} roles · matriz de permisos`} onPress={() => router.push('/roles')} />
        )}
        {can(PERMISSIONS.AUDIT_VIEW) && (
          <ListItem icon="document-text-outline" iconColor={colors.warning} title="Bitácora de auditoría" subtitle="Accesos, cambios de seguridad e inventario" onPress={() => router.push('/audit')} />
        )}
      </Section>

      <Section title="Distribución por rol">
        <Card style={{ gap: spacing.md }}>
          {data.roles.map((role) => {
            const count = data.users.filter((u) => u.roleId === role.id && u.status === 'ACTIVE').length;
            const pct = data.active ? count / data.active : 0;
            return (
              <View key={role.id} style={{ gap: 6 }}>
                <View style={styles.roleRow}>
                  <Badge label={role.name} color={role.color} icon={role.icon as IconName} />
                  <AppText variant="small" tone="muted">
                    {count} activo(s) · {role.permissions.length} privilegios
                  </AppText>
                </View>
                <View style={[styles.track, { backgroundColor: colors.surfaceAlt }]}>
                  <View style={[styles.fill, { width: `${Math.max(4, pct * 100)}%`, backgroundColor: role.color }]} />
                </View>
              </View>
            );
          })}
          <AppText variant="caption" tone="subtle">
            {data.sessions} sesión(es) activa(s) en este dispositivo.
          </AppText>
        </Card>
      </Section>

      <Can permission={PERMISSIONS.AUDIT_VIEW}>
        <Section title="Actividad reciente" action={<Button title="Ver todo" variant="ghost" size="sm" fullWidth={false} onPress={() => router.push('/audit')} />}>
          <Card padded={false}>
            {data.lastAudit.map((a) => (
              <ListItem key={a.id} title={a.message} subtitle={`${a.actorName} · ${timeAgo(a.at)}`} icon="pulse-outline" chevron={false} />
            ))}
          </Card>
        </Section>
      </Can>

      {me && (
        <AppText variant="caption" tone="subtle" center>
          Sesión iniciada como {me.username}
        </AppText>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', gap: spacing.md },
  roleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
});
