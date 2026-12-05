/**
 * Política de contraseñas de Inventia.
 * Se aplica en el registro, cambio, restablecimiento y creación de usuarios.
 */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_HISTORY_SIZE = 3;

export interface PasswordRuleResult {
  id: string;
  label: string;
  ok: boolean;
}

export interface PasswordEvaluation {
  rules: PasswordRuleResult[];
  valid: boolean;
  /** 0 (muy débil) a 4 (muy fuerte). */
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
}

const STRENGTH_LABELS = ['Muy débil', 'Débil', 'Aceptable', 'Fuerte', 'Muy fuerte'];

export function evaluatePassword(password: string, context: { username?: string } = {}): PasswordEvaluation {
  const username = context.username?.trim().toLowerCase();
  const rules: PasswordRuleResult[] = [
    { id: 'length', label: `Mínimo ${PASSWORD_MIN_LENGTH} caracteres`, ok: password.length >= PASSWORD_MIN_LENGTH },
    { id: 'upper', label: 'Una letra mayúscula', ok: /[A-ZÁÉÍÓÚÑ]/.test(password) },
    { id: 'lower', label: 'Una letra minúscula', ok: /[a-záéíóúñ]/.test(password) },
    { id: 'digit', label: 'Un número', ok: /\d/.test(password) },
    { id: 'symbol', label: 'Un símbolo (*, #, $, @…)', ok: /[^A-Za-z0-9ÁÉÍÓÚÑáéíóúñ\s]/.test(password) },
    { id: 'spaces', label: 'Sin espacios', ok: password.length > 0 && !/\s/.test(password) },
  ];
  if (username && username.length >= 3) {
    rules.push({
      id: 'username',
      label: 'No contiene el nombre de usuario',
      ok: password.length > 0 && !password.toLowerCase().includes(username),
    });
  }

  const valid = rules.every((r) => r.ok);
  const passed = rules.filter((r) => r.ok).length;
  let score = Math.floor((passed / rules.length) * 3);
  if (valid && password.length >= 12) score = 4;
  else if (valid) score = 3;
  if (password.length === 0) score = 0;

  return { rules, valid, score: score as PasswordEvaluation['score'], label: STRENGTH_LABELS[score] };
}

export function passwordError(password: string, context: { username?: string } = {}): string | null {
  const evaluation = evaluatePassword(password, context);
  if (evaluation.valid) return null;
  const firstFailed = evaluation.rules.find((r) => !r.ok);
  return `La contraseña no cumple la política: ${firstFailed?.label.toLowerCase()}.`;
}
