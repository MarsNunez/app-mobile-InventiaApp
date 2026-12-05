import { View } from 'react-native';

import { spacing } from '@/core/theme/tokens';
import { AppText, Banner, Button, Card, Screen, useDialog } from '@/core/ui';

import { BrandLogo } from '../components/BrandHeader';
import { ChangePasswordForm } from '../components/ChangePasswordForm';
import { useAuth } from '../context/AuthProvider';

/**
 * Se muestra cuando un administrador restableció la contraseña (contraseña temporal).
 * El usuario no puede acceder al resto de la app hasta definir una contraseña propia.
 */
export function ForcePasswordChangeScreen() {
  const { user, signOut } = useAuth();
  const dialog = useDialog();
  if (!user) return null;

  return (
    <Screen edges={['top', 'bottom']} contentStyle={{ maxWidth: 520, width: '100%', alignSelf: 'center' }}>
      <View style={{ alignItems: 'center', gap: spacing.md, marginTop: spacing.xl }}>
        <BrandLogo size={56} />
        <AppText variant="h2" center>
          Crea tu nueva contraseña
        </AppText>
        <AppText tone="muted" center>
          Hola {user.fullName.split(' ')[0]}, estás usando una contraseña temporal asignada por un administrador.
        </AppText>
      </View>
      <Banner tone="warning" message="Por seguridad debes reemplazarla antes de continuar." />
      <Card>
        <ChangePasswordForm
          user={user}
          currentLabel="Contraseña temporal"
          submitLabel="Guardar y continuar"
          onSuccess={() => dialog.toast('Contraseña actualizada. ¡Bienvenido!')}
        />
      </Card>
      <Button title="Cerrar sesión" variant="ghost" icon="log-out-outline" onPress={() => signOut()} />
    </Screen>
  );
}
