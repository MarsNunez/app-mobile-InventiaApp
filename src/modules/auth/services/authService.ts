import { Platform } from 'react-native';
import * as Device from 'expo-device';

import { DEFAULT_PREFERENCES } from '@/core/data/seed';
import { findUser, findUserByIdentifier, isLocked, nowIso, pushAudit, toSafeUser } from '@/core/data/helpers';
import type { DatabaseSchema, LoginMethod, RoleId, SafeUser, Session, User } from '@/core/models';
import {
  generateId,
  generateNumericCode,
  generateSalt,
  generateToken,
  hashSecret,
  sha256,
  verifySecret,
} from '@/core/security/crypto';
import { SELF_REGISTER_ROLES } from '@/core/security/roles';
import { db } from '@/core/storage/database';
import { SECURE_KEYS, secureStorage } from '@/core/storage/secureStorage';
import { minutesUntil } from '@/core/utils/format';
import * as v from '@/core/utils/validators';

import { AuthError } from './authErrors';
import { PASSWORD_HISTORY_SIZE, passwordError } from './passwordPolicy';

/** Reglas de seguridad del módulo de autenticación. */
export const AUTH_RULES = {
  MAX_FAILED_ATTEMPTS: 5,
  LOCK_MINUTES: 15,
  SESSION_HOURS: 8,
  RECOVERY_CODE_MINUTES: 10,
  RECOVERY_MAX_ATTEMPTS: 3,
  MAX_SESSIONS_STORED: 100,
} as const;

export interface AuthResult {
  user: SafeUser;
  session: Session;
}

function deviceName(): string {
  if (Platform.OS === 'web') return 'Navegador web';
  return [Device.manufacturer, Device.modelName].filter(Boolean).join(' ') || `Dispositivo ${Platform.OS}`;
}

function hoursFromNow(hours: number): string {
  return new Date(Date.now() + hours * 3600_000).toISOString();
}

