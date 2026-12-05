import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { SECURE_KEYS, secureStorage } from '@/core/storage/secureStorage';
import { useDbQuery } from '@/core/storage/useDb';
import { spacing } from '@/core/theme/tokens';
import { AppText, Badge, Banner, Button, Card, KeyValue, ListItem, Screen, Section, useDialog } from '@/core/ui';
import { formatDateTime, maskToken, timeAgo } from '@/core/utils/format';
import { useAuth, useCurrentUser } from '@/modules/auth/context/AuthProvider';
import { authService } from '@/modules/auth/services/authService';

export function SessionScreen() {
  const user = useCurrentUser();
  const { session, signOut } = useAuth();
  const dialog = useDialog();
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    secureStorage.get(SECURE_KEYS.SESSION_TOKEN).then(setToken);
  }, []);

  const history = useDbQuery((d) => d.sessions.filter((s) => s.userId === user.id).slice(0, 8), [user.id]);
  const current = history?.find((s) => s.id === session?.id) ?? session;
  const others = (history ?? []).filter((s) => s.id !== session?.id && !s.revokedAt && new Date(s.expiresAt).getTime() > Date.now());

  const closeOthers = async () => {
    const ok = await dialog.confirm({ title: 'Cerrar otras sesiones', message: `Se cerrarán ${others.length} sesión(es) abiertas.`, confirmText: 'Cerrar', destructive: true });
    if (!ok) return;
    const n = await authService.revokeAllSessions(user.id, user, session?.id);
    dialog.toast(`${n} sesión(es) cerrada(s).`);
  };

  return (
    <Screen>
      <Banner
        tone="info"
        title="¿Cómo se guarda tu sesión?"
        message={`Al iniciar sesión se genera un token aleatorio de 256 bits. El token se guarda en ${
          Platform.OS === 'web' ? 'localStorage (vista previa web, sin cifrar)' : 'SecureStore, cifrado con Android Keystore,'
        } y en la base local solo se registra su hash SHA-256.`}
      />

      {current && (
        <Section title="Sesión actual">
          <Card style={{ gap: 2 }}>
            <KeyValue label="ID de sesión" value={current.id} mono />
            <KeyValue label="Token (enmascarado)" value={token ? maskToken(token) : '—'} mono />
            <KeyValue label="Método" value={current.method === 'biometric' ? 'Biometría' : 'Usuario y contraseña'} />
            <KeyValue label="Dispositivo" value={current.device} />
            <KeyValue label="Inicio" value={formatDateTime(current.createdAt)} />
            <KeyValue label="Última actividad" value={timeAgo(current.lastActivityAt)} />
            <KeyValue label="Expira" value={formatDateTime(current.expiresAt)} />
            <KeyValue label="Cierre por inactividad" value={`${user.preferences.sessionTimeoutMin} min`} />
          </Card>
        </Section>
      )}

      {others.length > 0 && (
        <Button title={`Cerrar ${others.length} otra(s) sesión(es)`} variant="outline" icon="close-circle-outline" onPress={closeOthers} />
      )}

      <Section title="Historial de sesiones">
        <Card padded={false}>
          {(history ?? []).map((s) => {
            const active = !s.revokedAt && new Date(s.expiresAt).getTime() > Date.now();
            return (
              <ListItem
                key={s.id}
                icon={s.method === 'biometric' ? 'finger-print' : 'key-outline'}
                title={`${s.device}${s.id === session?.id ? ' (esta)' : ''}`}
                subtitle={`${formatDateTime(s.createdAt)} · ${active ? 'activa' : (s.revokeReason ?? 'expirada')}`}
                right={<Badge label={active ? 'Activa' : 'Cerrada'} tone={active ? 'success' : 'neutral'} />}
                chevron={false}
              />
            );
          })}
        </Card>
      </Section>

      <AppText variant="caption" tone="subtle" style={{ marginHorizontal: spacing.xs }}>
        Si cierras sesión, el token se elimina del dispositivo y queda revocado.
      </AppText>
      <Button title="Cerrar sesión ahora" variant="danger" icon="log-out-outline" onPress={() => signOut()} />
    </Screen>
  );
}
