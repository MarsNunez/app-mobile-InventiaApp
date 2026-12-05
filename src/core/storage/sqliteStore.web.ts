import { createFileStore } from './fileStore';
import { createJsonAdapter, type PersistenceAdapter } from './persistence';

/** En la vista previa web no hay SQLite nativo: se usa localStorage. */
export function createSqliteAdapter(): PersistenceAdapter {
  return createJsonAdapter(createFileStore('inventia-db.json'), 'localStorage (vista previa web)');
}
