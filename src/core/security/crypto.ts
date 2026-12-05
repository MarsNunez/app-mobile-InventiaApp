import * as Crypto from 'expo-crypto';

/**
 * Utilidades criptográficas locales.
 * Las contraseñas nunca se guardan en texto plano: se almacena SHA-256 iterado con una sal
 * aleatoria por usuario (estiramiento de clave). En el backend se reemplazará por bcrypt/argon2.
 */
const HASH_ITERATIONS = 64;
const PEPPER = 'inventia.local.v1';

export async function sha256(value: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, value);
}

export async function hashSecret(secret: string, salt: string): Promise<string> {
  let digest = await sha256(`${PEPPER}:${salt}:${secret}`);
  for (let i = 1; i < HASH_ITERATIONS; i++) {
    digest = await sha256(`${digest}:${salt}`);
  }
  return digest;
}

export async function verifySecret(secret: string, salt: string, expectedHash: string): Promise<boolean> {
  const hash = await hashSecret(secret, salt);
  return constantTimeEqual(hash, expectedHash);
}

export function generateSalt(): string {
  return toHex(Crypto.getRandomBytes(16));
}

export function generateId(): string {
  return Crypto.randomUUID();
}

/** Token opaco de sesión (256 bits). */
export function generateToken(): string {
  return toHex(Crypto.getRandomBytes(32));
}

export function generateNumericCode(length = 6): string {
  const bytes = Crypto.getRandomBytes(length);
  return Array.from(bytes, (b) => (b % 10).toString()).join('');
}

/** Contraseña temporal que cumple la política (mayúscula, minúscula, número y símbolo). */
export function generateTemporaryPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const symbols = '*#$%&@!';
  const bytes = Crypto.getRandomBytes(10);
  const pick = (set: string, i: number) => set[bytes[i] % set.length];
  return (
    pick(upper, 0) +
    pick(lower, 1) +
    pick(lower, 2) +
    pick(lower, 3) +
    pick(upper, 4) +
    pick(digits, 5) +
    pick(digits, 6) +
    pick(digits, 7) +
    pick(symbols, 8) +
    pick(lower, 9)
  );
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
