import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { useDbQuery } from '@/core/storage/useDb';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { radius, spacing } from '@/core/theme/tokens';
import { AppText, Avatar, Badge, Button, Card, Icon, ListItem, Screen, Section, useDialog, type IconName } from '@/core/ui';
import { formatDateTime } from '@/core/utils/format';
import { useAuth, useCurrentUser } from '@/modules/auth/context/AuthProvider';
import { errorMessage } from '@/modules/auth/services/authErrors';

import { profileService, type PhotoSource } from '../services/profileService';

export function ProfileScreen() {
  const { colors } = useAppTheme();
  const dialog = useDialog();
  const user = useCurrentUser();
  const { role, session, signOut } = useAuth();
  const [uploading, setUploading] = useState(false);
  const warehouse = useDbQuery((d) => d.warehouses.find((w) => w.id === user.warehouseId)?.name, [user.warehouseId]);

  const changePhoto = async () => {
    type Choice = PhotoSource | 'remove';
    const options: { label: string; value: Choice; icon: IconName; destructive?: boolean }[] = [
      ...(Platform.OS !== 'web' ? [{ label: 'Tomar foto', value: 'camera' as Choice, icon: 'camera-outline' as IconName }] : []),
      { label: 'Elegir de la galería', value: 'library', icon: 'images-outline' },
    ];
    if (user.avatarUri) options.push({ label: 'Eliminar foto', value: 'remove', icon: 'trash-outline', destructive: true });
    const choice = await dialog.sheet<Choice>({ title: 'Foto de perfil', options });
    if (!choice) return;

    setUploading(true);
    try {
      if (choice === 'remove') {
        await profileService.removePhoto(user.id);
        dialog.toast('Foto eliminada.');
      } else if (await profileService.changePhoto(user.id, choice)) {
        dialog.toast('Foto de perfil actualizada.');
      }
    } catch (e) {
      dialog.alert({ title: 'No se pudo actualizar la foto', message: errorMessage(e), tone: 'danger' });
    } finally {
      setUploading(false);
    }
  };

  const logout = async () => {
    const ok = await dialog.confirm({ title: 'Cerrar sesión', message: '¿Deseas salir de Inventia Stock?', confirmText: 'Cerrar sesión', icon: 'log-out-outline' });
    if (ok) signOut();
  };

  return (
    <Screen>
      <Card style={styles.header}>
        <Pressable onPress={changePhoto} accessibilityRole="button" accessibilityLabel="Cambiar foto de perfil" testID="profile-avatar">
          <Avatar name={user.fullName} uri={user.avatarUri} size={96} color={role?.color} />
          <View style={[styles.cameraBadge, { backgroundColor: colors.primary, borderColor: colors.surface }]}>
            {uploading ? <ActivityIndicator size="small" color={colors.onPrimary} /> : <Icon name="camera" size={16} color={colors.onPrimary} />}
          </View>
        </Pressable>
        <View style={{ alignItems: 'center', gap: 4 }}>
          <AppText variant="h2" center>
            {user.fullName}
          </AppText>
          <AppText tone="muted" center>
            @{user.username} · {user.email}
          </AppText>
          <AppText variant="small" tone="subtle" center>
            {[user.position, user.area, warehouse].filter(Boolean).join(' · ')}
          </AppText>
        </View>
        {role && <Badge label={role.name} color={role.color} icon={role.icon as IconName} />}
      </Card>

      <View style={styles.stats}>
        <Card style={styles.stat}>
          <AppText variant="caption" tone="subtle">
            Último acceso
          </AppText>
          <AppText variant="small" style={{ fontWeight: '700' }}>
            {formatDateTime(user.lastLoginAt)}
          </AppText>
        </Card>
        <Card style={styles.stat}>
          <AppText variant="caption" tone="subtle">
            Ingreso actual
          </AppText>
          <AppText variant="small" style={{ fontWeight: '700' }}>
            {session?.method === 'biometric' ? 'Biometría' : 'Contraseña'}
          </AppText>
        </Card>
        <Card style={styles.stat} onPress={() => router.push('/profile/permissions')}>
          <AppText variant="caption" tone="subtle">
            Privilegios
          </AppText>
          <AppText variant="small" tone="primary" style={{ fontWeight: '700' }}>
            {role?.permissions.length ?? 0} activos
          </AppText>
        </Card>
      </View>

      <Section title="Mi cuenta" grouped>
        <ListItem icon="person-outline" title="Editar perfil" subtitle="Nombre, correo, teléfono, cargo" onPress={() => router.push('/profile/edit')} testID="profile-edit" />
        <ListItem icon="lock-closed-outline" title="Cambiar contraseña" subtitle={`Última actualización: ${formatDateTime(user.passwordUpdatedAt)}`} onPress={() => router.push('/profile/password')} />
        <ListItem icon="help-buoy-outline" title="Pregunta de seguridad" subtitle="Para recuperar tu acceso" onPress={() => router.push('/profile/security-question')} />
      </Section>

      <Section title="Seguridad y privilegios" grouped>
        <ListItem icon="shield-checkmark-outline" iconColor={role?.color} title="Mis privilegios" subtitle={`Rol ${role?.name ?? '—'}`} onPress={() => router.push('/profile/permissions')} />
        <ListItem icon="phone-portrait-outline" title="Sesión activa" subtitle="Token, expiración y dispositivo" onPress={() => router.push('/profile/session')} />
      </Section>

      <Section title="App" grouped>
        <ListItem icon="options-outline" title="Preferencias" subtitle="Tema, biometría, inactividad y alertas" onPress={() => router.push('/profile/preferences')} testID="profile-preferences" />
        <ListItem icon="information-circle-outline" title="Acerca de Inventia Stock" subtitle="Versión, almacenamiento local" onPress={() => router.push('/about')} />
      </Section>

      <Button title="Cerrar sesión" variant="danger" icon="log-out-outline" onPress={logout} testID="logout" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
  },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, padding: spacing.md, gap: 4 },
});
