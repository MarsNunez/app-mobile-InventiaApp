import type { DatabaseSchema, Role, User } from '../models';
import { AuthError } from '@/modules/auth/services/authErrors';
import { getPermissionInfo, type Permission } from './permissions';

/**
 * Autorización en la capa de servicios (defensa en profundidad):
 * aunque la UI oculte un botón, cada operación vuelve a validar el privilegio del actor
 * contra los datos actuales. Es la misma regla que aplicará el backend en la nube.
 */
export function getActor(data: DatabaseSchema, actorId: string): { user: User; role: Role } {
  const user = data.users.find((u) => u.id === actorId);
  if (!user || user.status !== 'ACTIVE') throw new AuthError('FORBIDDEN', 'Sesión no válida para realizar esta acción.');
  const role = data.roles.find((r) => r.id === user.roleId);
  if (!role) throw new AuthError('FORBIDDEN', 'El usuario no tiene un rol asignado.');
  return { user, role };
}

export function assertPermission(data: DatabaseSchema, actorId: string, permission: Permission): { user: User; role: Role } {
  const actor = getActor(data, actorId);
  if (!actor.role.permissions.includes(permission)) {
    const label = getPermissionInfo(permission)?.label ?? permission;
    throw new AuthError('FORBIDDEN', `No tienes el privilegio "${label}".`);
  }
  return actor;
}
