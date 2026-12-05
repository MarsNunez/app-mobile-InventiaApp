import * as SQLite from 'expo-sqlite';

import type { DatabaseSchema } from '../models';
import { generateToken } from '../security/crypto';
import { createFileStore } from './fileStore';
import type { PersistenceAdapter } from './persistence';
import { SECURE_KEYS, secureStorage } from './secureStorage';

const DB_NAME = 'inventia.db';
const LEGACY_JSON_FILE = 'inventia-db.json';

type ColType = 'text' | 'int' | 'real' | 'bool' | 'json';

interface TableSpec<T> {
  table: string;
  key: keyof T & string;
  columns: { [K in keyof T]-?: ColType };
  constraints?: Partial<Record<keyof T, string>>;
  order: 'asc' | 'desc';
  indexes?: (keyof T & string)[];
}

type Collections = Omit<DatabaseSchema, 'schemaVersion' | 'createdAt' | 'updatedAt'>;
type Specs = { [K in keyof Collections]: TableSpec<Collections[K][number]> };

const SPECS: Specs = {
  roles: {
    table: 'roles',
    key: 'id',
    order: 'asc',
    columns: { id: 'text', name: 'text', description: 'text', level: 'int', color: 'text', icon: 'text', permissions: 'json', locked: 'bool', updatedAt: 'text' },
  },
  warehouses: {
    table: 'warehouses',
    key: 'id',
    order: 'asc',
    columns: { id: 'text', name: 'text', code: 'text', address: 'text' },
  },
  categories: {
    table: 'categories',
    key: 'id',
    order: 'asc',
    columns: { id: 'text', name: 'text', icon: 'text' },
  },
  users: {
    table: 'users',
    key: 'id',
    order: 'asc',
    columns: {
      id: 'text', username: 'text', email: 'text', fullName: 'text', phone: 'text', position: 'text', area: 'text',
      warehouseId: 'text', roleId: 'text', status: 'text', avatarUri: 'text', passwordHash: 'text', salt: 'text',
      passwordHistory: 'json', passwordUpdatedAt: 'text', mustChangePassword: 'bool', securityQuestion: 'text',
      securityAnswerHash: 'text', failedAttempts: 'int', lockedUntil: 'text', biometricKeyHash: 'text',
      preferences: 'json', createdAt: 'text', updatedAt: 'text', createdBy: 'text', approvedBy: 'text', lastLoginAt: 'text',
    },
    constraints: {
      username: 'NOT NULL UNIQUE',
      email: 'NOT NULL UNIQUE',
      roleId: 'NOT NULL REFERENCES roles(id)',
      warehouseId: 'REFERENCES warehouses(id)',
    },
    indexes: ['roleId', 'status'],
  },
  sessions: {
    table: 'sessions',
    key: 'id',
    order: 'desc',
    columns: {
      id: 'text', tokenHash: 'text', userId: 'text', method: 'text', device: 'text', createdAt: 'text',
      expiresAt: 'text', lastActivityAt: 'text', revokedAt: 'text', revokeReason: 'text',
    },
    constraints: { tokenHash: 'NOT NULL', userId: 'NOT NULL REFERENCES users(id)' },
    indexes: ['userId', 'tokenHash'],
  },
  recoveryRequests: {
    table: 'recovery_requests',
    key: 'userId',
    order: 'asc',
    columns: { userId: 'text', codeHash: 'text', expiresAt: 'text', attempts: 'int', resetTokenHash: 'text', createdAt: 'text' },
    constraints: { userId: 'REFERENCES users(id)' },
  },
  audit: {
    table: 'audit_log',
    key: 'id',
    order: 'desc',
    columns: { id: 'text', at: 'text', category: 'text', action: 'text', actorId: 'text', actorName: 'text', targetId: 'text', message: 'text' },
    indexes: ['category', 'actorId'],
  },
  products: {
    table: 'products',
    key: 'id',
    order: 'desc',
    columns: {
      id: 'text', sku: 'text', name: 'text', description: 'text', categoryId: 'text', warehouseId: 'text', location: 'text',
      unit: 'text', cost: 'real', price: 'real', stock: 'int', minStock: 'int', active: 'bool', createdAt: 'text',
      updatedAt: 'text', createdBy: 'text',
    },
    constraints: { sku: 'NOT NULL', categoryId: 'REFERENCES categories(id)', warehouseId: 'REFERENCES warehouses(id)' },
    indexes: ['sku', 'categoryId'],
  },
  movements: {
    table: 'movements',
    key: 'id',
    order: 'desc',
    columns: {
      id: 'text', productId: 'text', type: 'text', quantity: 'int', stockBefore: 'int', stockAfter: 'int',
      reason: 'text', reference: 'text', note: 'text', userId: 'text', at: 'text',
    },
    constraints: { productId: 'NOT NULL REFERENCES products(id)', userId: 'REFERENCES users(id)' },
    indexes: ['productId', 'userId'],
  },
};