/** Las respuestas de seguridad no distinguen mayúsculas, espacios externos ni tildes. */
export function normalizeAnswer(answer: string): string {
  return answer.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Valida estado/bloqueo y abre una sesión dentro de la transacción. */
async function openSession(draft: DatabaseSchema, user: User, method: LoginMethod): Promise<{ session: Session; token: string }> {
  const token = generateToken();
  const now = nowIso();
  const session: Session = {
    id: generateId().slice(0, 8).toUpperCase(),
    tokenHash: await sha256(token),
    userId: user.id,
    method,
    device: deviceName(),
    createdAt: now,
    expiresAt: hoursFromNow(AUTH_RULES.SESSION_HOURS),
    lastActivityAt: now,
    revokedAt: null,
    revokeReason: null,
  };
  draft.sessions.unshift(session);
  if (draft.sessions.length > AUTH_RULES.MAX_SESSIONS_STORED) draft.sessions.length = AUTH_RULES.MAX_SESSIONS_STORED;

  user.failedAttempts = 0;
  user.lockedUntil = null;
  user.lastLoginAt = now;
  pushAudit(draft, {
    category: 'AUTH',
    action: 'LOGIN_SUCCESS',
    actor: user,
    targetId: user.id,
    message: method === 'biometric' ? 'Inicio de sesión con biometría.' : 'Inicio de sesión con usuario y contraseña.',
  });
  return { session, token };
}

function assertCanLogin(user: User) {
  if (user.status === 'PENDING') {
    throw new AuthError('ACCOUNT_PENDING', 'Tu cuenta está pendiente de aprobación por un administrador.');
  }
  if (user.status === 'INACTIVE') {
    throw new AuthError('ACCOUNT_INACTIVE', 'Tu cuenta está desactivada. Comunícate con el administrador del sistema.');
  }
}

function assertNotLocked(user: User) {
  if (isLocked(user)) {
    const minutes = minutesUntil(user.lockedUntil!);
    throw new AuthError(
      'ACCOUNT_LOCKED',
      `Cuenta bloqueada por intentos fallidos. Inténtalo en ${minutes} min o restablece tu contraseña.`,
      { minutes },
    );
  }
}

async function persistToken(token: string) {
  await secureStorage.set(SECURE_KEYS.SESSION_TOKEN, token);
}

export const authService = {
  /** Login con usuario (o correo) y contraseña. */
  async login(identifier: string, password: string): Promise<AuthResult> {
    if (!identifier.trim() || !password) {
      throw new AuthError('VALIDATION', 'Ingresa tu usuario y contraseña.');
    }

    const outcome = await db.write(async (draft) => {
      const user = findUserByIdentifier(draft, identifier);
      if (!user) {
        pushAudit(draft, {
          category: 'AUTH',
          action: 'LOGIN_FAILED',
          message: `Intento de acceso con usuario inexistente "${identifier.trim()}".`,
        });
        return { error: new AuthError('INVALID_CREDENTIALS', 'Usuario o contraseña incorrectos.') };
      }

      try {
        assertNotLocked(user);
      } catch (e) {
        return { error: e as AuthError };
      }

      const ok = await verifySecret(password, user.salt, user.passwordHash);
      if (!ok) {
        user.failedAttempts += 1;
        const remaining = AUTH_RULES.MAX_FAILED_ATTEMPTS - user.failedAttempts;
        if (remaining <= 0) {
          user.lockedUntil = new Date(Date.now() + AUTH_RULES.LOCK_MINUTES * 60_000).toISOString();
          pushAudit(draft, {
            category: 'AUTH',
            action: 'LOGIN_BLOCKED',
            actor: user,
            targetId: user.id,
            message: `Cuenta bloqueada ${AUTH_RULES.LOCK_MINUTES} min tras ${AUTH_RULES.MAX_FAILED_ATTEMPTS} intentos fallidos.`,
          });
          return {
            error: new AuthError(
              'ACCOUNT_LOCKED',
              `Superaste el máximo de intentos. Tu cuenta quedó bloqueada por ${AUTH_RULES.LOCK_MINUTES} minutos.`,
              { minutes: AUTH_RULES.LOCK_MINUTES },
            ),
          };
        }
        pushAudit(draft, {
          category: 'AUTH',
          action: 'LOGIN_FAILED',
          actor: user,
          targetId: user.id,
          message: `Contraseña incorrecta (intento ${user.failedAttempts} de ${AUTH_RULES.MAX_FAILED_ATTEMPTS}).`,
        });
        return {
          error: new AuthError(
            'INVALID_CREDENTIALS',
            remaining <= 2
              ? `Usuario o contraseña incorrectos. Te quedan ${remaining} intento(s) antes del bloqueo.`
              : 'Usuario o contraseña incorrectos.',
            { remaining },
          ),
        };
      }

      // El estado de la cuenta se revela solo cuando la contraseña es correcta.
      try {
        assertCanLogin(user);
      } catch (e) {
        return { error: e as AuthError };
      }

      const { session, token } = await openSession(draft, user, 'password');
      return { session, token, user: toSafeUser(user) };
    });

    if ('error' in outcome) throw outcome.error;
    await persistToken(outcome.token);
    return { user: outcome.user, session: outcome.session };
  },

  /** Login con la llave biométrica guardada en el dispositivo (ver biometricService). */
  async loginWithBiometricKey(userId: string, key: string): Promise<AuthResult> {
    const outcome = await db.write(async (draft) => {
      const user = findUser(draft, userId);
      if (!user || !user.biometricKeyHash) {
        return { error: new AuthError('BIOMETRIC_INVALID', 'La biometría ya no está vinculada a esta cuenta. Ingresa con tu contraseña.') };
      }
      const keyHash = await sha256(key);
      if (keyHash !== user.biometricKeyHash) {
        return { error: new AuthError('BIOMETRIC_INVALID', 'La credencial biométrica no es válida. Ingresa con tu contraseña.') };
      }
      try {
        assertNotLocked(user);
        assertCanLogin(user);
      } catch (e) {
        return { error: e as AuthError };
      }
      const { session, token } = await openSession(draft, user, 'biometric');
      return { session, token, user: toSafeUser(user) };
    });

    if ('error' in outcome) throw outcome.error;
    await persistToken(outcome.token);
    return { user: outcome.user, session: outcome.session };
  },

  /** Recupera la sesión guardada al abrir la app. Devuelve null si no hay o ya no es válida. */
  async restoreSession(): Promise<AuthResult | null> {
    const token = await secureStorage.get(SECURE_KEYS.SESSION_TOKEN);
    if (!token) return null;
    const tokenHash = await sha256(token);
    const data = await db.get();
    const session = data.sessions.find((s) => s.tokenHash === tokenHash);
    const user = session ? findUser(data, session.userId) : undefined;
    const valid =
      session &&
      user &&
      !session.revokedAt &&
      new Date(session.expiresAt).getTime() > Date.now() &&
      user.status === 'ACTIVE';

    if (!valid) {
      await secureStorage.remove(SECURE_KEYS.SESSION_TOKEN);
      if (session && !session.revokedAt) {
        await db.write((draft) => {
          const s = draft.sessions.find((x) => x.id === session.id);
          if (s) {
            s.revokedAt = nowIso();
            s.revokeReason = 'Sesión expirada';
          }
        });
      }
      return null;
    }
    return { user: toSafeUser(user), session };
  },

  /** Valida en caliente una sesión activa (llamado periódicamente por el AuthProvider). */
  checkSession(data: DatabaseSchema, sessionId: string): { ok: true } | { ok: false; reason: string } {
    const session = data.sessions.find((s) => s.id === sessionId);
    if (!session) return { ok: false, reason: 'La sesión ya no existe.' };
    if (session.revokedAt) return { ok: false, reason: session.revokeReason ?? 'La sesión fue cerrada.' };
    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      return { ok: false, reason: 'Tu sesión expiró. Vuelve a iniciar sesión.' };
    }
    const user = findUser(data, session.userId);
    if (!user || user.status !== 'ACTIVE') return { ok: false, reason: 'Tu cuenta fue desactivada por un administrador.' };
    return { ok: true };
  },

  async touchSession(sessionId: string): Promise<void> {
    await db.write((draft) => {
      const s = draft.sessions.find((x) => x.id === sessionId);
      if (s) s.lastActivityAt = nowIso();
    });
  },

  async logout(sessionId: string | null, reason = 'Cierre de sesión manual', expired = false): Promise<void> {
    const alreadyClosed = !!db.peek()?.sessions.find((s) => s.id === sessionId)?.revokedAt;
    if (sessionId && !alreadyClosed) {
      await db.write((draft) => {
        const s = draft.sessions.find((x) => x.id === sessionId);
        if (!s || s.revokedAt) return;
        s.revokedAt = nowIso();
        s.revokeReason = reason;
        const user = findUser(draft, s.userId);
        pushAudit(draft, {
          category: 'AUTH',
          action: expired ? 'SESSION_EXPIRED' : 'LOGOUT',
          actor: user,
          targetId: s.userId,
          message: reason,
        });
      });
    }
    await secureStorage.remove(SECURE_KEYS.SESSION_TOKEN);
  },

  /** Cierra todas las sesiones de un usuario excepto (opcionalmente) la actual. */
  async revokeAllSessions(userId: string, actor: Pick<User, 'id' | 'fullName'>, exceptSessionId?: string): Promise<number> {
    return db.write((draft) => {
      let count = 0;
      for (const s of draft.sessions) {
        if (s.userId === userId && !s.revokedAt && s.id !== exceptSessionId) {
          s.revokedAt = nowIso();
          s.revokeReason = 'Sesiones cerradas remotamente';
          count++;
        }
      }
      pushAudit(draft, {
        category: 'AUTH',
        action: 'SESSIONS_REVOKED',
        actor,
        targetId: userId,
        message: `Se cerraron ${count} sesión(es) activa(s).`,
      });
      return count;
    });
  },

  /** Auto-registro desde la pantalla pública: la cuenta queda pendiente de aprobación. */
  async register(input: RegisterInput): Promise<SafeUser> {
    const errors = validateRegister(input);
    const firstError = Object.values(errors)[0];
    if (firstError) throw new AuthError('VALIDATION', firstError);
    if (!SELF_REGISTER_ROLES.includes(input.roleId)) {
      throw new AuthError('FORBIDDEN', 'El rol seleccionado solo puede asignarlo un administrador.');
    }

    return db.write(async (draft) => {
      assertUnique(draft, input.username, input.email);
      const user = await buildUser(input, { status: 'PENDING', createdBy: null, mustChangePassword: false });
      draft.users.push(user);
      pushAudit(draft, {
        category: 'USERS',
        action: 'USER_REGISTERED',
        actor: user,
        targetId: user.id,
        message: `Solicitud de acceso como ${input.roleId} (pendiente de aprobación).`,
      });
      return toSafeUser(user);
    });
  },

  /** Actualización de contraseña por el propio usuario (requiere la contraseña actual). */
  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    await db.write(async (draft) => {
      const user = findUser(draft, userId);
      if (!user) throw new AuthError('USER_NOT_FOUND', 'Usuario no encontrado.');
      if (!(await verifySecret(currentPassword, user.salt, user.passwordHash))) {
        throw new AuthError('WRONG_CURRENT_PASSWORD', 'La contraseña actual no es correcta.');
      }
      await applyNewPassword(user, newPassword);
      pushAudit(draft, {
        category: 'AUTH',
        action: 'PASSWORD_CHANGED',
        actor: user,
        targetId: user.id,
        message: 'El usuario actualizó su contraseña.',
      });
    });
  },

  /* ---------------- Recuperación de contraseña ---------------- */

  async findAccount(identifier: string): Promise<{ userId: string; email: string; fullName: string; securityQuestion: string }> {
    const data = await db.get();
    const user = findUserByIdentifier(data, identifier);
    if (!user) throw new AuthError('USER_NOT_FOUND', 'No encontramos una cuenta con ese usuario o correo.');
    if (user.status === 'PENDING') {
      throw new AuthError('ACCOUNT_PENDING', 'La cuenta aún no ha sido aprobada; no es posible recuperarla.');
    }
    if (user.status === 'INACTIVE') {
      throw new AuthError('ACCOUNT_INACTIVE', 'La cuenta está desactivada. Comunícate con el administrador.');
    }
    return { userId: user.id, email: user.email, fullName: user.fullName, securityQuestion: user.securityQuestion };
  },

  /**
   * Genera un código de verificación de 6 dígitos.
   * Sin backend no hay envío de correo real: el código se devuelve para mostrarlo
   * en una "bandeja simulada". Al migrar a la nube, el servidor lo enviará por email.
   */
  async requestRecoveryCode(userId: string): Promise<{ code: string; expiresAt: string }> {
    const code = generateNumericCode(6);
    const expiresAt = new Date(Date.now() + AUTH_RULES.RECOVERY_CODE_MINUTES * 60_000).toISOString();
    await db.write(async (draft) => {
      const user = findUser(draft, userId);
      if (!user) throw new AuthError('USER_NOT_FOUND', 'Usuario no encontrado.');
      draft.recoveryRequests = draft.recoveryRequests.filter((r) => r.userId !== userId);
      draft.recoveryRequests.push({
        userId,
        codeHash: await hashSecret(code, user.salt),
        expiresAt,
        attempts: 0,
        resetTokenHash: null,
        createdAt: nowIso(),
      });
      pushAudit(draft, {
        category: 'AUTH',
        action: 'PASSWORD_RECOVERY_REQUESTED',
        actor: user,
        targetId: user.id,
        message: 'Se solicitó un código de recuperación de contraseña.',
      });
    });
    return { code, expiresAt };
  },

  /** Verifica el código y entrega un token de un solo uso para fijar la nueva contraseña. */
  async verifyRecoveryCode(userId: string, code: string): Promise<string> {
    const outcome = await db.write(async (draft) => {
      const user = findUser(draft, userId);
      const request = draft.recoveryRequests.find((r) => r.userId === userId);
      if (!user || !request) {
        return { error: new AuthError('RECOVERY_EXPIRED', 'Solicita un nuevo código de verificación.') };
      }
      if (new Date(request.expiresAt).getTime() < Date.now()) {
        draft.recoveryRequests = draft.recoveryRequests.filter((r) => r !== request);
        return { error: new AuthError('RECOVERY_EXPIRED', 'El código expiró. Solicita uno nuevo.') };
      }
      if (request.attempts >= AUTH_RULES.RECOVERY_MAX_ATTEMPTS) {
        return { error: new AuthError('RECOVERY_TOO_MANY_ATTEMPTS', 'Demasiados intentos. Solicita un nuevo código.') };
      }
      if (!(await verifySecret(code.trim(), user.salt, request.codeHash))) {
        request.attempts += 1;
        const left = AUTH_RULES.RECOVERY_MAX_ATTEMPTS - request.attempts;
        return {
          error: new AuthError(
            left > 0 ? 'RECOVERY_INVALID_CODE' : 'RECOVERY_TOO_MANY_ATTEMPTS',
            left > 0 ? `Código incorrecto. Te quedan ${left} intento(s).` : 'Demasiados intentos. Solicita un nuevo código.',
          ),
        };
      }
      const resetToken = generateToken();
      request.resetTokenHash = await sha256(resetToken);
      return { resetToken };
    });
    if ('error' in outcome) throw outcome.error;
    return outcome.resetToken;
  },

  /** Alternativa sin correo: verificar identidad con la pregunta de seguridad. */
  async verifySecurityAnswer(userId: string, answer: string): Promise<string> {
    const outcome = await db.write(async (draft) => {
      const user = findUser(draft, userId);
      if (!user) return { error: new AuthError('USER_NOT_FOUND', 'Usuario no encontrado.') };
      let request = draft.recoveryRequests.find((r) => r.userId === userId);
      if (request && request.attempts >= AUTH_RULES.RECOVERY_MAX_ATTEMPTS && new Date(request.expiresAt).getTime() > Date.now()) {
        return { error: new AuthError('RECOVERY_TOO_MANY_ATTEMPTS', 'Demasiados intentos. Espera unos minutos o usa el código por correo.') };
      }
      if (!request || new Date(request.expiresAt).getTime() < Date.now()) {
        draft.recoveryRequests = draft.recoveryRequests.filter((r) => r.userId !== userId);
        request = {
          userId,
          codeHash: '',
          expiresAt: new Date(Date.now() + AUTH_RULES.RECOVERY_CODE_MINUTES * 60_000).toISOString(),
          attempts: 0,
          resetTokenHash: null,
          createdAt: nowIso(),
        };
        draft.recoveryRequests.push(request);
      }
      if (!(await verifySecret(normalizeAnswer(answer), user.salt, user.securityAnswerHash))) {
        request.attempts += 1;
        const left = AUTH_RULES.RECOVERY_MAX_ATTEMPTS - request.attempts;
        return {
          error: new AuthError(
            'WRONG_SECURITY_ANSWER',
            left > 0 ? `Respuesta incorrecta. Te quedan ${left} intento(s).` : 'Demasiados intentos. Usa el código por correo.',
          ),
        };
      }
      const resetToken = generateToken();
      request.resetTokenHash = await sha256(resetToken);
      return { resetToken };
    });
    if ('error' in outcome) throw outcome.error;
    return outcome.resetToken;
  },

  /** Fija la nueva contraseña, desbloquea la cuenta y cierra las sesiones abiertas. */
  async resetPassword(userId: string, resetToken: string, newPassword: string): Promise<void> {
    await db.write(async (draft) => {
      const user = findUser(draft, userId);
      const request = draft.recoveryRequests.find((r) => r.userId === userId);
      if (!user || !request?.resetTokenHash || (await sha256(resetToken)) !== request.resetTokenHash) {
        throw new AuthError('RECOVERY_EXPIRED', 'La solicitud de recuperación no es válida. Empieza nuevamente.');
      }
      if (new Date(request.expiresAt).getTime() < Date.now()) {
        throw new AuthError('RECOVERY_EXPIRED', 'La solicitud expiró. Empieza nuevamente.');
      }
      await applyNewPassword(user, newPassword);
      user.failedAttempts = 0;
      user.lockedUntil = null;
      draft.recoveryRequests = draft.recoveryRequests.filter((r) => r.userId !== userId);
      for (const s of draft.sessions) {
        if (s.userId === userId && !s.revokedAt) {
          s.revokedAt = nowIso();
          s.revokeReason = 'Contraseña restablecida';
        }
      }
      pushAudit(draft, {
        category: 'AUTH',
        action: 'PASSWORD_RECOVERED',
        actor: user,
        targetId: user.id,
        message: 'Acceso restaurado mediante recuperación de contraseña.',
      });
    });
  },
};

