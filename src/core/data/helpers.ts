import type { AuditAction, AuditCategory, AuditEntry, DatabaseSchema, SafeUser, User } from '../models';
import { generateId } from '../security/crypto';

const MAX_AUDIT_ENTRIES = 500;

export function nowIso(): string {
  return new Date().toISOString();
}

export function toSafeUser(user: User): SafeUser {
  const {
    passwordHash: _ph,
    salt: _s,
    passwordHistory: _h,
    securityAnswerHash: _a,
    biometricKeyHash: _b,
    ...safe
  } = user;
  return safe;
}

export function findUser(data: DatabaseSchema, userId: string): User | undefined {
  return data.users.find((u) => u.id === userId);
}

export function findUserByIdentifier(data: DatabaseSchema, identifier: string): User | undefined {
  const value = identifier.trim().toLowerCase();
  if (!value) return undefined;
  return data.users.find((u) => u.username.toLowerCase() === value || u.email.toLowerCase() === value);
}

export function isLocked(user: Pick<User, 'lockedUntil'>, at = Date.now()): boolean {
  return !!user.lockedUntil && new Date(user.lockedUntil).getTime() > at;
}

/** Registra un evento en la bitácora dentro de una transacción de escritura. */
export function pushAudit(
  draft: DatabaseSchema,
  entry: {
    category: AuditCategory;
    action: AuditAction;
    message: string;
    actor?: Pick<User, 'id' | 'fullName'> | null;
    targetId?: string | null;
  },
): void {
  const record: AuditEntry = {
    id: generateId(),
    at: nowIso(),
    category: entry.category,
    action: entry.action,
    actorId: entry.actor?.id ?? null,
    actorName: entry.actor?.fullName ?? 'Sistema',
    targetId: entry.targetId ?? null,
    message: entry.message,
  };
  draft.audit.unshift(record);
  if (draft.audit.length > MAX_AUDIT_ENTRIES) draft.audit.length = MAX_AUDIT_ENTRIES;
}
