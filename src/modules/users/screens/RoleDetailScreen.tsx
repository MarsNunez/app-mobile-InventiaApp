import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';

import { toSafeUser } from '@/core/data/helpers';
import type { RoleId } from '@/core/models';
import { PERMISSION_GROUPS, PERMISSIONS, type Permission } from '@/core/security/permissions';
import { useDbQuery } from '@/core/storage/useDb';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { radius, spacing } from '@/core/theme/tokens';
import { AppText, Badge, Banner, Button, Card, EmptyState, Icon, LoadingView, Screen, Section, SwitchRow, useDialog, type IconName } from '@/core/ui';
import { formatDateTime } from '@/core/utils/format';
import { useAuth } from '@/modules/auth/context/AuthProvider';
import { errorMessage } from '@/modules/auth/services/authErrors';

import { UserCard } from '../components/UserBadges';
import { roleService } from '../services/roleService';

export function RoleDetailScreen() {
  const { id } = useLocalSearchParams<{ id: RoleId }>();
  const { colors } = useAppTheme();
  const dialog = useDialog();
  const { can, user: me, role: myRole } = useAuth();

  const data = useDbQuery(
    (d) => {
      const role = d.roles.find((r) => r.id === id);
      return role ? { role, users: d.users.filter((u) => u.roleId === id).map(toSafeUser) } : null;
    },
    [id],
  );

  const [draft, setDraft] = useState<Permission[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data?.role) setDraft(data.role.permissions);
  }, [data?.role]);

  const dirty = useMemo(() => {
    if (!data?.role) return false;
    const a = [...draft].sort().join();
    const b = [...data.role.permissions].sort().join();
    return a !== b;
  }, [draft, data?.role]);

  if (data === undefined) return <LoadingView />;
  if (data === null) return <Screen><EmptyState title="Rol no encontrado" /></Screen>;

  const { role, users } = data;
  const editable = can(PERMISSIONS.ROLES_MANAGE) && !role.locked && (myRole?.id === 'ADMIN' || role.level < (myRole?.level ?? 0));

  const toggle = (p: Permission, on: boolean) => setDraft((d) => (on ? [...d, p] : d.filter((x) => x !== p)));

  const save = async () => {
    const removedCritical = role.permissions.filter((p) => !draft.includes(p));
    const ok = await dialog.confirm({
      title: 'Guardar privilegios',
      message: `Los cambios se aplicarán de inmediato a los ${users.length} usuario(s) con el rol ${role.name}.${removedCritical.length ? ` Se revocarán ${removedCritical.length} privilegio(s).` : ''}`,
      confirmText: 'Guardar',
    });
    if (!ok) return;
    setSaving(true);
    try {
      await roleService.updatePermissions(me!.id, role.id, draft);
      dialog.toast('Privilegios actualizados.');
    } catch (e) {
      dialog.alert({ title: 'No se pudo guardar', message: errorMessage(e), tone: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  const restore = async () => {
    const ok = await dialog.confirm({ title: 'Restaurar valores por defecto', message: `Se aplicará la matriz original del rol ${role.name}.`, confirmText: 'Restaurar' });
    if (!ok) return;
    try {
      await roleService.restoreDefaults(me!.id, role.id);
      dialog.toast('Rol restaurado.');
    } catch (e) {
      dialog.alert({ title: 'No se pudo restaurar', message: errorMessage(e), tone: 'danger' });
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: role.name }} />
      <Screen
        footer={
          editable && dirty ? (
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Button title="Descartar" variant="outline" onPress={() => setDraft(role.permissions)} fullWidth={false} style={{ flex: 1 }} />
              <Button title="Guardar cambios" icon="save-outline" onPress={save} loading={saving} fullWidth={false} style={{ flex: 2 }} />
            </View>
          ) : undefined
        }>
        <Card style={styles.header}>
          <View style={[styles.icon, { backgroundColor: `${role.color}22` }]}>
            <Icon name={role.icon as IconName} size={30} color={role.color} />
          </View>
          <AppText variant="title" center>
            {role.name}
          </AppText>
          <AppText tone="muted" center>
            {role.description}
          </AppText>
          <View style={styles.row}>
            <Badge label={`${draft.length} privilegios`} color={role.color} />
            <Badge label={`Nivel ${role.level}`} tone="neutral" />
            <Badge label={`Actualizado ${formatDateTime(role.updatedAt)}`} tone="neutral" />
          </View>
        </Card>

        {role.locked && <Banner tone="info" message="El rol Administrador es del sistema: siempre conserva todos los privilegios y no se puede editar." />}
        {!role.locked && !editable && <Banner tone="info" message="Vista de solo lectura. Necesitas el privilegio “Administrar privilegios” y un nivel superior a este rol." />}

        {PERMISSION_GROUPS.map((group) => (
          <Section key={group.id} title={group.title} grouped>
            {group.permissions.map((p) => (
              <SwitchRow
                key={p.code}
                title={p.label}
                subtitle={p.description}
                value={draft.includes(p.code)}
                onChange={(on) => toggle(p.code, on)}
                disabled={!editable}
              />
            ))}
          </Section>
        ))}

        {editable && <Button title="Restaurar privilegios por defecto" variant="ghost" icon="refresh" onPress={restore} />}

        <Section title={`Usuarios con este rol (${users.length})`}>
          {users.length === 0 && (
            <View style={[styles.empty, { borderColor: colors.border }]}>
              <AppText tone="muted">Nadie tiene asignado este rol.</AppText>
            </View>
          )}
          {users.map((u) => (
            <UserCard key={u.id} user={u} role={role} isMe={u.id === me?.id} onPress={can(PERMISSIONS.USERS_VIEW) ? () => router.push(`/users/${u.id}`) : undefined} />
          ))}
        </Section>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', gap: spacing.sm },
  icon: { width: 60, height: 60, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, justifyContent: 'center' },
  empty: { padding: spacing.lg, borderWidth: 1, borderStyle: 'dashed', borderRadius: radius.md, alignItems: 'center' },
});