/** Orden de creación/inserción: primero las tablas referenciadas. */
const TABLE_ORDER: (keyof Collections)[] = [
  'roles', 'warehouses', 'categories', 'users', 'sessions', 'recoveryRequests', 'audit', 'products', 'movements',
];

const SQL_TYPES: Record<ColType, string> = { text: 'TEXT', int: 'INTEGER', real: 'REAL', bool: 'INTEGER', json: 'TEXT' };

const snake = (field: string) => field.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);

type Row = Record<string, unknown>;
type AnySpec = TableSpec<Row>;
const spec = (name: keyof Collections) => SPECS[name] as unknown as AnySpec;

function toSql(type: ColType, value: unknown): SQLite.SQLiteBindValue {
  if (value === undefined || value === null) return null;
  if (type === 'json') return JSON.stringify(value);
  if (type === 'bool') return value ? 1 : 0;
  return value as SQLite.SQLiteBindValue;
}

function fromSql(type: ColType, value: unknown): unknown {
  if (value === null || value === undefined) return type === 'json' ? [] : null;
  if (type === 'json') return JSON.parse(value as string);
  if (type === 'bool') return value === 1;
  return value;
}

/** Sentencias CREATE TABLE / CREATE INDEX generadas a partir de las especificaciones. */
export function schemaSql(): string {
  const statements = ['CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY NOT NULL, value TEXT);'];
  for (const name of TABLE_ORDER) {
    const s = spec(name);
    const cols = Object.entries(s.columns).map(([field, type]) => {
      const pk = field === s.key ? ' PRIMARY KEY NOT NULL' : '';
      const extra = s.constraints?.[field] ? ` ${s.constraints[field]}` : '';
      return `${snake(field)} ${SQL_TYPES[type]}${pk}${extra}`;
    });
    statements.push(`CREATE TABLE IF NOT EXISTS ${s.table} (\n  ${cols.join(',\n  ')}\n);`);
    for (const idx of s.indexes ?? []) {
      statements.push(`CREATE INDEX IF NOT EXISTS idx_${s.table}_${snake(idx)} ON ${s.table} (${snake(idx)});`);
    }
  }
  return statements.join('\n');
}

async function getEncryptionKey(): Promise<string> {
  let key = await secureStorage.get(SECURE_KEYS.DB_KEY);
  if (!key) {
    key = generateToken(); // 32 bytes aleatorios en hexadecimal = llave AES-256
    await secureStorage.set(SECURE_KEYS.DB_KEY, key);
  }
  return key;
}

async function openEncrypted(): Promise<SQLite.SQLiteDatabase> {
  const key = await getEncryptionKey();
  const open = async () => {
    const conn = await SQLite.openDatabaseAsync(DB_NAME);
    // Llave "cruda" de 256 bits (sin derivación PBKDF2): debe ir justo después de abrir.
    await conn.execAsync(`PRAGMA key = "x'${key}'";`);
    await conn.execAsync('PRAGMA journal_mode = WAL;');
    await conn.getFirstAsync('SELECT count(*) FROM sqlite_master;'); // falla si la llave no corresponde
    return conn;
  };
  try {
    return await open();
  } catch {
    // Archivo ilegible (p. ej. restaurado sin su llave): se recrea desde cero.
    await SQLite.deleteDatabaseAsync(DB_NAME).catch(() => undefined);
    return open();
  }
}

