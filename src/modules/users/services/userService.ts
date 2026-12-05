import { findUser, isLocked, nowIso, pushAudit, toSafeUser } from '@/core/data/helpers';
import type { DatabaseSchema, RoleId, SafeUser, User, UserStatus } from '@/core/models';
import { assertPermission } from '@/core/security/authorization';
import { generateTemporaryPassword } from '@/core/security/crypto';
import { PERMISSIONS } from '@/core/security/permissions';
import { db } from '@/core/storage/database';
import * as v from '@/core/utils/validators';
import { AuthError } from '@/modules/auth/services/authErrors';
import {
  applyNewPassword,
  assertUnique,
  buildUser,
  validateRegister,
  type RegisterInput,
} from '@/modules/auth/services/authService';

export const STATUS_LABELS: Record<UserStatus, string> = {
  ACTIVE: 'Activo',
  PENDING: 'Pendiente',
  INACTIVE: 'Inactivo',
};

export type UserFilter = 'ALL' | UserStatus | 'LOCKED';

export interface UserProfileInput {
  fullName: string;
  email: string;
  phone: string;
  position: string;
  area: string;
  warehouseId: string | null;
}

function roleOf(data: DatabaseSchema, roleId: RoleId) {
  const role = data.roles.find((r) => r.id === roleId);
  if (!role) throw new AuthError('VALIDATION', 'El rol seleccionado no existe.');
  return role;
}

function activeAdmins(data: DatabaseSchema, exceptId?: string) {
  return data.users.filter((u) => u.roleId === 'ADMIN' && u.status === 'ACTIVE' && u.id !== exceptId);
}

/** Un actor solo puede asignar roles de nivel menor o igual al suyo. */
function assertCanAssignRole(data: DatabaseSchema, actor: User, roleId: RoleId) {
  const actorRole = roleOf(data, actor.roleId);
  const target = roleOf(data, roleId);
  if (target.level > actorRole.level) {
    throw new AuthError('FORBIDDEN', `No puedes asignar el rol ${target.name} porque es superior al tuyo.`);
  }
}

function getTarget(data: DatabaseSchema, userId: string): User {
  const user = findUser(data, userId);
  if (!user) throw new AuthError('USER_NOT_FOUND', 'Usuario no encontrado.');
  return user;
}

function revokeUserSessions(data: DatabaseSchema, userId: string, reason: string) {
  for (const s of data.sessions) {
    if (s.userId === userId && !s.revokedAt) {
      s.revokedAt = nowIso();
      s.revokeReason = reason;
    }
  }
}

export function validateProfile(input: UserProfileInput) {
  return v.validateForm(
    { ...input, warehouseId: input.warehouseId ?? '' },
    {
      fullName: v.compose(v.required('El nombre completo'), v.minLength(5, 'El nombre')),
      email: v.compose(v.required('El correo'), v.email),
      phone: v.phone,
      position: v.required('El cargo'),
    },
  );
}

export function matchesUserFilter(user: SafeUser, filter: UserFilter): boolean {
  if (filter === 'ALL') return true;
  if (filter === 'LOCKED') return isLocked(user);
  return user.status === filter;
}

