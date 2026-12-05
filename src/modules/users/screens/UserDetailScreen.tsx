import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { isLocked, toSafeUser } from '@/core/data/helpers';
import type { RoleId } from '@/core/models';
import { PERMISSION_GROUPS, PERMISSIONS } from '@/core/security/permissions';
import { useDbQuery } from '@/core/storage/useDb';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { spacing } from '@/core/theme/tokens';
import {
  AppText,
  Avatar,
  Badge,
  Banner,
  Card,
  EmptyState,
  KeyValue,
  ListItem,
  LoadingView,
  Screen,
  Section,
  useDialog,
  type IconName,
} from '@/core/ui';
import { formatDateTime, minutesUntil, timeAgo } from '@/core/utils/format';
import { useAuth } from '@/modules/auth/context/AuthProvider';
import { errorMessage } from '@/modules/auth/services/authErrors';
import { authService } from '@/modules/auth/services/authService';

import { RoleBadge, StatusBadge } from '../components/UserBadges';
import { userService } from '../services/userService';

export function UserDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const dialog = useDialog();
  const { can, user: me, role: myRole, session } = useAuth();
  const [busy, setBusy] = useState(false);

  const data = useDbQuery(
    (d) => {
      const raw = d.users.find((u) => u.id === id);
      if (!raw) return null;
      const now = Date.now();
      return {
        user: toSafeUser(raw),
        role: d.roles.find((r) => r.id === raw.roleId),
        roles: d.roles,
        warehouse: d.warehouses.find((w) => w.id === raw.warehouseId),
        createdBy: d.users.find((u) => u.id === raw.createdBy)?.fullName,
        approvedBy: d.users.find((u) => u.id === raw.approvedBy)?.fullName,
        hasBiometric: !!raw.biometricKeyHash,
        activeSessions: d.sessions.filter((s) => s.userId === raw.id && !s.revokedAt && new Date(s.expiresAt).getTime() > now),
        activity: d.audit.filter((a) => a.targetId === raw.id || a.actorId === raw.id).slice(0, 6),
      };
    },
    [id],
  );

  if (data === undefined) return <LoadingView />;
  if (data === null) return <Screen><EmptyState icon="person-remove-outline" title="Usuario no encontrado" /></Screen>;

  const { user, role, roles } = data;
  const isMe = user.id === me?.id;
  const locked = isLocked(user);
  const assignable = roles.filter((r) => r.level <= (myRole?.level ?? 0));

  const act = async (fn: () => Promise<void>, success: string) => {
    setBusy(true);
    try {
      await fn();
      dialog.toast(success);
    } catch (e) {
      dialog.alert({ title: 'No se pudo completar', message: errorMessage(e), tone: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  const pickRole = (title: string) =>
    dialog.sheet<RoleId>({
      title,
      message: 'Solo puedes asignar roles de tu nivel o inferiores.',
      options: assignable.map((r) => ({ label: `${r.name} · ${r.permissions.length} privilegios`, value: r.id, icon: r.icon as IconName })),
    });

  const approve = async () => {
    const roleId = await pickRole(`Aprobar a ${user.fullName} como…`);
    if (roleId) act(() => userService.approve(me!.id, user.id, roleId), 'Cuenta aprobada. El usuario ya puede ingresar.');
  };

  const reject = async () => {
    const ok = await dialog.confirm({
      title: 'Rechazar solicitud',
      message: `La cuenta de ${user.username} quedará inactiva y no podrá ingresar.`,
      confirmText: 'Rechazar',
      destructive: true,
    });
    if (ok) act(() => userService.reject(me!.id, user.id), 'Solicitud rechazada.');
  };

  const changeRole = async () => {
    const roleId = await pickRole('Cambiar rol');
    if (roleId && roleId !== user.roleId) act(() => userService.changeRole(me!.id, user.id, roleId), 'Rol actualizado.');
  };

  const toggleActive = async () => {
    const activate = user.status !== 'ACTIVE';
    const ok = await dialog.confirm({
      title: activate ? 'Activar cuenta' : 'Desactivar cuenta',
      message: activate
        ? `${user.fullName} podrá volver a iniciar sesión.`
        : `${user.fullName} no podrá iniciar sesión y se cerrarán sus sesiones abiertas.`,
      confirmText: activate ? 'Activar' : 'Desactivar',
      destructive: !activate,
    });
    if (ok) act(() => userService.setActive(me!.id, user.id, activate), activate ? 'Cuenta activada.' : 'Cuenta desactivada.');
  };

  const resetPassword = async () => {
    const ok = await dialog.confirm({
      title: 'Restablecer contraseña',
      message: `Se generará una contraseña temporal para ${user.username}. Deberá cambiarla al ingresar. Se cerrarán sus sesiones y se desvinculará su biometría.`,
      confirmText: 'Generar',
      icon: 'key',
    });
    if (!ok) return;
    setBusy(true);
    try {
      const temp = await userService.resetPassword(me!.id, user.id);
      await dialog.alert({
        title: 'Contraseña temporal',
        message: 'Entrégala al usuario por un canal seguro. No se volverá a mostrar.',
        highlight: temp,
        tone: 'success',
        icon: 'key',
      });
    } catch (e) {
      dialog.alert({ title: 'No se pudo completar', message: errorMessage(e), tone: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  const revokeSessions = async () => {
    const ok = await dialog.confirm({
      title: 'Cerrar sesiones',
      message: `Se cerrarán ${data.activeSessions.length} sesión(es) activa(s) de ${user.username}.`,
      confirmText: 'Cerrar sesiones',
      destructive: true,
    });
    if (ok) {
      act(async () => {
        await authService.revokeAllSessions(user.id, me!, isMe ? session?.id : undefined);
      }, 'Sesiones cerradas.');
    }
  };

  const grantedGroups = PERMISSION_GROUPS.map((g) => ({
    ...g,
    granted: g.permissions.filter((p) => role?.permissions.includes(p.code)),
  })).filter((g) => g.granted.length > 0);

  return (
    <Screen>
      <Card style={styles.header}>
        <Avatar name={user.fullName} uri={user.avatarUri} size={72} color={role?.color} />
        <View style={{ alignItems: 'center', gap: 4 }}>
          <AppText variant="title" center>
            {user.fullName}
          </AppText>
          <AppText tone="muted">@{user.username}</AppText>
        </View>
        <View style={styles.badges}>
          <RoleBadge role={role} />
          <StatusBadge user={user} />
          {data.hasBiometric && <Badge label="Biometría" tone="info" icon="finger-print" />}
          {user.mustChangePassword && <Badge label="Clave temporal" tone="warning" icon="key" />}
        </View>
      </Card>

      {user.status === 'PENDING' && (
        <Banner tone="warning" title="Solicitud pendiente" message={`Registrada ${timeAgo(user.createdAt)}. Rol solicitado: ${role?.name}.`} />
      )}
      {locked && (
        <Banner tone="danger" title="Cuenta bloqueada" message={`Por ${user.failedAttempts} intentos fallidos. Se desbloquea sola en ${minutesUntil(user.lockedUntil!)} min.`} />
      )}

      <Section title="Información">
        <Card style={{ gap: 2 }}>
          <KeyValue label="Correo" value={user.email} />
          <KeyValue label="Teléfono" value={user.phone || '—'} />
          <KeyValue label="Cargo" value={user.position || '—'} />
          <KeyValue label="Área" value={user.area || '—'} />
          <KeyValue label="Almacén" value={data.warehouse?.name ?? 'Todos'} />
        </Card>
      </Section>

      <Section title="Seguridad y acceso">
        <Card style={{ gap: 2 }}>
          <KeyValue label="Último acceso" value={user.lastLoginAt ? formatDateTime(user.lastLoginAt) : 'Nunca'} />
          <KeyValue label="Contraseña actualizada" value={formatDateTime(user.passwordUpdatedAt)} />
          <KeyValue label="Intentos fallidos" value={String(user.failedAttempts)} />
          <KeyValue label="Sesiones activas" value={String(data.activeSessions.length)} />
          <KeyValue label="Creado" value={`${formatDateTime(user.createdAt)}${data.createdBy ? ` por ${data.createdBy}` : ' (auto-registro)'}`} />
          {data.approvedBy && <KeyValue label="Aprobado por" value={data.approvedBy} />}
        </Card>
      </Section>

      {(can(PERMISSIONS.USERS_EDIT) || can(PERMISSIONS.USERS_STATUS) || can(PERMISSIONS.USERS_RESET_PASSWORD)) && (
        <Section title="Acciones" grouped>
          {user.status === 'PENDING' && can(PERMISSIONS.USERS_STATUS) && (
            <ListItem icon="checkmark-done-outline" iconColor={colors.success} title="Aprobar solicitud" subtitle="Activar la cuenta y confirmar su rol" onPress={approve} disabled={busy} />
          )}
          {user.status === 'PENDING' && can(PERMISSIONS.USERS_STATUS) && (
            <ListItem icon="close-circle-outline" destructive title="Rechazar solicitud" onPress={reject} disabled={busy} />
          )}
          {can(PERMISSIONS.USERS_EDIT) && (
            <ListItem icon="create-outline" title="Editar datos" subtitle="Nombre, correo, cargo, área y almacén" onPress={() => router.push({ pathname: '/users/form', params: { id: user.id } })} />
          )}
          {can(PERMISSIONS.USERS_EDIT) && !isMe && user.status !== 'PENDING' && (
            <ListItem icon="swap-horizontal-outline" iconColor="#7C3AED" title="Cambiar rol" subtitle={`Actual: ${role?.name}`} onPress={changeRole} disabled={busy} />
          )}
          {locked && can(PERMISSIONS.USERS_STATUS) && (
            <ListItem icon="lock-open-outline" iconColor={colors.success} title="Desbloquear cuenta" subtitle="Reiniciar intentos fallidos" onPress={() => act(() => userService.unlock(me!.id, user.id), 'Cuenta desbloqueada.')} disabled={busy} />
          )}
          {can(PERMISSIONS.USERS_RESET_PASSWORD) && !isMe && user.status !== 'PENDING' && (
            <ListItem icon="key-outline" iconColor={colors.warning} title="Restablecer contraseña" subtitle="Generar una contraseña temporal" onPress={resetPassword} disabled={busy} />
          )}
          {can(PERMISSIONS.USERS_STATUS) && data.activeSessions.length > 0 && !isMe && (
            <ListItem icon="phone-portrait-outline" title="Cerrar sesiones activas" subtitle={`${data.activeSessions.length} sesión(es)`} onPress={revokeSessions} disabled={busy} />
          )}
          {can(PERMISSIONS.USERS_STATUS) && !isMe && user.status !== 'PENDING' && (
            <ListItem
              icon={user.status === 'ACTIVE' ? 'person-remove-outline' : 'person-add-outline'}
              destructive={user.status === 'ACTIVE'}
              iconColor={colors.success}
              title={user.status === 'ACTIVE' ? 'Desactivar cuenta' : 'Activar cuenta'}
              onPress={toggleActive}
              disabled={busy}
            />
          )}
        </Section>
      )}

      <Section title={`Privilegios del rol ${role?.name ?? ''}`}>
        <Card style={{ gap: spacing.md }}>
          {grantedGroups.length === 0 && <AppText tone="muted">Este rol no tiene privilegios asignados.</AppText>}
          {grantedGroups.map((g) => (
            <View key={g.id} style={{ gap: 6 }}>
              <AppText variant="label" tone="subtle">
                {g.title}
              </AppText>
              <View style={styles.chips}>
                {g.granted.map((p) => (
                  <Badge key={p.code} label={p.label} tone="primary" icon="checkmark" />
                ))}
              </View>
            </View>
          ))}
        </Card>
      </Section>

      {data.activity.length > 0 && (
        <Section title="Actividad reciente">
          <Card padded={false}>
            {data.activity.map((a) => (
              <ListItem key={a.id} icon="time-outline" title={a.message} subtitle={`${a.actorName} · ${formatDateTime(a.at)}`} chevron={false} />
            ))}
          </Card>
        </Section>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', gap: spacing.md },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
