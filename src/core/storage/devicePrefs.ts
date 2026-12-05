import AsyncStorage from '@react-native-async-storage/async-storage';

import type { ThemePreference } from '../models';

/**
 * Preferencias del dispositivo (no sensibles) guardadas con AsyncStorage.
 * Aplican incluso antes de iniciar sesión (tema de la pantalla de login, usuario recordado).
 */
export interface DevicePrefs {
  theme: ThemePreference;
  rememberUsername: boolean;
  lastUsername: string;
  onboardingSeen: boolean;
}

const KEY = 'inventia.device.prefs';

const DEFAULTS: DevicePrefs = {
  theme: 'system',
  rememberUsername: true,
  lastUsername: '',
  onboardingSeen: false,
};

export const devicePrefs = {
  async get(): Promise<DevicePrefs> {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      return raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<DevicePrefs>) } : { ...DEFAULTS };
    } catch {
      return { ...DEFAULTS };
    }
  },

  async update(patch: Partial<DevicePrefs>): Promise<DevicePrefs> {
    const next = { ...(await devicePrefs.get()), ...patch };
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
    return next;
  },
};
