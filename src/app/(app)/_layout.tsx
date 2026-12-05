import { Stack } from 'expo-router';

import { PERMISSIONS as P } from '@/core/security/permissions';
import { useAppTheme } from '@/core/theme/ThemeProvider';
import { useAuth } from '@/modules/auth/context/AuthProvider';

/**
 * Pantallas internas. Cada grupo está protegido por el privilegio que requiere:
 * si el rol del usuario pierde el permiso, la ruta deja de ser accesible al instante.
 */
export default function AppLayout() {
  const { colors } = useAppTheme();
  const { can, canAny } = useAuth();

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
        headerBackTitle: 'Atrás',
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />

      <Stack.Protected guard={can(P.PRODUCTS_VIEW)}>
        <Stack.Screen name="products/[id]" options={{ title: 'Producto' }} />
      </Stack.Protected>
      <Stack.Protected guard={canAny(P.PRODUCTS_CREATE, P.PRODUCTS_EDIT)}>
        <Stack.Screen name="products/form" options={{ title: 'Producto' }} />
      </Stack.Protected>
      <Stack.Protected guard={canAny(P.MOVEMENTS_CREATE, P.MOVEMENTS_ADJUST)}>
        <Stack.Screen name="movements/new" options={{ title: 'Movimiento' }} />
      </Stack.Protected>

      <Stack.Protected guard={can(P.USERS_VIEW)}>
        <Stack.Screen name="users/index" options={{ title: 'Usuarios' }} />
        <Stack.Screen name="users/[id]" options={{ title: 'Detalle de usuario' }} />
      </Stack.Protected>
      <Stack.Protected guard={canAny(P.USERS_CREATE, P.USERS_EDIT)}>
        <Stack.Screen name="users/form" options={{ title: 'Usuario' }} />
      </Stack.Protected>
      <Stack.Protected guard={can(P.ROLES_VIEW)}>
        <Stack.Screen name="roles/index" options={{ title: 'Roles y privilegios' }} />
        <Stack.Screen name="roles/[id]" options={{ title: 'Rol' }} />
      </Stack.Protected>
      <Stack.Protected guard={can(P.AUDIT_VIEW)}>
        <Stack.Screen name="audit" options={{ title: 'Bitácora de auditoría' }} />
      </Stack.Protected>

      <Stack.Screen name="profile/edit" options={{ title: 'Editar perfil' }} />
      <Stack.Screen name="profile/password" options={{ title: 'Cambiar contraseña' }} />
      <Stack.Screen name="profile/security-question" options={{ title: 'Pregunta de seguridad' }} />
      <Stack.Screen name="profile/preferences" options={{ title: 'Preferencias' }} />
      <Stack.Screen name="profile/session" options={{ title: 'Sesión activa' }} />
      <Stack.Screen name="profile/permissions" options={{ title: 'Mis privilegios' }} />
      <Stack.Screen name="about" options={{ title: 'Acerca de' }} />
    </Stack>
  );
}
