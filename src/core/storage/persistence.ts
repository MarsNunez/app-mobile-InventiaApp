import type { DatabaseSchema } from '../models';
import type { TextStore } from './fileStore';

/**
 * Contrato del motor de persistencia. `database.ts` mantiene los datos en memoria y
 * delega en un adaptador cómo guardarlos:
 *  - Android/iOS: SQLite cifrado con SQLCipher (sqliteStore.ts).
 *  - Web (solo vista previa): documento JSON en localStorage (sqliteStore.web.ts).
 */
export interface PersistenceAdapter {
  readonly engine: string;
  readonly location: string;
  /** Devuelve los datos guardados o null si la base está vacía. */
  load(): Promise<DatabaseSchema | null>;
  /** Guarda todos los datos (primer arranque o restablecimiento). */
  saveAll(data: DatabaseSchema): Promise<void>;
  /** Guarda solo lo que cambió entre dos estados. */
  saveChanges(prev: DatabaseSchema, next: DatabaseSchema): Promise<void>;
  clear(): Promise<void>;
}

export function createJsonAdapter(store: TextStore, engine: string): PersistenceAdapter {
  return {
    engine,
    get location() {
      return store.location;
    },
    async load() {
      const raw = await store.read();
      if (!raw) return null;
      try {
        return JSON.parse(raw) as DatabaseSchema;
      } catch {
        return null;
      }
    },
    async saveAll(data) {
      await store.write(JSON.stringify(data));
    },
    async saveChanges(_prev, next) {
      await store.write(JSON.stringify(next));
    },
    async clear() {
      await store.clear();
    },
  };
}
