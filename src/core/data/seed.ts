import type {
  AuditEntry,
  Category,
  DatabaseSchema,
  Movement,
  MovementType,
  Product,
  ProductUnit,
  RoleId,
  User,
  UserPreferences,
  UserStatus,
  Warehouse,
} from '../models';
import { DEFAULT_ROLES } from '../security/roles';
import { generateId, generateSalt, hashSecret } from '../security/crypto';

/**
 * Datos semilla de la empresa ficticia "Inventia Logística S.A.C.",
 * operador logístico que administra el inventario de suministros industriales
 * en dos almacenes. Se cargan la primera vez que se abre la app.
 */
export const SCHEMA_VERSION = 1;

export const COMPANY = {
  name: 'Inventia Logística S.A.C.',
  shortName: 'Inventia',
  appName: 'Inventia Stock',
  tagline: 'Control de inventario inteligente',
  ruc: '20601234567',
  emailDomain: 'inventia.demo',
  supportEmail: 'soporte@inventia.demo',
};

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'system',
  sessionTimeoutMin: 15,
  lowStockAlerts: true,
  movementConfirmations: true,
};

export const SECURITY_QUESTIONS = [
  '¿Cómo se llamaba tu primera mascota?',
  '¿En qué ciudad naciste?',
  '¿Cuál es el nombre de tu colegio de primaria?',
  '¿Cuál es tu comida favorita?',
  '¿Cuál es el segundo nombre de tu madre?',
];

/** Credenciales de demostración (se muestran en la pantalla de login). */
export const DEMO_ACCOUNTS: {
  username: string;
  password: string;
  roleId: RoleId;
  status: UserStatus;
  fullName: string;
  position: string;
  area: string;
  phone: string;
  warehouse: 'ALM-01' | 'ALM-02' | null;
}[] = [
  {
    username: 'admin',
    password: 'Admin123*',
    roleId: 'ADMIN',
    status: 'ACTIVE',
    fullName: 'Carla Mendoza Ríos',
    position: 'Administradora de sistemas',
    area: 'Tecnología',
    phone: '987 654 321',
    warehouse: null,
  },
  {
    username: 'supervisor',
    password: 'Super123*',
    roleId: 'SUPERVISOR',
    status: 'ACTIVE',
    fullName: 'Jorge Ramírez Soto',
    position: 'Jefe de almacén',
    area: 'Operaciones',
    phone: '976 543 210',
    warehouse: 'ALM-01',
  },
  {
    username: 'operador',
    password: 'Opera123*',
    roleId: 'OPERADOR',
    status: 'ACTIVE',
    fullName: 'Lucía Torres Vega',
    position: 'Operadora de almacén',
    area: 'Operaciones',
    phone: '965 432 109',
    warehouse: 'ALM-01',
  },
  {
    username: 'auditor',
    password: 'Audit123*',
    roleId: 'AUDITOR',
    status: 'ACTIVE',
    fullName: 'Miguel Paredes León',
    position: 'Auditor interno',
    area: 'Finanzas',
    phone: '954 321 098',
    warehouse: null,
  },
  {
    username: 'andrea.quispe',
    password: 'Nuevo123*',
    roleId: 'OPERADOR',
    status: 'PENDING',
    fullName: 'Andrea Quispe Huamán',
    position: 'Practicante de almacén',
    area: 'Operaciones',
    phone: '943 210 987',
    warehouse: 'ALM-02',
  },
  {
    username: 'rodrigo.salas',
    password: 'Inact123*',
    roleId: 'OPERADOR',
    status: 'INACTIVE',
    fullName: 'Rodrigo Salas Medina',
    position: 'Operador de almacén',
    area: 'Operaciones',
    phone: '932 109 876',
    warehouse: 'ALM-02',
  },
];

/** Respuesta de seguridad común para las cuentas demo. */
export const DEMO_SECURITY_ANSWER = 'inventia';

const WAREHOUSES: Warehouse[] = [
  { id: 'ALM-01', code: 'ALM-01', name: 'Almacén Central', address: 'Av. Industrial 1450, Ate' },
  { id: 'ALM-02', code: 'ALM-02', name: 'Almacén Norte', address: 'Calle Los Pinos 230, Los Olivos' },
];

const CATEGORIES: Category[] = [
  { id: 'cat-ferr', name: 'Ferretería', icon: 'hammer-outline' },
  { id: 'cat-elec', name: 'Electricidad', icon: 'flash-outline' },
  { id: 'cat-epp', name: 'Seguridad (EPP)', icon: 'shield-outline' },
  { id: 'cat-limp', name: 'Limpieza', icon: 'water-outline' },
  { id: 'cat-emb', name: 'Embalaje', icon: 'archive-outline' },
  { id: 'cat-ofi', name: 'Oficina', icon: 'document-text-outline' },
];

