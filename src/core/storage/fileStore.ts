import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';

/**
 * Adaptador de almacenamiento de texto.
 * - Android/iOS: archivo JSON dentro del sandbox de la app (Paths.document).
 * - Web (solo para vista previa): localStorage.
 */
export interface TextStore {
  readonly location: string;
  read(): Promise<string | null>;
  write(content: string): Promise<void>;
  clear(): Promise<void>;
}

export function createFileStore(fileName: string): TextStore {
  if (Platform.OS === 'web') return createWebStore(fileName);

  const dir = new Directory(Paths.document, 'data');
  const file = new File(dir, fileName);

  return {
    location: file.uri,
    async read() {
      if (!file.exists) return null;
      return file.text();
    },
    async write(content) {
      if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
      if (!file.exists) file.create();
      file.write(content);
    },
    async clear() {
      if (file.exists) file.delete();
    },
  };
}

function createWebStore(key: string): TextStore {
  const storageKey = `inventia:${key}`;
  return {
    location: `localStorage://${storageKey}`,
    async read() {
      try {
        return globalThis.localStorage?.getItem(storageKey) ?? null;
      } catch {
        return null;
      }
    },
    async write(content) {
      globalThis.localStorage?.setItem(storageKey, content);
    },
    async clear() {
      globalThis.localStorage?.removeItem(storageKey);
    },
  };
}

export function createMemoryStore(initial: string | null = null): TextStore {
  let value = initial;
  return {
    location: 'memory://db',
    async read() {
      return value;
    },
    async write(content) {
      value = content;
    },
    async clear() {
      value = null;
    },
  };
}
