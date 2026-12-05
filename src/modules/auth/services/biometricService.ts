import { Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';

import { findUser, nowIso, pushAudit } from '@/core/data/helpers';
import type { SafeUser } from '@/core/models';
import { generateToken, sha256 } from '@/core/security/crypto';
import { db } from '@/core/storage/database';
import { SECURE_KEYS, secureStorage } from '@/core/storage/secureStorage';

import { AuthError } from './authErrors';

/**
 * Ingreso biométrico (huella / rostro).
 *
 * Nunca se guarda la contraseña. Al activar la biometría se genera una llave aleatoria
 * que se almacena cifrada en SecureStore; en la base local solo queda su hash.
 * Al ingresar: el sistema operativo valida la huella → se lee la llave → se compara su hash.
 */
export interface BiometricSupport {
  available: boolean;
  enrolled: boolean;
  label: string;
  icon: 'finger-print' | 'scan';
}

export interface BiometricCredential {
  userId: string;
  username: string;
  fullName: string;
  key: string;
}

export const biometricService = {
  async getSupport(): Promise<BiometricSupport> {
    const none: BiometricSupport = { available: false, enrolled: false, label: 'Biometría', icon: 'finger-print' };
    if (Platform.OS === 'web') return none;
    try {
      const [hasHardware, enrolled, types] = await Promise.all([
        LocalAuthentication.hasHardwareAsync(),
        LocalAuthentication.isEnrolledAsync(),
        LocalAuthentication.supportedAuthenticationTypesAsync(),
      ]);
      const face = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
      const finger = types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT);
      return {
        available: hasHardware,
        enrolled,
        label: finger ? 'huella digital' : face ? 'reconocimiento facial' : 'biometría',
        icon: finger || !face ? 'finger-print' : 'scan',
      };
    } catch {
      return none;
    }
  },

  async authenticate(promptMessage: string): Promise<void> {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: 'Cancelar',
      promptSubtitle: 'Inventia Stock',
      disableDeviceFallback: false,
    });
    if (!result.success) {
      const cancelled = ['user_cancel', 'system_cancel', 'app_cancel'].includes(result.error);
      throw new AuthError(
        cancelled ? 'BIOMETRIC_CANCELLED' : 'BIOMETRIC_INVALID',
        cancelled ? 'Autenticación biométrica cancelada.' : 'No se pudo verificar tu identidad.',
      );
    }
  },

  async getCredential(): Promise<BiometricCredential | null> {
    const raw = await secureStorage.get(SECURE_KEYS.BIOMETRIC_CREDENTIAL);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as BiometricCredential;
    } catch {
      return null;
    }
  },

  async isEnabledFor(userId: string): Promise<boolean> {
    const cred = await biometricService.getCredential();
    if (!cred || cred.userId !== userId) return false;
    const user = await db.read((d) => findUser(d, userId));
    return !!user?.biometricKeyHash;
  },

  /** Vincula la biometría del dispositivo con la cuenta (requiere validar la huella). */
  async enable(user: SafeUser): Promise<void> {
    const support = await biometricService.getSupport();
    if (!support.available || !support.enrolled) {
      throw new AuthError(
        'BIOMETRIC_UNAVAILABLE',
        support.available
          ? 'No tienes huellas o rostro registrados en el dispositivo. Configúralos en los ajustes del sistema.'
          : 'Este dispositivo no cuenta con sensor biométrico.',
      );
    }
    await biometricService.authenticate('Confirma tu identidad para activar el ingreso biométrico');

    const key = generateToken();
    const keyHash = await sha256(key);
    const previous = await biometricService.getCredential();
    await db.write((draft) => {
      // Solo un usuario por dispositivo: se desvincula al anterior si lo hubiera.
      if (previous && previous.userId !== user.id) {
        const prevUser = findUser(draft, previous.userId);
        if (prevUser) prevUser.biometricKeyHash = null;
      }
      const target = findUser(draft, user.id);
      if (!target) throw new AuthError('USER_NOT_FOUND', 'Usuario no encontrado.');
      target.biometricKeyHash = keyHash;
      target.updatedAt = nowIso();
      pushAudit(draft, {
        category: 'AUTH',
        action: 'BIOMETRIC_ENABLED',
        actor: target,
        targetId: target.id,
        message: `Ingreso biométrico activado (${support.label}).`,
      });
    });
    const credential: BiometricCredential = { userId: user.id, username: user.username, fullName: user.fullName, key };
    await secureStorage.set(SECURE_KEYS.BIOMETRIC_CREDENTIAL, JSON.stringify(credential));
  },

  async disable(userId: string): Promise<void> {
    await db.write((draft) => {
      const target = findUser(draft, userId);
      if (!target) return;
      target.biometricKeyHash = null;
      target.updatedAt = nowIso();
      pushAudit(draft, {
        category: 'AUTH',
        action: 'BIOMETRIC_DISABLED',
        actor: target,
        targetId: target.id,
        message: 'Ingreso biométrico desactivado.',
      });
    });
    const cred = await biometricService.getCredential();
    if (cred?.userId === userId) await secureStorage.remove(SECURE_KEYS.BIOMETRIC_CREDENTIAL);
  },
};
