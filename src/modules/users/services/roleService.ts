import { nowIso, pushAudit } from '@/core/data/helpers';
import type { RoleId } from '@/core/models';
import { assertPermission } from '@/core/security/authorization';
import { ALL_PERMISSIONS, getPermissionInfo, PERMISSIONS, type Permission } from '@/core/security/permissions';
import { DEFAULT_ROLES } from '@/core/security/roles';
import { db } from '@/core/storage/database';
import { AuthError } from '@/modules/auth/services/authErrors';

export const roleService = {
  /** Otorga o revoca privilegios de un rol (matriz de permisos). */
  async updatePermissions(actorId: string, roleId: RoleId, permissions: Permission[]): Promise<void> {
    await db.write((draft) => {
      const { user: actor, role: actorRole } = assertPermission(draft, actorId, PERMISSIONS.ROLES_MANAGE);
      const role = draft.roles.find((r) => r.id === roleId);
      if (!role) throw new AuthError('VALIDATION', 'Rol no encontrado.');
      if (role.locked) throw new AuthError('FORBIDDEN', `El rol ${role.name} es del sistema y conserva todos los privilegios.`);
      if (role.level >= actorRole.level && actorRole.id !== 'ADMIN') {
        throw new AuthError('FORBIDDEN', 'Solo puedes modificar roles de nivel inferior al tuyo.');
      }
      const clean = ALL_PERMISSIONS.filter((p) => permissions.includes(p));
      const added = clean.filter((p) => !role.permissions.includes(p));
      const removed = role.permissions.filter((p) => !clean.includes(p));
      if (added.length === 0 && removed.length === 0) return;

      role.permissions = clean;
      role.updatedAt = nowIso();
      const describe = (list: Permission[]) => list.map((p) => getPermissionInfo(p)?.label ?? p).join(', ');
      pushAudit(draft, {
        category: 'ROLES',
        action: 'ROLE_PERMISSIONS_UPDATED',
        actor,
        targetId: role.id,
        message: [
          `Actualizó privilegios de ${role.name}.`,
          added.length ? `Otorgó: ${describe(added)}.` : '',
          removed.length ? `Revocó: ${describe(removed)}.` : '',
        ]
          .filter(Boolean)
          .join(' '),
      });
    });
  },

  async restoreDefaults(actorId: string, roleId: RoleId): Promise<void> {
    const defaults = DEFAULT_ROLES.find((r) => r.id === roleId);
    if (!defaults) throw new AuthError('VALIDATION', 'Rol no encontrado.');
    await roleService.updatePermissions(actorId, roleId, defaults.permissions);
  },
};