/* ---------------- Utilidades compartidas con la gestión de usuarios ---------------- */

export interface RegisterInput {
  fullName: string;
  username: string;
  email: string;
  phone: string;
  position: string;
  area: string;
  roleId: RoleId;
  password: string;
  securityQuestion: string;
  securityAnswer: string;
  warehouseId?: string | null;
}

export function validateRegister(input: RegisterInput): Partial<Record<keyof RegisterInput, string>> {
  const errors = v.validateForm(
    { ...input, warehouseId: input.warehouseId ?? '' } as unknown as Record<string, string>,
    {
      fullName: v.compose(v.required('El nombre completo'), v.minLength(5, 'El nombre')),
      username: v.compose(v.required('El usuario'), v.username),
      email: v.compose(v.required('El correo'), v.email),
      phone: v.phone,
      securityQuestion: v.required('La pregunta de seguridad'),
      securityAnswer: v.compose(v.required('La respuesta'), v.minLength(3, 'La respuesta')),
    },
  ) as Partial<Record<keyof RegisterInput, string>>;
  const pwError = passwordError(input.password, { username: input.username });
  if (pwError) errors.password = pwError;
  return errors;
}

export function assertUnique(data: DatabaseSchema, username: string, email: string, exceptUserId?: string) {
  const uname = username.trim().toLowerCase();
  const mail = email.trim().toLowerCase();
  if (data.users.some((u) => u.id !== exceptUserId && u.username.toLowerCase() === uname)) {
    throw new AuthError('USERNAME_TAKEN', 'El nombre de usuario ya está registrado.');
  }
  if (data.users.some((u) => u.id !== exceptUserId && u.email.toLowerCase() === mail)) {
    throw new AuthError('EMAIL_TAKEN', 'El correo electrónico ya está registrado.');
  }
}

