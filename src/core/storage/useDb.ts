import { useEffect, useMemo, useSyncExternalStore } from 'react';

import type { DatabaseSchema } from '../models';
import { db } from './database';

/**
 * Suscribe un componente a la base local. El selector se vuelve a evaluar cada vez que
 * los datos cambian, por lo que las pantallas se actualizan solas tras cualquier escritura.
 * Devuelve `undefined` mientras el archivo se carga por primera vez.
 */
export function useDbQuery<T>(selector: (data: DatabaseSchema) => T, deps: readonly unknown[] = []): T | undefined {
  const data = useSyncExternalStore(db.subscribe, db.peek, db.peek);

  useEffect(() => {
    if (!db.peek()) void db.get();
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => (data ? selector(data) : undefined), [data, ...deps]);
}
