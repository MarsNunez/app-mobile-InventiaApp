import type { PropsWithChildren, ReactNode } from 'react';
import { router } from 'expo-router';

import type { Permission } from '@/core/security/permissions';
import { getPermissionInfo } from '@/core/security/permissions';
import { Button, EmptyState, Screen } from '@/core/ui';

import { useAuth } from '../context/AuthProvider';

/** Renderiza a sus hijos solo si el usuario tiene el permiso (o alguno de la lista). */
export function Can({
  permission,
  anyOf,
  fallback = null,
  children,
}: PropsWithChildren<{ permission?: Permission; anyOf?: Permission[]; fallback?: ReactNode }>) {
  const { can, canAny } = useAuth();
  const allowed = permission ? can(permission) : anyOf ? canAny(...anyOf) : true;
  return <>{allowed ? children : fallback}</>;
}

/**
 * Protege una pantalla completa. Si el rol no tiene el privilegio muestra "Acceso denegado"
 * (segunda barrera además de Stack.Protected en el layout).
 */
export function RequirePermission({ permission, children }: PropsWithChildren<{ permission: Permission }>) {
  const { can, role } = useAuth();
  if (can(permission)) return <>{children}</>;
  const info = getPermissionInfo(permission);
  return (
    <Screen>
      <EmptyState
        icon="lock-closed-outline"
        title="Acceso denegado"
        message={`Tu rol (${role?.name ?? 'sin rol'}) no tiene el privilegio "${info?.label ?? permission}". Solicítalo a un administrador.`}
        action={<Button title="Volver" variant="secondary" fullWidth={false} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}
      />
    </Screen>
  );
}
