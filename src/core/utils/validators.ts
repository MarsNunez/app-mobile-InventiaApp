/**
 * Validaciones de formularios. Cada función devuelve un mensaje de error o null.
 */
export type Validator = (value: string) => string | null;

export const required =
  (label = 'Este campo'): Validator =>
  (v) =>
    v.trim().length === 0 ? `${label} es obligatorio.` : null;

export const email: Validator = (v) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? null : 'Ingresa un correo electrónico válido.';

export const username: Validator = (v) => {
  const value = v.trim();
  if (value.length < 4) return 'El usuario debe tener al menos 4 caracteres.';
  if (value.length > 24) return 'El usuario no puede superar 24 caracteres.';
  if (!/^[a-z0-9._]+$/.test(value)) return 'Usa solo minúsculas, números, punto o guion bajo.';
  return null;
};

export const phone: Validator = (v) =>
  v.trim() === '' || /^[0-9 +()-]{6,20}$/.test(v.trim()) ? null : 'Ingresa un teléfono válido.';

export const minLength =
  (n: number, label = 'Este campo'): Validator =>
  (v) =>
    v.trim().length < n ? `${label} debe tener al menos ${n} caracteres.` : null;

export const positiveNumber =
  (label = 'El valor', { allowZero = false } = {}): Validator =>
  (v) => {
    const n = Number(v.replace(',', '.'));
    if (v.trim() === '' || Number.isNaN(n)) return `${label} debe ser un número.`;
    if (allowZero ? n < 0 : n <= 0) return `${label} debe ser ${allowZero ? 'mayor o igual a 0' : 'mayor a 0'}.`;
    return null;
  };

export const integer =
  (label = 'El valor', { allowZero = true } = {}): Validator =>
  (v) => {
    if (!/^\d+$/.test(v.trim())) return `${label} debe ser un número entero.`;
    const n = Number(v);
    if (!allowZero && n === 0) return `${label} debe ser mayor a 0.`;
    return null;
  };

export function compose(...validators: Validator[]): Validator {
  return (v) => {
    for (const validate of validators) {
      const err = validate(v);
      if (err) return err;
    }
    return null;
  };
}

/** Valida un objeto completo y devuelve solo los campos con error. */
export function validateForm<T extends Record<string, string>>(
  values: T,
  rules: Partial<Record<keyof T, Validator>>,
): Partial<Record<keyof T, string>> {
  const errors: Partial<Record<keyof T, string>> = {};
  for (const key of Object.keys(rules) as (keyof T)[]) {
    const err = rules[key]?.(values[key] ?? '');
    if (err) errors[key] = err;
  }
  return errors;
}

export function parseDecimal(v: string): number {
  return Number(v.replace(',', '.'));
}
