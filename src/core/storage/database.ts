import type { DatabaseSchema } from '../models';
import { buildSeedDatabase, SCHEMA_VERSION } from '../data/seed';
import type { PersistenceAdapter } from './persistence';
import { createSqliteAdapter } from './sqliteStore';


type Listener = () => void;

let adapter: PersistenceAdapter = createSqliteAdapter();
let cache: DatabaseSchema | null = null;
let loading: Promise<DatabaseSchema> | null = null;
let writeQueue: Promise<unknown> = Promise.resolve();
const listeners = new Set<Listener>();

async function load(): Promise<DatabaseSchema> {
  try {
    const stored = await adapter.load();
    if (stored?.schemaVersion === SCHEMA_VERSION) return stored;
  } catch {
    // Datos ilegibles: se regeneran a partir de los datos semilla.
  }
  const seeded = await buildSeedDatabase();
  await adapter.saveAll(seeded);
  return seeded;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function notify() {
  listeners.forEach((l) => l());
}

export const db = {
  get location() {
    return adapter.location;
  },

  get engine() {
    return adapter.engine;
  },

  /** Devuelve la base cargada (la crea con datos semilla si no existe). */
  async get(): Promise<DatabaseSchema> {
    if (cache) return cache;
    if (!loading) {
      loading = load().then((data) => {
        cache = data;
        loading = null;
        notify();
        return data;
      });
    }
    return loading;
  },

  peek(): DatabaseSchema | null {
    return cache;
  },

  async read<T>(selector: (data: DatabaseSchema) => T): Promise<T> {
    return selector(await db.get());
  },

  /** Aplica una mutación de forma atómica y guarda en SQLite solo lo que cambió. */
  async write<T>(mutation: (draft: DatabaseSchema) => T | Promise<T>): Promise<T> {
    const run = async () => {
      const current = await db.get();
      const draft = clone(current);
      const result = await mutation(draft);
      draft.updatedAt = new Date().toISOString();
      await adapter.saveChanges(current, draft);
      cache = draft;
      notify();
      return result;
    };
    const next = writeQueue.then(run, run);
    writeQueue = next.catch(() => undefined);
    return next;
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  /** Vacía la base y vuelve a generar los datos de demostración. */
  async reset(): Promise<void> {
    await writeQueue;
    await adapter.clear();
    cache = null;
    await db.get();
  },

  /** Exporta todos los datos como JSON (útil para respaldos o depuración). */
  async exportJson(): Promise<string> {
    return JSON.stringify(await db.get(), null, 2);
  },

  /** Solo para pruebas: inyecta otro motor de persistencia. */
  __setAdapter(next: PersistenceAdapter) {
    adapter = next;
    cache = null;
    loading = null;
    writeQueue = Promise.resolve();
  },
};