type SeedProduct = [
  sku: string,
  name: string,
  description: string,
  categoryId: string,
  warehouseId: string,
  location: string,
  unit: ProductUnit,
  cost: number,
  price: number,
  initialStock: number,
  minStock: number,
];

const PRODUCTS: SeedProduct[] = [
  ['FER-0001', 'Taladro percutor 750W', 'Taladro con maletín y juego de brocas.', 'cat-ferr', 'ALM-01', 'A-01-02', 'und', 189.9, 259.9, 18, 5],
  ['FER-0002', 'Juego de destornilladores x12', 'Puntas planas y estrella, mango ergonómico.', 'cat-ferr', 'ALM-01', 'A-01-04', 'caja', 32.5, 49.9, 40, 10],
  ['FER-0003', 'Pernos hexagonales 3/8" x100', 'Acero galvanizado grado 5.', 'cat-ferr', 'ALM-02', 'B-03-01', 'caja', 21.0, 34.0, 14, 12],
  ['ELE-0001', 'Cable THW 12 AWG (100 m)', 'Cable de cobre unipolar, color rojo.', 'cat-elec', 'ALM-01', 'A-02-01', 'rollo', 145.0, 199.0, 25, 8],
  ['ELE-0002', 'Foco LED 12W luz blanca', 'Rosca E27, 1100 lúmenes.', 'cat-elec', 'ALM-01', 'A-02-03', 'und', 4.2, 7.5, 320, 100],
  ['ELE-0003', 'Interruptor termomagnético 2x32A', 'Riel DIN, curva C.', 'cat-elec', 'ALM-02', 'B-01-02', 'und', 28.0, 42.0, 9, 10],
  ['EPP-0001', 'Casco de seguridad blanco', 'Con suspensión de 4 puntos, norma ANSI Z89.1.', 'cat-epp', 'ALM-01', 'C-01-01', 'und', 15.0, 24.9, 75, 20],
  ['EPP-0002', 'Guantes de nitrilo talla M (par)', 'Resistentes a aceites y abrasión.', 'cat-epp', 'ALM-01', 'C-01-03', 'paq', 6.8, 11.5, 30, 30],
  ['EPP-0003', 'Lentes de seguridad antiempañantes', 'Policarbonato con protección UV.', 'cat-epp', 'ALM-02', 'C-02-01', 'und', 8.5, 14.9, 60, 25],
  ['LIM-0001', 'Detergente industrial 20 L', 'Desengrasante biodegradable.', 'cat-limp', 'ALM-02', 'D-01-01', 'lt', 78.0, 115.0, 16, 6],
  ['LIM-0002', 'Papel toalla interfoliado x20', 'Hoja doble, 200 hojas por paquete.', 'cat-limp', 'ALM-01', 'D-01-04', 'caja', 39.0, 58.0, 22, 10],
  ['EMB-0001', 'Cinta de embalaje 2" x 100 m', 'Transparente, alta adherencia.', 'cat-emb', 'ALM-01', 'E-01-01', 'und', 3.6, 6.2, 480, 150],
  ['EMB-0002', 'Caja de cartón 40x30x30 cm', 'Doble corrugado.', 'cat-emb', 'ALM-02', 'E-02-02', 'und', 2.9, 4.8, 260, 200],
  ['EMB-0003', 'Film stretch 18" x 1500 ft', 'Para paletizado manual.', 'cat-emb', 'ALM-01', 'E-01-03', 'rollo', 24.0, 36.5, 30, 12],
  ['OFI-0001', 'Papel bond A4 75 g (millar)', 'Caja con 5 millares.', 'cat-ofi', 'ALM-01', 'F-01-01', 'caja', 105.0, 139.0, 12, 4],
  ['OFI-0002', 'Etiquetas térmicas 4"x6" x500', 'Para impresora de códigos de barras.', 'cat-ofi', 'ALM-01', 'F-01-02', 'rollo', 18.5, 29.0, 12, 8],
];

type SeedMovement = [productIndex: number, type: MovementType, quantity: number, daysAgo: number, reason: string, reference: string, user: string];

const MOVEMENTS: SeedMovement[] = [
  [0, 'IN', 10, 13, 'Compra a proveedor', 'OC-2026-0141', 'supervisor'],
  [4, 'IN', 200, 12, 'Compra a proveedor', 'OC-2026-0142', 'operador'],
  [11, 'OUT', 120, 11, 'Despacho a cliente', 'GR-001-3301', 'operador'],
  [6, 'OUT', 15, 10, 'Despacho a cliente', 'GR-001-3305', 'operador'],
  [7, 'OUT', 30, 9, 'Despacho a cliente', 'GR-001-3310', 'operador'],
  [2, 'OUT', 8, 8, 'Despacho a cliente', 'GR-001-3318', 'operador'],
  [3, 'IN', 10, 7, 'Compra a proveedor', 'OC-2026-0150', 'supervisor'],
  [12, 'OUT', 105, 6, 'Consumo interno', 'REQ-0087', 'operador'],
  [9, 'ADJUST', 14, 5, 'Conteo físico', 'INV-2026-10', 'supervisor'],
  [15, 'OUT', 9, 4, 'Despacho a cliente', 'GR-001-3342', 'operador'],
  [5, 'OUT', 6, 3, 'Despacho a cliente', 'GR-001-3350', 'operador'],
  [1, 'IN', 20, 2, 'Compra a proveedor', 'OC-2026-0158', 'operador'],
  [4, 'OUT', 80, 1, 'Despacho a cliente', 'GR-001-3361', 'operador'],
  [13, 'IN', 12, 1, 'Devolución de cliente', 'NC-0042', 'supervisor'],
  [0, 'OUT', 4, 0, 'Despacho a cliente', 'GR-001-3370', 'operador'],
];