export async function buildUser(
  input: RegisterInput,
  opts: { status: User['status']; createdBy: string | null; mustChangePassword: boolean },
): Promise<User> {
  const salt = generateSalt();
  const passwordHash = await hashSecret(input.password, salt);
  const now = nowIso();
  return {
    id: generateId(),
    username: input.username.trim().toLowerCase(),
    email: input.email.trim().toLowerCase(),
    fullName: input.fullName.trim(),
    phone: input.phone.trim(),
    position: input.position.trim(),
    area: input.area.trim(),
    warehouseId: input.warehouseId ?? null,
    roleId: input.roleId,
    status: opts.status,
    avatarUri: null,
    passwordHash,
    salt,
    passwordHistory: [passwordHash],
    passwordUpdatedAt: now,
    mustChangePassword: opts.mustChangePassword,
    securityQuestion: input.securityQuestion,
    securityAnswerHash: await hashSecret(normalizeAnswer(input.securityAnswer), salt),
    failedAttempts: 0,
    lockedUntil: null,
    biometricKeyHash: null,
    preferences: { ...DEFAULT_PREFERENCES },
    createdAt: now,
    updatedAt: now,
    createdBy: opts.createdBy,
    approvedBy: null,
    lastLoginAt: null,
  };
}

/** Aplica política + historial y guarda la nueva contraseña en el usuario (mutación). */
export async function applyNewPassword(user: User, newPassword: string, opts: { mustChange?: boolean; skipHistory?: boolean } = {}) {
  const policyError = passwordError(newPassword, { username: user.username });
  if (policyError) throw new AuthError('WEAK_PASSWORD', policyError);
  const newHash = await hashSecret(newPassword, user.salt);
  if (!opts.skipHistory && user.passwordHistory.includes(newHash)) {
    throw new AuthError('PASSWORD_REUSED', `No puedes reutilizar ninguna de tus últimas ${PASSWORD_HISTORY_SIZE} contraseñas.`);
  }
  user.passwordHash = newHash;
  user.passwordHistory = [newHash, ...user.passwordHistory].slice(0, PASSWORD_HISTORY_SIZE);
  user.passwordUpdatedAt = nowIso();
  user.mustChangePassword = opts.mustChange ?? false;
  user.updatedAt = nowIso();
}
