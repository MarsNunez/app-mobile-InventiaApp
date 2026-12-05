import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import Constants from 'expo-constants';

import { COMPANY } from '@/core/data/seed';
import { db } from '@/core/storage/database';
import { useDbQuery } from '@/core/storage/useDb';
import { spacing } from '@/core/theme/tokens';
import { AppText, Banner, Button, Card, KeyValue, Screen, Section, useDialog } from '@/core/ui';
import { formatDateTime } from '@/core/utils/format';
import { BrandLogo } from '@/modules/auth/components/BrandHeader';
import { useAuth } from '@/modules/auth/context/AuthProvider';

export function AboutScreen() {
  const dialog = useDialog();
  const { role, signOut } = useAuth();
  const [size, setSize] = useState<number | null>(null);
  const stats = useDbQuery((d) => ({
    users: d.users.length,
    products: d.products.length,
    movements: d.movements.length,
    audit: d.audit.length,
    sessions: d.sessions.length,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
    schemaVersion: d.schemaVersion,
  }));

  useEffect(() => {
    db.exportJson().then((json) => setSize(json.length));
  }, [stats?.updatedAt]);

  const reset = async () => {
    const ok = await dialog.confirm({
      title: 'Restablecer datos de demostración',
      message: 'Se borrará el archivo local (usuarios, productos, movimientos, bitácora) y se regenerarán los datos iniciales. Se cerrará tu sesión.',
      confirmText: 'Restablecer',
      destructive: true,
    });
    if (!ok) return;
    await signOut();
    await db.reset();
  };

  return (
    <Screen>
      <Card style={{ alignItems: 'center', gap: spacing.md }}>
        <BrandLogo size={64} />
        <View style={{ alignItems: 'center', gap: 2 }}>
          <AppText variant="title">{COMPANY.appName}</AppText>
          <AppText tone="muted">Versión {Constants.expoConfig?.version ?? '1.0.0'}</AppText>
          <AppText variant="small" tone="subtle" center>
            {COMPANY.name} · RUC {COMPANY.ruc}
          </AppText>
        </View>
      </Card>

      <Section title="Almacenamiento local" footer="Por ahora los datos viven solo en este dispositivo. La capa de servicios está preparada para conectarse a una API en la nube.">
        <Card style={{ gap: 2 }}>
          <KeyValue label="Motor" value={db.engine} />
          <KeyValue label="Ubicación" value={db.location} mono />
          <KeyValue label="Tamaño de los datos" value={size === null ? '—' : `${(size / 1024).toFixed(1)} KB`} />
          <KeyValue label="Versión de esquema" value={String(stats?.schemaVersion ?? '—')} />
          <KeyValue label="Creado" value={formatDateTime(stats?.createdAt)} />
          <KeyValue label="Última escritura" value={formatDateTime(stats?.updatedAt)} />
        </Card>
        <Card style={{ gap: 2 }}>
          <KeyValue label="Usuarios" value={String(stats?.users ?? 0)} />
          <KeyValue label="Productos" value={String(stats?.products ?? 0)} />
          <KeyValue label="Movimientos" value={String(stats?.movements ?? 0)} />
          <KeyValue label="Eventos de auditoría" value={String(stats?.audit ?? 0)} />
          <KeyValue label="Sesiones registradas" value={String(stats?.sessions ?? 0)} />
        </Card>
      </Section>

      <Section title="Seguridad">
        <Card style={{ gap: 2 }}>
          <KeyValue label="Base de datos" value={Platform.OS === 'web' ? 'Sin cifrar (vista web)' : 'Cifrada AES-256 (SQLCipher)'} />
          <KeyValue label="Llave de la base" value="SecureStore (Android Keystore)" />
          <KeyValue label="Contraseñas" value="SHA-256 con sal + iteraciones" />
          <KeyValue label="Token de sesión" value="SecureStore (cifrado)" />
          <KeyValue label="Preferencias" value="AsyncStorage" />
          <KeyValue label="Biometría" value="expo-local-authentication" />
        </Card>
      </Section>

      {role?.id === 'ADMIN' && (
        <Section title="Zona de administrador">
          <Banner tone="warning" message="Útil para volver a presentar la demo desde cero." />
          <Button title="Restablecer datos de demostración" variant="danger" icon="refresh-circle-outline" onPress={reset} />
        </Section>
      )}

      <AppText variant="caption" tone="subtle" center>
        Soporte: {COMPANY.supportEmail}
      </AppText>
    </Screen>
  );
}