export const userService = {
  /** Registro de usuario por un administrador (cualquier rol permitido por su nivel). */
  async create(
    actorId: string,
    input: RegisterInput,
    opts: { mustChangePassword: boolean },
  ): Promise<SafeUser> {
    const errors = validateRegister(input);
    const first = Object.values(errors)[0];
    if (first) throw new AuthError('VALIDATION', first);

    return db.write(async (draft) => {
      const { user: actor } = assertPermission(draft, actorId, PERMISSIONS.USERS_CREATE);
      assertCanAssignRole(draft, actor, input.roleId);
      assertUnique(draft, input.username, input.email);
      const user = await buildUser(input, { status: 'ACTIVE', createdBy: actor.id, mustChangePassword: opts.mustChangePassword });
      user.approvedBy = actor.id;
      draft.users.push(user);
      pushAudit(draft, {
        category: 'USERS',
        action: 'USER_CREATED',
        actor,
        targetId: user.id,
        message: `Creó al usuario ${user.username} con rol ${roleOf(draft, user.roleId).name}.`,
      });
      return toSafeUser(user);
    });
  },

  async updateProfile(actorId: string, userId: string, input: UserProfileInput): Promise<void> {
    const errors = validateProfile(input);
    const first = Object.values(errors)[0];
    if (first) throw new AuthError('VALIDATION', first);

    await db.write((draft) => {
      const isSelf = actorId === userId;
      const actor = isSelf
        ? getTarget(draft, actorId)
        : assertPermission(draft, actorId, PERMISSIONS.USERS_EDIT).user;
      const target = getTarget(draft, userId);
      assertUnique(draft, target.username, input.email, target.id);
      Object.assign(target, {
        fullName: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim(),
        position: input.position.trim(),
        area: input.area.trim(),
        warehouseId: input.warehouseId,
        updatedAt: nowIso(),
      });
      pushAudit(draft, {
        category: isSelf ? 'PROFILE' : 'USERS',
        action: isSelf ? 'PROFILE_UPDATED' : 'USER_UPDATED',
        actor,
        targetId: target.id,
        message: isSelf ? 'Actualizó su información de perfil.' : `Actualizó los datos de ${target.username}.`,
      });
    });
  },

  async changeRole(actorId: string, userId: string, roleId: RoleId): Promise<void> {
    await db.write((draft) => {
      const { user: actor } = assertPermission(draft, actorId, PERMISSIONS.USERS_EDIT);
      if (actorId === userId) throw new AuthError('FORBIDDEN', 'No puedes cambiar tu propio rol.');
      const target = getTarget(draft, userId);
      assertCanAssignRole(draft, actor, roleId);
      assertCanAssignRole(draft, actor, target.roleId);
      if (target.roleId === 'ADMIN' && roleId !== 'ADMIN' && activeAdmins(draft, target.id).length === 0) {
        throw new AuthError('FORBIDDEN', 'Debe existir al menos un administrador activo.');
      }
      const from = roleOf(draft, target.roleId).name;
      target.roleId = roleId;
      target.updatedAt = nowIso();
      pushAudit(draft, {
        category: 'ROLES',
        action: 'USER_ROLE_CHANGED',
        actor,
        targetId: target.id,
        message: `Cambió el rol de ${target.username}: ${from} → ${roleOf(draft, roleId).name}.`,
      });
    });
  },

  /** Aprueba una solicitud de acceso (auto-registro) y opcionalmente ajusta el rol. */
  async approve(actorId: string, userId: string, roleId: RoleId): Promise<void> {
    await db.write((draft) => {
      const { user: actor } = assertPermission(draft, actorId, PERMISSIONS.USERS_STATUS);
      const target = getTarget(draft, userId);
      if (target.status !== 'PENDING') throw new AuthError('VALIDATION', 'La solicitud ya fue atendida.');
      assertCanAssignRole(draft, actor, roleId);
      target.status = 'ACTIVE';
      target.roleId = roleId;
      target.approvedBy = actor.id;
      target.updatedAt = nowIso();
      pushAudit(draft, {
        category: 'USERS',
        action: 'USER_APPROVED',
        actor,
        targetId: target.id,
        message: `Aprobó la solicitud de ${target.username} como ${roleOf(draft, roleId).name}.`,
      });
    });
  },

  async reject(actorId: string, userId: string): Promise<void> {
    await db.write((draft) => {
      const { user: actor } = assertPermission(draft, actorId, PERMISSIONS.USERS_STATUS);
      const target = getTarget(draft, userId);
      if (target.status !== 'PENDING') throw new AuthError('VALIDATION', 'La solicitud ya fue atendida.');
      target.status = 'INACTIVE';
      target.updatedAt = nowIso();
      pushAudit(draft, {
        category: 'USERS',
        action: 'USER_REJECTED',
        actor,
        targetId: target.id,
        message: `Rechazó la solicitud de acceso de ${target.username}.`,
      });
    });
  },

  async setActive(actorId: string, userId: string, active: boolean): Promise<void> {
    await db.write((draft) => {
      const { user: actor } = assertPermission(draft, actorId, PERMISSIONS.USERS_STATUS);
      if (actorId === userId) throw new AuthError('FORBIDDEN', 'No puedes desactivar tu propia cuenta.');
      const target = getTarget(draft, userId);
      assertCanAssignRole(draft, actor, target.roleId);
      if (!active && target.roleId === 'ADMIN' && activeAdmins(draft, target.id).length === 0) {
        throw new AuthError('FORBIDDEN', 'Debe existir al menos un administrador activo.');
      }
      target.status = active ? 'ACTIVE' : 'INACTIVE';
      target.updatedAt = nowIso();
      if (!active) revokeUserSessions(draft, target.id, 'Cuenta desactivada por un administrador');
      pushAudit(draft, {
        category: 'USERS',
        action: active ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
        actor,
        targetId: target.id,
        message: `${active ? 'Activó' : 'Desactivó'} la cuenta de ${target.username}.`,
      });
    });
  },

  async unlock(actorId: string, userId: string): Promise<void> {
    await db.write((draft) => {
      const { user: actor } = assertPermission(draft, actorId, PERMISSIONS.USERS_STATUS);
      const target = getTarget(draft, userId);
      target.failedAttempts = 0;
      target.lockedUntil = null;
      target.updatedAt = nowIso();
      pushAudit(draft, {
        category: 'USERS',
        action: 'USER_UNLOCKED',
        actor,
        targetId: target.id,
        message: `Desbloqueó la cuenta de ${target.username}.`,
      });
    });
  },

  /**
   * Restablece la contraseña con una clave temporal (se muestra una sola vez al administrador).
   * El usuario deberá cambiarla en su próximo inicio de sesión.
   */
  async resetPassword(actorId: string, userId: string): Promise<string> {
    const temporary = generateTemporaryPassword();
    await db.write(async (draft) => {
      const { user: actor } = assertPermission(draft, actorId, PERMISSIONS.USERS_RESET_PASSWORD);
      if (actorId === userId) throw new AuthError('FORBIDDEN', 'Usa "Cambiar contraseña" en tu perfil.');
      const target = getTarget(draft, userId);
      assertCanAssignRole(draft, actor, target.roleId);
      await applyNewPassword(target, temporary, { mustChange: true, skipHistory: true });
      target.failedAttempts = 0;
      target.lockedUntil = null;
      target.biometricKeyHash = null;
      revokeUserSessions(draft, target.id, 'Contraseña restablecida por un administrador');
      pushAudit(draft, {
        category: 'USERS',
        action: 'PASSWORD_RESET_BY_ADMIN',
        actor,
        targetId: target.id,
        message: `Restableció la contraseña de ${target.username} (clave temporal).`,
      });
    });
    return temporary;
  },
};
