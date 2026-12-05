import { router } from 'expo-router';

import { AppText, Card, Screen, useDialog } from '@/core/ui';
import { ChangePasswordForm } from '@/modules/auth/components/ChangePasswordForm';
import { useCurrentUser } from '@/modules/auth/context/AuthProvider';

export function ChangePasswordScreen() {
  const user = useCurrentUser();
  const dialog = useDialog();
  return (
    <Screen>
      <AppText tone="muted">
        Usa una contraseña única que no utilices en otros servicios. Tus sesiones actuales permanecerán abiertas.
      </AppText>
      <Card>
        <ChangePasswordForm
          user={user}
          onSuccess={() => {
            dialog.toast('Contraseña actualizada correctamente.');
            router.back();
          }}
        />
      </Card>
    </Screen>
  );
}