export function createSqliteAdapter(): PersistenceAdapter {
  let conn: SQLite.SQLiteDatabase | null = null;
  let ready: Promise<SQLite.SQLiteDatabase> | null = null;

  const getDb = () => {
    if (!ready) {
      ready = (async () => {
        const opened = await openEncrypted();
        await opened.execAsync(schemaSql());
        conn = opened;
        return opened;
      })();
    }
    return ready;
  };

  async function upsertRows(dbConn: SQLite.SQLiteDatabase, name: keyof Collections, rows: Row[]) {
    if (rows.length === 0) return;
    const s = spec(name);
    const fields = Object.keys(s.columns);
    const cols = fields.map(snake);
    const sql =
      `INSERT INTO ${s.table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')}) ` +
      `ON CONFLICT(${snake(s.key)}) DO UPDATE SET ${cols.filter((c) => c !== snake(s.key)).map((c) => `${c} = excluded.${c}`).join(', ')};`;
    const statement = await dbConn.prepareAsync(sql);
    try {
      // En tablas "desc" lo más nuevo está al inicio del arreglo: se inserta al final para
      // que tenga el rowid más alto y salga primero al leer.
      const ordered = s.order === 'desc' ? [...rows].reverse() : rows;
      for (const row of ordered) {
        await statement.executeAsync(fields.map((f) => toSql(s.columns[f], row[f])));
      }
    } finally {
      await statement.finalizeAsync();
    }
  }

  async function writeMeta(dbConn: SQLite.SQLiteDatabase, data: DatabaseSchema) {
    const meta: [string, string][] = [
      ['schemaVersion', String(data.schemaVersion)],
      ['createdAt', data.createdAt],
      ['updatedAt', data.updatedAt],
    ];
    for (const [k, v] of meta) {
      await dbConn.runAsync('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value;', [k, v]);
    }
  }

  async function deleteAll(dbConn: SQLite.SQLiteDatabase) {
    for (const name of [...TABLE_ORDER].reverse()) await dbConn.execAsync(`DELETE FROM ${spec(name).table};`);
    await dbConn.execAsync('DELETE FROM meta;');
  }

  const adapter: PersistenceAdapter = {
    engine: 'SQLite cifrado (SQLCipher, AES-256)',
    get location() {
      return conn?.databasePath ?? DB_NAME;
    },

    async load() {
      const dbConn = await getDb();
      const metaRows = await dbConn.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM meta;');
      const meta = Object.fromEntries(metaRows.map((r) => [r.key, r.value]));

      if (!meta.schemaVersion) {
        // Primera vez con SQLite: se migran los datos del archivo JSON del avance anterior.
        const legacy = createFileStore(LEGACY_JSON_FILE);
        const raw = await legacy.read();
        if (!raw) return null;
        try {
          const data = JSON.parse(raw) as DatabaseSchema;
          await adapter.saveAll(data);
          await legacy.clear();
          return data;
        } catch {
          return null;
        }
      }

      const data = {
        schemaVersion: Number(meta.schemaVersion),
        createdAt: meta.createdAt,
        updatedAt: meta.updatedAt,
      } as DatabaseSchema;
      for (const name of TABLE_ORDER) {
        const s = spec(name);
        const rows = await dbConn.getAllAsync<Row>(`SELECT * FROM ${s.table} ORDER BY rowid ${s.order === 'desc' ? 'DESC' : 'ASC'};`);
        (data as unknown as Record<string, Row[]>)[name] = rows.map((r) => {
          const obj: Row = {};
          for (const [field, type] of Object.entries(s.columns)) obj[field] = fromSql(type, r[snake(field)]);
          return obj;
        });
      }
      return data;
    },

    async saveAll(data) {
      const dbConn = await getDb();
      await dbConn.withTransactionAsync(async () => {
        await deleteAll(dbConn);
        for (const name of TABLE_ORDER) await upsertRows(dbConn, name, data[name] as unknown as Row[]);
        await writeMeta(dbConn, data);
      });
    },

    async saveChanges(prev, next) {
      const dbConn = await getDb();
      await dbConn.withTransactionAsync(async () => {
        for (const name of TABLE_ORDER) {
          const before = prev[name] as unknown as Row[];
          const after = next[name] as unknown as Row[];
          const s = spec(name);
          const previous = new Map(before.map((r) => [String(r[s.key]), JSON.stringify(r)]));
          const changed = after.filter((r) => previous.get(String(r[s.key])) !== JSON.stringify(r));
          const keep = new Set(after.map((r) => String(r[s.key])));
          const removed = [...previous.keys()].filter((k) => !keep.has(k));
          for (const k of removed) await dbConn.runAsync(`DELETE FROM ${s.table} WHERE ${snake(s.key)} = ?;`, [k]);
          await upsertRows(dbConn, name, changed);
        }
        await writeMeta(dbConn, next);
      });
    },

    async clear() {
      const dbConn = await getDb();
      await dbConn.withTransactionAsync(() => deleteAll(dbConn));
    },
  };
  return adapter;
}
