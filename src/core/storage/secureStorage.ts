import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/**
 * Almacenamiento cifrado para datos sensibles (token de sesión, llave biométrica).
 * Android: EncryptedSharedPreferences / Keystore (expo-secure-store).
 * Web (solo vista previa): localStorage como respaldo, sin cifrado.
 */
export const SECURE_KEYS = {
  SESSION_TOKEN: 'inventia.session.token',
  BIOMETRIC_CREDENTIAL: 'inventia.biometric.credential',
  DB_KEY: 'inventia.db.key',
} as const;

const isWeb = Platform.OS === 'web';

export const secureStorage = {
  async get(key: string): Promise<string | null> {
    if (isWeb) {
      try {
        return globalThis.localStorage?.getItem(key) ?? null;
      } catch {
        return null;
      }
    }
    return SecureStore.getItemAsync(key);
  },

  async set(key: string, value: string): Promise<void> {
    if (isWeb) {
      globalThis.localStorage?.setItem(key, value);
      return;
    }
    await SecureStore.setItemAsync(key, value, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  },

  async remove(key: string): Promise<void> {
    if (isWeb) {
      globalThis.localStorage?.removeItem(key);
      return;
    }
    await SecureStore.deleteItemAsync(key);
  },
};
