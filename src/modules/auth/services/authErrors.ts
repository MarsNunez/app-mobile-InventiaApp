export type AuthErrorCode =
  | 'INVALID_CREDENTIALS'
  | 'ACCOUNT_LOCKED'
  | 'ACCOUNT_PENDING'
  | 'ACCOUNT_INACTIVE'
  | 'SESSION_EXPIRED'
  | 'BIOMETRIC_UNAVAILABLE'
  | 'BIOMETRIC_CANCELLED'
  | 'BIOMETRIC_INVALID'
  | 'USERNAME_TAKEN'
  | 'EMAIL_TAKEN'
  | 'WEAK_PASSWORD'
  | 'PASSWORD_REUSED'
  | 'WRONG_CURRENT_PASSWORD'
  | 'USER_NOT_FOUND'
  | 'RECOVERY_INVALID_CODE'
  | 'RECOVERY_EXPIRED'
  | 'RECOVERY_TOO_MANY_ATTEMPTS'
  | 'WRONG_SECURITY_ANSWER'
  | 'FORBIDDEN'
  | 'VALIDATION';

export class AuthError extends Error {
  readonly code: AuthErrorCode;
  readonly meta: Record<string, unknown>;

  constructor(code: AuthErrorCode, message: string, meta: Record<string, unknown> = {}) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
    this.meta = meta;
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'Ocurrió un error inesperado. Inténtalo nuevamente.';
}