function daysAgo(days: number, hour = 10): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, (days * 7) % 60, 0, 0);
  return d.toISOString();
}

export async function buildSeedDatabase(): Promise<DatabaseSchema> {
  const now = new Date().toISOString();

  const users: User[] = [];
  for (const acc of DEMO_ACCOUNTS) {
    const salt = generateSalt();
    const passwordHash = await hashSecret(acc.password, salt);
    const securityAnswerHash = await hashSecret(DEMO_SECURITY_ANSWER, salt);
    users.push({
      id: generateId(),
      username: acc.username,
      email: `${acc.username}@${COMPANY.emailDomain}`,
      fullName: acc.fullName,
      phone: acc.phone,
      position: acc.position,
      area: acc.area,
      warehouseId: acc.warehouse,
      roleId: acc.roleId,
      status: acc.status,
      avatarUri: null,
      passwordHash,
      salt,
      passwordHistory: [passwordHash],
      passwordUpdatedAt: daysAgo(30),
      mustChangePassword: false,
      securityQuestion: SECURITY_QUESTIONS[0],
      securityAnswerHash,
      failedAttempts: 0,
      lockedUntil: null,
      biometricKeyHash: null,
      preferences: { ...DEFAULT_PREFERENCES },
      createdAt: daysAgo(acc.status === 'PENDING' ? 1 : 60),
      updatedAt: now,
      createdBy: null,
      approvedBy: null,
      lastLoginAt: null,
    });
  }
  const userByName = new Map(users.map((u) => [u.username, u]));
  const adminId = userByName.get('admin')!.id;

  const products: Product[] = PRODUCTS.map((p) => ({
    id: generateId(),
    sku: p[0],
    name: p[1],
    description: p[2],
    categoryId: p[3],
    warehouseId: p[4],
    location: p[5],
    unit: p[6],
    cost: p[7],
    price: p[8],
    stock: p[9],
    minStock: p[10],
    active: true,
    createdAt: daysAgo(45),
    updatedAt: daysAgo(45),
    createdBy: adminId,
  }));

  // Se aplican los movimientos en orden cronológico para que el kardex sea consistente.
  // El stock inicial definido arriba es el saldo anterior al primer movimiento.
  const movements: Movement[] = [];
  const ordered = [...MOVEMENTS].sort((a, b) => b[3] - a[3]);
  for (const [index, type, quantity, ago, reason, reference, username] of ordered) {
    const product = products[index];
    const before = product.stock;
    const after = type === 'IN' ? before + quantity : type === 'OUT' ? Math.max(0, before - quantity) : quantity;
    product.stock = after;
    movements.push({
      id: generateId(),
      productId: product.id,
      type,
      quantity,
      stockBefore: before,
      stockAfter: after,
      reason,
      reference,
      note: '',
      userId: userByName.get(username)!.id,
      at: daysAgo(ago, 9 + (index % 8)),
    });
  }
  movements.reverse();

  const audit: AuditEntry[] = [
    {
      id: generateId(),
      at: now,
      category: 'AUTH',
      action: 'USER_CREATED',
      actorId: null,
      actorName: 'Sistema',
      targetId: null,
      message: 'Base de datos local inicializada con datos de demostración.',
    },
    {
      id: generateId(),
      at: daysAgo(1),
      category: 'USERS',
      action: 'USER_REGISTERED',
      actorId: userByName.get('andrea.quispe')!.id,
      actorName: 'Andrea Quispe Huamán',
      targetId: userByName.get('andrea.quispe')!.id,
      message: 'Solicitud de acceso registrada (pendiente de aprobación).',
    },
  ];

  return {
    schemaVersion: SCHEMA_VERSION,
    createdAt: now,
    updatedAt: now,
    roles: DEFAULT_ROLES.map((r) => ({ ...r, permissions: [...r.permissions], updatedAt: now })),
    users,
    sessions: [],
    recoveryRequests: [],
    audit,
    categories: CATEGORIES,
    warehouses: WAREHOUSES,
    products,
    movements,
  };
}
